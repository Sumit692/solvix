import { NextRequest } from 'next/server';
import { calculateAreaWithUnits, calculateCentroid } from '@/lib/geo';
import { resolveUtilityTariff } from '@/lib/utility-tariff';

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

function average(values: number[]): number {
  const finite = values.filter((v) => Number.isFinite(v));
  if (!finite.length) return 0;
  return finite.reduce((sum, value) => sum + value, 0) / finite.length;
}

function estimateRoofSuitability(latitude: number) {
  const absLat = Math.abs(latitude);
  if (absLat < 30) return 0.88;
  if (absLat < 45) return 0.8;
  return 0.72;
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T | null> {
  try {
    const response = await fetch(url, {
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
      ...init,
    });
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

async function resolveLocationLabel(lat: number, lng: number) {
  const reverseGeocode = await fetchJson<{
    display_name?: string;
    address?: Record<string, string>;
  }>(
    `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`,
    {
      headers: {
        'User-Agent': 'Solvix-Renewable-Planner/1.0',
        Accept: 'application/json',
      },
    }
  );

  const address = reverseGeocode?.address ?? {};
  const city =
    address.city || address.town || address.village || address.municipality || 'Selected site';
  const country = address.country || '';
  const countryCode = address.country_code || '';
  const postcode = address.postcode || undefined;
  return {
    city,
    country,
    countryCode,
    postcode,
    displayName: reverseGeocode?.display_name || `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
  };
}

interface OpenMeteoForecast {
  hourly?: {
    temperature_2m?: number[];
    cloud_cover?: number[];
    shortwave_radiation?: number[];
    direct_normal_irradiance?: number[];
    global_tilted_irradiance?: number[];
    wind_speed_10m?: number[];
  };
  current?: {
    temperature_2m?: number;
    precipitation?: number;
    cloud_cover?: number;
  };
}

async function getWeatherAndIrradiance(lat: number, lng: number) {
  const weatherResponse = await fetchJson<OpenMeteoForecast>(
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,cloud_cover,precipitation&hourly=temperature_2m,cloud_cover,shortwave_radiation,direct_normal_irradiance,global_tilted_irradiance,wind_speed_10m&daily=sunrise,sunset&timezone=auto&forecast_days=3`
  );

  let weather = {
    dailySolar: 5.1,
    avgTemperature: 24,
    avgCloudCover: 35,
    precipitation: 0,
    windSpeedMph: 8.4,
    source: 'Fallback regional estimate',
  };

  let irradiance = {
    ghi: 5.1,
    dni: 5.6,
    peakSunHours: 5.1,
    source: 'Fallback regional estimate',
  };

  let isLive = false;

  if (weatherResponse?.hourly) {
    const temps = weatherResponse.hourly.temperature_2m ?? [];
    const solar = weatherResponse.hourly.shortwave_radiation ?? [];
    const cloudCover = weatherResponse.hourly.cloud_cover ?? [];
    const ghiValues = weatherResponse.hourly.global_tilted_irradiance ?? [];
    const dniValues = weatherResponse.hourly.direct_normal_irradiance ?? [];
    const windValues = weatherResponse.hourly.wind_speed_10m ?? [];

    // Open-Meteo hourly radiation is W/m².
    // Daily insolation (kWh/m²/day = peak sun hours) = mean(W/m²) * 24h / 1000.
    const ghiMeanWm2 = average(ghiValues.length ? ghiValues : solar);
    const dniMeanWm2 = average(dniValues.length ? dniValues : solar);
    const dailyGhiKwh = ghiMeanWm2 > 0 ? clamp((ghiMeanWm2 * 24) / 1000, 1.2, 9.5) : 5.1;
    const dailyDniKwh = dniMeanWm2 > 0 ? clamp((dniMeanWm2 * 24) / 1000, 1.0, 10.5) : 5.6;

    // Open-Meteo wind_speed_10m defaults to km/h -> mph
    const windSpeedMph = average(windValues) * 0.621371;
    const avgTemp = average(temps);
    const avgCloud = average(cloudCover);

    weather = {
      dailySolar: Number(dailyGhiKwh.toFixed(2)),
      avgTemperature: Number((temps.length ? avgTemp : 24).toFixed(1)),
      avgCloudCover: Number((cloudCover.length ? avgCloud : 35).toFixed(0)),
      precipitation: Number((weatherResponse.current?.precipitation ?? 0).toFixed(2)),
      windSpeedMph: Number((windValues.length ? windSpeedMph : 8.4).toFixed(1)),
      source: 'Open-Meteo live forecast',
    };

    irradiance = {
      ghi: Number(dailyGhiKwh.toFixed(2)),
      dni: Number(dailyDniKwh.toFixed(2)),
      peakSunHours: Number(dailyGhiKwh.toFixed(2)),
      source: 'Open-Meteo solar radiation',
    };

    isLive = true;
  }

  return { weather, irradiance, isLive };
}

function getSatelliteImageUrl(lat: number, lng: number) {
  const mapboxToken = process.env.MAPBOX_TOKEN || process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
  if (!mapboxToken) {
    return null;
  }

  return `https://api.mapbox.com/styles/v1/mapbox/satellite-v9/static/${lng},${lat},14,600x420?access_token=${mapboxToken}`;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const coordinates = body?.coordinates;
    const constraints = body?.constraints ?? {};

    if (
      !Array.isArray(coordinates) ||
      coordinates.length < 3 ||
      coordinates.some(
        (p) =>
          !p ||
          typeof p.lat !== 'number' ||
          typeof p.lng !== 'number' ||
          !Number.isFinite(p.lat) ||
          !Number.isFinite(p.lng) ||
          Math.abs(p.lat) > 90 ||
          Math.abs(p.lng) > 180
      )
    ) {
      return Response.json(
        { error: 'Please provide a valid polygon with at least 3 lat/lng coordinates.' },
        { status: 400 }
      );
    }

    const center = calculateCentroid(coordinates);
    const { lat, lng } = center;
    const areaUnits = calculateAreaWithUnits(coordinates);
    const areaAcres = Math.max(areaUnits.acres, 0.05);

    const [{ weather, irradiance, isLive }, locationInfo] = await Promise.all([
      getWeatherAndIrradiance(lat, lng),
      resolveLocationLabel(lat, lng),
    ]);

    const tariff = await resolveUtilityTariff({
      address: locationInfo.displayName,
      country: locationInfo.country,
      countryCode: locationInfo.countryCode,
      postalCode: locationInfo.postcode,
      latitude: lat,
      longitude: lng,
    });

    const mapboxImageUrl = getSatelliteImageUrl(lat, lng);

    const techs = Array.isArray(constraints?.technical?.technologies)
      ? (constraints.technical.technologies as string[])
      : ['solar'];
    const goal = String(constraints?.energy?.primaryGoal ?? 'offset');
    const targetProductionMonthly = Number(constraints?.energy?.targetProduction ?? 0);
    const budgetMin = Number(constraints?.budget?.min ?? 50000);
    const budgetMax = Number(constraints?.budget?.max ?? 150000);

    const roofSuitability = estimateRoofSuitability(lat);
    // Typical ground-mounted solar density: ~200 kW/acre usable, scaled conservatively
    const usableAcres = Math.min(areaAcres, 25);
    const areaBasedPotentialKw = clamp(
      usableAcres * 35 * roofSuitability * (0.85 + weather.dailySolar / 12),
      3,
      500
    );
    const panelCount = Math.max(6, Math.round(areaBasedPotentialKw / 0.44));

    const goalMultiplier =
      goal === 'income' ? 1.2 : goal === 'independence' ? 1.15 : goal === 'environmental' ? 1.1 : 1.0;
    const techMultiplier =
      1 +
      (techs.includes('wind') ? 0.12 : 0) +
      (techs.includes('storage') ? 0.08 : 0) +
      (techs.includes('hydro') ? 0.1 : 0);
    const targetFactor =
      targetProductionMonthly > 0
        ? clamp((targetProductionMonthly * 12) / Math.max(areaBasedPotentialKw * 1450, 1), 0.5, 1.5)
        : 1.0;

    const systemSizeKw = Number(
      clamp(areaBasedPotentialKw * goalMultiplier * techMultiplier * targetFactor, 3, 500).toFixed(1)
    );

    // Real PV yield formula: kW × PeakSunHours × 365 × PerformanceRatio (0.78 adjusted for temp/wind)
    const tempDerate = clamp(1 - Math.max(0, weather.avgTemperature - 25) * 0.004, 0.88, 1.04);
    const cloudAdjustment = clamp(1 - (weather.avgCloudCover - 30) * 0.002, 0.82, 1.08);
    const windBonus = techs.includes('wind') ? 1 + clamp(weather.windSpeedMph / 60, 0.05, 0.35) : 1;

    const annualProductionKwh = Math.round(
      systemSizeKw * irradiance.peakSunHours * 365 * 0.78 * tempDerate * cloudAdjustment * windBonus
    );

    // India/global grid emission factor ~0.72 kg CO2/kWh = 0.00072 metric tons/kWh
    const co2OffsetTons = Number((annualProductionKwh * 0.00072).toFixed(1));

    // Typical Indian installed cost benchmark ~₹58,000/kW (utility scales down slightly)
    const costPerKw = systemSizeKw > 100 ? 48000 : systemSizeKw > 25 ? 54000 : 60000;
    const storageCost = techs.includes('storage') ? Math.round(Math.min(systemSizeKw * 14000, 1800000)) : 0;
    const windCost = techs.includes('wind') ? Math.round(Math.min(systemSizeKw * 10000, 1200000)) : 0;
    const totalCost = Math.round(systemSizeKw * costPerKw + storageCost + windCost);

    const isIndia = tariff.country === 'india';
    const baseSubsidyRate = isIndia ? 0.25 : 0.3;
    const storageSubsidyAmount = techs.includes('storage') ? Math.round(storageCost * 0.1) : 0;
    const baseIncentiveAmount = Math.round(totalCost * baseSubsidyRate);

    const incentives = [
      isIndia
        ? {
            name: 'PM-Surya Ghar / MNRE Subsidy',
            amount: baseIncentiveAmount,
            description: 'Estimated 25% central/state renewable capital subsidy',
          }
        : {
            name: 'Solar Investment Tax Credit (30%)',
            amount: baseIncentiveAmount,
            description: 'Estimated federal renewable energy tax credit',
          },
      ...(storageSubsidyAmount > 0
        ? [
            {
              name: 'Storage Incentive',
              amount: storageSubsidyAmount,
              description: 'Estimated battery storage rebate / depreciation benefit',
            },
          ]
        : []),
    ];

    const totalIncentives = incentives.reduce((sum, item) => sum + item.amount, 0);
    const netCostAfterIncentives = Math.max(Math.round(totalCost - totalIncentives), 1);

    const annualSavings = Math.round(annualProductionKwh * tariff.rateInrPerKwh);
    const paybackYears = Number(
      clamp(netCostAfterIncentives / Math.max(annualSavings, 1), 1.5, 25).toFixed(1)
    );
    const roi25Year = Number(
      clamp(
        ((annualSavings * 25 - netCostAfterIncentives) / Math.max(netCostAfterIncentives, 1)) * 100,
        0,
        1500
      ).toFixed(1)
    );

    return Response.json({
      systemSizeKw,
      annualProductionKwh,
      co2OffsetTons,
      totalCost,
      netCostAfterIncentives,
      annualSavings,
      paybackYears,
      roi25Year,
      incentives,
      weather,
      irradiance,
      utilityTariff: tariff,
      satellite: {
        source: mapboxImageUrl ? 'Mapbox Satellite' : 'Esri / OpenStreetMap',
        imageUrl: mapboxImageUrl ?? undefined,
        zoom: 14,
      },
      rooftopImage: mapboxImageUrl ?? undefined,
      roof: {
        suitability: Math.round(roofSuitability * 100),
        roofPotentialKw: Number(areaBasedPotentialKw.toFixed(1)),
        panelCount,
        extractionSource: mapboxImageUrl
          ? 'Mapbox Satellite + geodesic polygon analysis'
          : 'Geodesic polygon + Open-Meteo irradiance estimate',
      },
      metadata: {
        latitude: lat,
        longitude: lng,
        areaAcres: Number(areaAcres.toFixed(2)),
        budgetMin,
        budgetMax,
        region: locationInfo.displayName,
        dataQuality: isLive ? 'live' : 'fallback',
      },
    });
  } catch (error) {
    console.error('site analysis error', error);
    return Response.json(
      { error: 'Unable to complete site analysis. Please try again.' },
      { status: 500 }
    );
  }
}
