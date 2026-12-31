export interface LiveSiteAnalysis {
  systemSizeKw: number;
  annualProductionKwh: number;
  co2OffsetTons: number;
  totalCost: number;
  netCostAfterIncentives: number;
  annualSavings: number;
  paybackYears: number;
  roi25Year: number;
  incentives: Array<{
    name: string;
    amount: number;
    description: string;
  }>;
  weather: {
    dailySolar: number;
    avgTemperature: number;
    avgCloudCover: number;
    precipitation: number;
    windSpeedMph: number;
    source: string;
  };
  irradiance: {
    ghi: number;
    dni: number;
    peakSunHours: number;
    source: string;
  };
  utilityTariff: {
    ratePerKwh: number;
    rateInrPerKwh: number;
    currency: string;
    country: string;
    source: string;
    regionLabel: string;
  };
  satellite: {
    source: string;
    imageUrl?: string;
    zoom: number;
  };
  rooftopImage?: string;
  roof: {
    suitability: number;
    roofPotentialKw: number;
    panelCount: number;
    extractionSource?: string;
  };
  metadata?: {
    latitude: number;
    longitude: number;
    areaAcres: number;
    budgetMin: number;
    budgetMax: number;
    region: string;
    dataQuality: 'live' | 'fallback';
  };
}

export async function fetchSiteAnalysis(
  coordinates: Array<{ lat: number; lng: number }>,
  constraints?: Record<string, unknown>
): Promise<LiveSiteAnalysis> {
  const response = await fetch('/api/site-analysis', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ coordinates, constraints }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData?.error || 'Unable to fetch live solar analysis');
  }

  return response.json();
}
