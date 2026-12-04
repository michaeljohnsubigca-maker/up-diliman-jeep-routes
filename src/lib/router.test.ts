import { describe, expect, it } from 'vitest';
import { findNearestStop, findRoutes, getRoutePolylineCoords } from './router';

describe('UP Diliman jeep routing engine', () => {
  it('returns empty when origin and destination are identical or unknown', () => {
    expect(findRoutes('palma-hall', 'palma-hall')).toEqual([]);
    expect(findRoutes('unknown', 'palma-hall')).toEqual([]);
  });

  it('finds direct UP Philcoa and UP SM North from Philcoa to Palma Hall', () => {
    const plans = findRoutes('philcoa', 'palma-hall');
    expect(plans.length).toBeGreaterThan(0);
    const routeIds = plans.flatMap((p) =>
      p.legs.filter((l) => l.type === 'jeep').map((l) => l.route.id),
    );
    expect(routeIds).toContain('philcoa');
    expect(plans[0].totalRegularFare).toBe(13);
    expect(plans[0].totalStudentFare).toBe(11);
  });

  it('charges ₱18 regular / ₱14 student when riding UP SM North from SM North EDSA', () => {
    const plans = findRoutes('sm-north', 'econ-vsb');
    expect(plans.length).toBeGreaterThan(0);
    expect(plans[0].legs.some((l) => l.type === 'jeep' && l.route.id === 'sm-north')).toBe(true);
    expect(plans[0].totalRegularFare).toBe(18);
    expect(plans[0].totalStudentFare).toBe(14);
  });

  it('routes UP Ikot counter-clockwise wrap-around past SURP to ICE Compound', () => {
    const plans = findRoutes('university-theater', 'ice-compound');
    expect(plans.length).toBeGreaterThan(0);
    const ikotPlan = plans.find((p) =>
      p.legs.some((l) => l.type === 'jeep' && l.route.id === 'ikot'),
    );
    expect(ikotPlan).toBeDefined();
    expect(ikotPlan?.totalRegularFare).toBe(13);
    const jeepLeg = ikotPlan?.legs.find((l) => l.type === 'jeep');
    expect(jeepLeg?.type === 'jeep' && jeepLeg.stops.some((s) => s.id === 'surp')).toBe(true);
  });

  it('supports two-way UP Katipunan in both directions', () => {
    const outbound = findRoutes('lrt-katipunan', 'gt-toyota');
    const inbound = findRoutes('gt-toyota', 'lrt-katipunan');
    expect(outbound[0]?.legs[0]).toMatchObject({ type: 'jeep', route: { id: 'katipunan' } });
    expect(inbound[0]?.legs[0]).toMatchObject({ type: 'jeep', route: { id: 'katipunan' } });
  });

  it('plans a 1-transfer journey from UP Town Center to ICE Compound via GT-Toyota', () => {
    const plans = findRoutes('uptc', 'ice-compound');
    expect(plans.length).toBeGreaterThan(0);
    const transferPlan = plans.find((p) => p.transfers === 1);
    expect(transferPlan).toBeDefined();
    const jeepIds = transferPlan?.legs
      .filter((l) => l.type === 'jeep')
      .map((l) => l.route.id);
    expect(jeepIds).toContain('katipunan');
    expect(jeepIds).toContain('ikot');
    expect(transferPlan?.totalRegularFare).toBe(26);
  });

  it('routes to secondary hangout spots like Sunken Garden, Area 2 Food Area, DiliMall, and UP Lagoon', () => {
    const sunken = findRoutes('philcoa', 'sunken-garden');
    const area2 = findRoutes('area-2', 'ice-compound');
    const dilimall = findRoutes('uptc', 'dilimall');
    const lagoon = findRoutes('sm-north', 'up-lagoon');

    expect(sunken.some((p) => p.legs.some((l) => l.type === 'jeep'))).toBe(true);
    expect(area2.some((p) => p.legs.some((l) => l.type === 'jeep' && l.route.id === 'ikot'))).toBe(
      true,
    );
    expect(dilimall.some((p) => p.legs.some((l) => l.type === 'jeep'))).toBe(true);
    expect(lagoon.some((p) => p.legs.some((l) => l.type === 'jeep' && l.route.id === 'sm-north'))).toBe(
      true,
    );
  });

  it('returns multi-point road-snapped polyline geometry for jeep legs and route overviews', () => {
    const plans = findRoutes('philcoa', 'sunken-garden');
    const jeepLeg = plans[0]?.legs.find((l) => l.type === 'jeep');
    expect(jeepLeg?.type).toBe('jeep');
    if (jeepLeg?.type === 'jeep') {
      expect(jeepLeg.path.length).toBeGreaterThan(jeepLeg.stops.length * 3);
    }
    expect(getRoutePolylineCoords('ikot').length).toBeGreaterThan(150);
  });

  it('recommends walking for short adjacent campus hops', () => {
    const plans = findRoutes('palma-hall', 'benitez-upis');
    expect(plans.some((p) => p.badge === 'Walk')).toBe(true);
  });

  it('finds the nearest landmark from GPS coordinates', () => {
    const nearest = findNearestStop(14.6539, 121.0699);
    expect(nearest.stop.id).toBe('palma-hall');
    expect(nearest.distanceMeters).toBeLessThan(100);
  });
});
