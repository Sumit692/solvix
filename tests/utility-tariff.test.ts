import { describe, expect, it } from 'vitest';
import { detectCountry, resolveUtilityTariff } from '@/lib/utility-tariff';

describe('utility tariff detection', () => {
  it('detects 6-digit Indian PIN codes (including ones starting with 4)', () => {
    expect(detectCountry({ postalCode: '400001' })).toBe('india');
    expect(detectCountry({ postalCode: '411001' })).toBe('india');
    expect(detectCountry({ postalCode: '560001' })).toBe('india');
  });

  it('detects country from ISO code, address text, and coordinates', () => {
    expect(detectCountry({ countryCode: 'IN' })).toBe('india');
    expect(detectCountry({ countryCode: 'us' })).toBe('united states');
    expect(detectCountry({ address: 'Brighton, Colorado, USA', postalCode: '80601' })).toBe(
      'united states'
    );
    expect(detectCountry({ latitude: 52.52, longitude: 13.405 })).toBe('germany');
  });

  it('returns correct local currency and INR conversion rate', async () => {
    const inTariff = await resolveUtilityTariff({
      address: 'Mumbai, Maharashtra, India',
      postalCode: '400001',
    });
    expect(inTariff.country).toBe('india');
    expect(inTariff.currency).toBe('INR');
    expect(inTariff.ratePerKwh).toBe(inTariff.rateInrPerKwh);

    const usTariff = await resolveUtilityTariff({
      address: 'Brighton, Colorado, USA',
      postalCode: '80601',
    });
    expect(usTariff.country).toBe('united states');
    expect(usTariff.currency).toBe('USD');
    expect(usTariff.ratePerKwh).toBe(0.16);
    expect(usTariff.rateInrPerKwh).toBeGreaterThan(10);

    const deTariff = await resolveUtilityTariff({ latitude: 52.52, longitude: 13.405 });
    expect(deTariff.country).toBe('germany');
    expect(deTariff.currency).toBe('EUR');
  });
});
