import { describe, expect, it } from 'vitest';
import { SEGMENT_GEOMETRY } from '../data/roadGeometry';
import { JEEP_ROUTES, STOP_BY_ID } from '../data/routes';
import { findNearestStop, findRoutes, getRoutePolylineCoords, haversineMeters } from './router';
import { findWalkPath } from './walkRouter';

describe('UP Diliman jeep routing engine', () => {
  it('returns empty when origin and destination are identical or unknown', () => {
    expect(findRoutes('palma-hall', 'palma-hall')).toEqual([]);
    expect(findRoutes('unknown', 'palma-hall')).toEqual([]);
  });

  it('makes walking the #1 top option when walk is within 10 minutes', () => {
    const palmaToSunken = findRoutes('palma-hall', 'sunken-garden');
    expect(palmaToSunken[0]?.legs.every((l) => l.type === 'walk')).toBe(true);
    expect(palmaToSunken[0]?.totalMinutes).toBeLessThanOrEqual(10);
    expect(palmaToSunken[0]?.badge).toBe('Recommended');

    const dilimallToArea2 = findRoutes('dilimall', 'area-2');
    expect(dilimallToArea2[0]?.legs.every((l) => l.type === 'walk')).toBe(true);
    expect(dilimallToArea2[0]?.totalMinutes).toBeLessThanOrEqual(10);
  });

  it('resorts to jeeps as #1 when walk exceeds 10 minutes', () => {
    const philcoaToSunken = findRoutes('philcoa', 'sunken-garden');
    expect(philcoaToSunken.length).toBeGreaterThan(0);
    expect(philcoaToSunken[0].legs.some((l) => l.type === 'jeep')).toBe(true);
    expect(philcoaToSunken[0].totalRegularFare).toBe(13);
    expect(philcoaToSunken[0].totalStudentFare).toBe(11);
  });

  it('routes UPTC to Area 2 directly on UP Katipunan without cross-fence walking', () => {
    const plans = findRoutes('uptc', 'area-2');
    expect(plans.length).toBeGreaterThan(0);
    const first = plans[0];
    expect(first.legs.some((l) => l.type === 'jeep' && l.route.id === 'katipunan')).toBe(true);
    expect(first.transfers).toBe(0);
    expect(first.totalRegularFare).toBe(13);
    expect(first.totalWalkMeters).toBeLessThan(700);
  });

  it('prefers time-saving transfer from Philcoa to ICE Compound over long direct walks', () => {
    const plans = findRoutes('philcoa', 'ice-compound');
    expect(plans.length).toBeGreaterThan(0);
    expect(plans[0].transfers).toBe(1);
    const jeepIds = plans[0].legs.filter((l) => l.type === 'jeep').map((l) => l.route.id);
    expect(jeepIds).toContain('philcoa');
    expect(jeepIds).toContain('ikot');
  });

  it('charges ₱18 regular / ₱14 student when riding UP SM North from SM North EDSA', () => {
    const plans = findRoutes('sm-north', 'econ-vsb');
    expect(plans.length).toBeGreaterThan(0);
    expect(plans[0].legs.some((l) => l.type === 'jeep' && l.route.id === 'sm-north')).toBe(true);
    expect(plans[0].totalRegularFare).toBe(18);
    expect(plans[0].totalStudentFare).toBe(14);
  });

  it('routes UP Ikot loop around Magsaysay and E. Jacinto to ICE Compound', () => {
    const plans = findRoutes('area-2', 'ice-compound');
    expect(plans.length).toBeGreaterThan(0);
    expect(plans[0].legs.some((l) => l.type === 'jeep' && l.route.id === 'ikot')).toBe(true);
    expect(plans[0].totalRegularFare).toBe(13);
  });

  it('supports two-way UP Katipunan in both directions along Katipunan Ave', () => {
    const outbound = findRoutes('lrt-katipunan', 'gt-toyota');
    const inbound = findRoutes('gt-toyota', 'lrt-katipunan');
    expect(outbound[0]?.legs[0]).toMatchObject({ type: 'jeep', route: { id: 'katipunan' } });
    expect(inbound[0]?.legs[0]).toMatchObject({ type: 'jeep', route: { id: 'katipunan' } });
  });

  it('builds structured turn-by-turn navigation steps and road-snapped polylines', () => {
    const plans = findRoutes('philcoa', 'sunken-garden');
    const best = plans[0];
    expect(best.steps.length).toBeGreaterThanOrEqual(3);
    expect(best.steps[0].kind).toBe('board');
    expect(best.steps[best.steps.length - 1].kind).toBe('arrive');
    expect(getRoutePolylineCoords('ikot').length).toBeGreaterThan(150);
  });

  it('finds the nearest landmark from GPS coordinates', () => {
    const nearest = findNearestStop(14.65252, 121.07069);
    expect(nearest.stop.id).toBe('palma-hall');
    expect(nearest.distanceMeters).toBeLessThan(100);
  });

  it('follows curved Quirino Avenue OSM road geometry between Vargas/OUR and NSRI/Stat', () => {
    const seg = SEGMENT_GEOMETRY['vargas-our->nsri-stat'];
    expect(seg).toBeDefined();
    expect(seg.length).toBeGreaterThanOrEqual(10);
  });

  it('has explicit OSM/OSRM geometry for every consecutive segment of all 4 routes', () => {
    for (const route of JEEP_ROUTES) {
      for (let i = 0; i < route.stopIds.length - 1; i++) {
        const key = `${route.stopIds[i]}->${route.stopIds[i + 1]}`;
        expect(SEGMENT_GEOMETRY[key], `Missing geometry for ${key}`).toBeDefined();
        expect(SEGMENT_GEOMETRY[key].length).toBeGreaterThanOrEqual(2);
      }
      if (route.kind === 'loop') {
        const key = `${route.stopIds[route.stopIds.length - 1]}->${route.stopIds[0]}`;
        expect(SEGMENT_GEOMETRY[key], `Missing loop geometry for ${key}`).toBeDefined();
      }
    }
  });

  it('routes UP Ikot straight north along P. Velasquez St without detouring into IMath/MBB', () => {
    const velasquezSegments = [
      ...SEGMENT_GEOMETRY['ice-compound->aech-eeei'],
      ...SEGMENT_GEOMETRY['aech-eeei->cs-nigs'],
      ...SEGMENT_GEOMETRY['cs-nigs->nsri-stat'],
    ];
    for (const [, lng] of velasquezSegments) {
      expect(lng).toBeLessThan(121.0695);
    }
  });

  it('routes campus walking paths along OSM walkways and connects all the way to pin B', () => {
    const palma = STOP_BY_ID['palma-hall'];
    const amphi = STOP_BY_ID['amphitheater'];
    const walk = findWalkPath(palma, amphi);
    expect(walk.path.length).toBeGreaterThanOrEqual(8);
    expect(haversineMeters(palma, { lat: walk.path[0][0], lng: walk.path[0][1] })).toBeLessThan(15);
    const last = walk.path[walk.path.length - 1];
    expect(haversineMeters(amphi, { lat: last[0], lng: last[1] })).toBeLessThan(15);

    const bahay = STOP_BY_ID['bahay-ng-alumni'];
    const walk2 = findWalkPath(bahay, amphi);
    expect(walk2.path.length).toBeGreaterThanOrEqual(6);
    const last2 = walk2.path[walk2.path.length - 1];
    expect(haversineMeters(amphi, { lat: last2[0], lng: last2[1] })).toBeLessThan(15);
  });
});
