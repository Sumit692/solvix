import { describe, expect, it } from 'vitest';
import {
  calculateAreaWithUnits,
  calculateAspect,
  calculateBounds,
  calculateCentroid,
  calculateGeodesicArea,
  calculateSlope,
  calculateSolarSuitability,
  calculateWindSuitability,
} from '@/lib/geo';

const bengaluruBox = [
  { lat: 12.9716, lng: 77.5946 },
  { lat: 12.9736, lng: 77.5946 },
  { lat: 12.9736, lng: 77.5966 },
  { lat: 12.9716, lng: 77.5966 },
];

describe('geo utilities', () => {
  it('calculates geodesic polygon area accurately', () => {
    const area = calculateAreaWithUnits(bengaluruBox);
    // ~222m x ~217m ≈ 48,174 m² ≈ 11.9 acres
    expect(area.squareMeters).toBeGreaterThan(45000);
    expect(area.squareMeters).toBeLessThan(52000);
    expect(area.acres).toBeCloseTo(11.9, 1);
  });

  it('returns 0 area for fewer than 3 coordinates', () => {
    expect(calculateGeodesicArea([])).toBe(0);
    expect(calculateGeodesicArea(bengaluruBox.slice(0, 2))).toBe(0);
  });

  it('calculates centroid and bounds', () => {
    const center = calculateCentroid(bengaluruBox);
    expect(center.lat).toBeCloseTo(12.9726, 4);
    expect(center.lng).toBeCloseTo(77.5956, 4);

    const bounds = calculateBounds(bengaluruBox);
    expect(bounds).toEqual({
      north: 12.9736,
      south: 12.9716,
      east: 77.5966,
      west: 77.5946,
    });
  });

  it('computes slope, aspect, and suitability scores for terrain grids', () => {
    const width = 4;
    const height = 4;
    const flatGrid = new Float32Array(width * height).fill(100);
    const flatSlope = calculateSlope(flatGrid, width, height, 10);
    const flatAspect = calculateAspect(flatGrid, width, height);

    expect(Array.from(flatSlope).every((v) => v === 0)).toBe(true);
    expect(Array.from(flatAspect).every((v) => v === -1)).toBe(true);

    const slopedGrid = new Float32Array([
      100, 100, 100, 100,
      105, 105, 105, 105,
      110, 110, 110, 110,
      115, 115, 115, 115,
    ]);
    const slope = calculateSlope(slopedGrid, width, height, 10);
    const aspect = calculateAspect(slopedGrid, width, height);
    const solar = calculateSolarSuitability(slopedGrid, slope, aspect, width, height);
    const wind = calculateWindSuitability(slopedGrid, slope, width, height);

    expect(slope.length).toBe(16);
    expect(slope[5]).toBeGreaterThan(20);
    expect(solar.every((s) => s >= 0 && s <= 100)).toBe(true);
    expect(wind.every((s) => s >= 0 && s <= 100)).toBe(true);
  });
});
