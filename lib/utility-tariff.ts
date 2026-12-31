export interface UtilityTariffResult {
  ratePerKwh: number;
  rateInrPerKwh: number;
  currency: string;
  country: string;
  source: string;
  regionLabel: string;
}

interface TariffProfile {
  ratePerKwh: number;
  currency: string;
  inrPerUnit: number;
}

const COUNTRY_TARIFFS: Record<string, TariffProfile> = {
  india: { ratePerKwh: 7.6, currency: 'INR', inrPerUnit: 1 },
  'united states': { ratePerKwh: 0.16, currency: 'USD', inrPerUnit: 84 },
  australia: { ratePerKwh: 0.28, currency: 'AUD', inrPerUnit: 55 },
  'united kingdom': { ratePerKwh: 0.25, currency: 'GBP', inrPerUnit: 106 },
  germany: { ratePerKwh: 0.35, currency: 'EUR', inrPerUnit: 91 },
  france: { ratePerKwh: 0.22, currency: 'EUR', inrPerUnit: 91 },
  spain: { ratePerKwh: 0.24, currency: 'EUR', inrPerUnit: 91 },
  italy: { ratePerKwh: 0.26, currency: 'EUR', inrPerUnit: 91 },
  canada: { ratePerKwh: 0.18, currency: 'CAD', inrPerUnit: 61 },
  brazil: { ratePerKwh: 0.6, currency: 'BRL', inrPerUnit: 15 },
};

const ISO_TO_COUNTRY: Record<string, string> = {
  in: 'india',
  us: 'united states',
  au: 'australia',
  gb: 'united kingdom',
  uk: 'united kingdom',
  de: 'germany',
  fr: 'france',
  es: 'spain',
  it: 'italy',
  ca: 'canada',
  br: 'brazil',
};

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function normalize(value?: string) {
  return (value || '').trim().toLowerCase();
}

export function detectCountry(params: {
  country?: string;
  countryCode?: string;
  address?: string;
  postalCode?: string;
  latitude?: number;
  longitude?: number;
}): string {
  const code = normalize(params.countryCode);
  if (code && ISO_TO_COUNTRY[code]) {
    return ISO_TO_COUNTRY[code];
  }

  const countryText = normalize(params.country);
  if (countryText && COUNTRY_TARIFFS[countryText]) {
    return countryText;
  }

  const combined = normalize(`${params.country || ''} ${params.address || ''}`);
  if (
    combined.includes('india') ||
    combined.includes('bharat') ||
    combined.includes('delhi') ||
    combined.includes('mumbai') ||
    combined.includes('bengaluru') ||
    combined.includes('bangalore') ||
    combined.includes('karnataka') ||
    combined.includes('maharashtra') ||
    combined.includes('tamil nadu')
  ) {
    return 'india';
  }
  if (
    combined.includes('united states') ||
    /\busa\b/.test(combined) ||
    combined.includes('california') ||
    combined.includes('texas') ||
    combined.includes('colorado')
  ) {
    return 'united states';
  }
  if (combined.includes('australia') || combined.includes('queensland') || combined.includes('victoria')) {
    return 'australia';
  }
  if (
    combined.includes('united kingdom') ||
    combined.includes('england') ||
    combined.includes('scotland') ||
    combined.includes('london')
  ) {
    return 'united kingdom';
  }
  if (combined.includes('germany') || combined.includes('berlin')) return 'germany';
  if (combined.includes('france') || combined.includes('paris')) return 'france';
  if (combined.includes('spain') || combined.includes('madrid')) return 'spain';
  if (combined.includes('italy') || combined.includes('rome')) return 'italy';
  if (combined.includes('canada') || combined.includes('toronto')) return 'canada';
  if (combined.includes('brazil') || combined.includes('brasil')) return 'brazil';

  if (params.postalCode) {
    const digits = params.postalCode.replace(/\D/g, '');
    // Check 6-digit Indian PIN codes before 5-digit US ZIP codes
    if (/^[1-9][0-9]{5}$/.test(digits)) return 'india';
    if (/^[0-9]{5}$/.test(digits)) return 'united states';
  }

  const { latitude: lat, longitude: lng } = params;
  if (typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng)) {
    // Approximate India bounding box
    if (lat >= 6 && lat <= 37.5 && lng >= 68 && lng <= 97.5) return 'india';
    // Approximate contiguous US bounding box
    if (lat >= 24 && lat <= 49.5 && lng >= -125 && lng <= -66.5) return 'united states';
    // Approximate Western Europe bounding box
    if (lat >= 36 && lat <= 55 && lng >= -10 && lng <= 16) return 'germany';
    // Approximate Australia bounding box
    if (lat >= -44 && lat <= -10 && lng >= 112 && lng <= 154) return 'australia';
    // Approximate UK bounding box
    if (lat >= 49.8 && lat <= 60.9 && lng >= -8.6 && lng <= 1.8) return 'united kingdom';
    // Approximate Brazil bounding box
    if (lat >= -34 && lat <= 5.3 && lng >= -74 && lng <= -34.5) return 'brazil';
  }

  return 'india';
}

export async function resolveUtilityTariff(params: {
  address?: string;
  postalCode?: string;
  country?: string;
  countryCode?: string;
  latitude?: number;
  longitude?: number;
}): Promise<UtilityTariffResult> {
  const country = detectCountry(params);
  const profile = COUNTRY_TARIFFS[country] ?? COUNTRY_TARIFFS.india;

  const baseResult: UtilityTariffResult = {
    ratePerKwh: Number(clamp(profile.ratePerKwh, 0.05, 25).toFixed(3)),
    rateInrPerKwh: Number(clamp(profile.ratePerKwh * profile.inrPerUnit, 4, 40).toFixed(2)),
    currency: profile.currency,
    country,
    source: 'Regional average utility tariff estimate',
    regionLabel: params.address || params.postalCode || country,
  };

  const envApiKey = process.env.UTILITY_TARIFF_API_KEY || process.env.UTILITY_API_KEY;
  const envUrl = process.env.UTILITY_TARIFF_API_URL || process.env.UTILITY_API_URL;

  if (envApiKey && envUrl) {
    try {
      const url = new URL(envUrl);
      if (params.address) url.searchParams.set('address', params.address);
      if (params.postalCode) url.searchParams.set('postalCode', params.postalCode);
      url.searchParams.set('country', country);

      const providerResponse = await fetch(url.toString(), {
        headers: { Authorization: `Bearer ${envApiKey}` },
        cache: 'no-store',
        signal: AbortSignal.timeout(6000),
      });

      if (providerResponse.ok) {
        const providerData = await providerResponse.json();
        const providerRate = Number(providerData?.ratePerKwh);
        if (Number.isFinite(providerRate) && providerRate > 0) {
          const providerCurrency =
            typeof providerData?.currency === 'string' && providerData.currency.trim()
              ? providerData.currency.trim().toUpperCase()
              : profile.currency;
          const fxMap: Record<string, number> = {
            INR: 1,
            USD: 84,
            AUD: 55,
            GBP: 106,
            EUR: 91,
            CAD: 61,
            BRL: 15,
          };
          const inrPerUnit = fxMap[providerCurrency] ?? profile.inrPerUnit;
          return {
            ratePerKwh: Number(providerRate.toFixed(3)),
            rateInrPerKwh: Number((providerRate * inrPerUnit).toFixed(2)),
            currency: providerCurrency,
            country,
            source:
              typeof providerData?.source === 'string' && providerData.source.trim()
                ? providerData.source.trim()
                : 'Provider-backed utility tariff API',
            regionLabel: params.address || params.postalCode || country,
          };
        }
      }
    } catch {
      // Fall back to regional estimate when external provider is unreachable
    }
  }

  return baseResult;
}
