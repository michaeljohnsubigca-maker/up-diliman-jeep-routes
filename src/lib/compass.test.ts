import { describe, expect, it } from 'vitest';
import {
  bearingToCardinal,
  bearingToDirectionLabel,
  computeBearingDegrees,
  sampleRouteArrows,
} from './compass';
import { getRoutePolylineCoords } from './router';

describe('compass bearings and route arrow sampling', () => {
  it('computes cardinal bearings accurately for N, E, S, W', () => {
    const north = computeBearingDegrees([14.65, 121.06], [14.66, 121.06]);
    const east = computeBearingDegrees([14.65, 121.06], [14.65, 121.07]);
    const south = computeBearingDegrees([14.66, 121.06], [14.65, 121.06]);
    const west = computeBearingDegrees([14.65, 121.07], [14.65, 121.06]);

    expect(Math.round(north)).toBe(0);
    expect(Math.round(east)).toBe(90);
    expect(Math.round(south)).toBe(180);
    expect(Math.round(west)).toBe(270);

    expect(bearingToCardinal(north)).toBe('N');
    expect(bearingToCardinal(east)).toBe('E');
    expect(bearingToCardinal(south)).toBe('S');
    expect(bearingToCardinal(west)).toBe('W');
    expect(bearingToDirectionLabel(225)).toBe('Southwest');
  });

  it('samples directional arrows along UP Ikot road geometry', () => {
    const ikotPath = getRoutePolylineCoords('ikot');
    const arrows = sampleRouteArrows(ikotPath, 300);
    expect(arrows.length).toBeGreaterThan(8);
    for (const arrow of arrows) {
      expect(arrow.bearing).toBeGreaterThanOrEqual(0);
      expect(arrow.bearing).toBeLessThan(360);
    }
  });
});
