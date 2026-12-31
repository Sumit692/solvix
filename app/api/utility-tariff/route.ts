import { NextRequest } from 'next/server';
import { resolveUtilityTariff } from '@/lib/utility-tariff';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return Response.json({ error: 'Invalid JSON payload' }, { status: 400 });
    }

    const { address, postalCode, country, countryCode, latitude, longitude } = body as {
      address?: string;
      postalCode?: string;
      country?: string;
      countryCode?: string;
      latitude?: number;
      longitude?: number;
    };

    const result = await resolveUtilityTariff({
      address: typeof address === 'string' ? address : undefined,
      postalCode: typeof postalCode === 'string' ? postalCode : undefined,
      country: typeof country === 'string' ? country : undefined,
      countryCode: typeof countryCode === 'string' ? countryCode : undefined,
      latitude: typeof latitude === 'number' ? latitude : undefined,
      longitude: typeof longitude === 'number' ? longitude : undefined,
    });

    return Response.json({
      ...result,
      postalCode: postalCode || null,
      address: address || null,
    });
  } catch (error) {
    console.error('utility tariff lookup failed', error);
    return Response.json(
      { error: 'Unable to determine utility tariff' },
      { status: 500 }
    );
  }
}
