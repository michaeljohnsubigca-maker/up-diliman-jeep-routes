import { getSegmentPath } from '../data/roadGeometry';
import {
  JEEP_ROUTES,
  ROUTE_BY_ID,
  STOP_BY_ID,
  STOPS,
  type JeepRoute,
  type RouteId,
  type Stop,
} from '../data/routes';

export interface WalkLeg {
  type: 'walk';
  from: Stop;
  to: Stop;
  distanceMeters: number;
  minutes: number;
}

export interface JeepLeg {
  type: 'jeep';
  route: JeepRoute;
  from: Stop;
  to: Stop;
  stops: Stop[];
  path: [number, number][];
  distanceMeters: number;
  minutes: number;
  regularFare: number;
  studentFare: number;
}

export type RouteLeg = WalkLeg | JeepLeg;

export interface JourneyPlan {
  id: string;
  badge: 'Fastest' | 'Direct' | 'Transfer' | 'Walk';
  legs: RouteLeg[];
  totalMinutes: number;
  totalRegularFare: number;
  totalStudentFare: number;
  transfers: number;
  totalWalkMeters: number;
}

const WALK_SPEED_M_PER_MIN = 80;
const CAMPUS_JEEP_SPEED_M_PER_MIN = 260;
const ARTERIAL_JEEP_SPEED_M_PER_MIN = 350;
const BOARDING_WAIT_MINUTES = 3;
const STOP_DWELL_MINUTES = 0.25;
const MAX_ACCESS_WALK_METERS = 500;
const MAX_DIRECT_WALK_METERS = 1300;

const ARTERIAL_STOP_IDS = new Set(['sm-north', 'philcoa', 'lrt-katipunan', 'uptc']);

export function haversineMeters(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function stitchRoadSegments(stopSequence: Stop[]): [number, number][] {
  const stitched: [number, number][] = [];
  for (let i = 0; i < stopSequence.length - 1; i++) {
    const a = stopSequence[i];
    const b = stopSequence[i + 1];
    const seg = getSegmentPath(a.id, b.id, [a.lat, a.lng], [b.lat, b.lng]);
    for (let j = 0; j < seg.length; j++) {
      const pt = seg[j];
      const prev = stitched[stitched.length - 1];
      if (!prev || prev[0] !== pt[0] || prev[1] !== pt[1]) {
        stitched.push(pt);
      }
    }
  }
  return stitched;
}

export function pathLengthMeters(coords: [number, number][]): number {
  let total = 0;
  for (let i = 0; i < coords.length - 1; i++) {
    total += haversineMeters(
      { lat: coords[i][0], lng: coords[i][1] },
      { lat: coords[i + 1][0], lng: coords[i + 1][1] },
    );
  }
  return total;
}

export function getJeepLegPath(stops: Stop[]): [number, number][] {
  return stitchRoadSegments(stops);
}

export function findNearestStop(lat: number, lng: number): { stop: Stop; distanceMeters: number } {
  let bestStop = STOPS[0];
  let bestDistance = Infinity;
  for (const stop of STOPS) {
    const d = haversineMeters({ lat, lng }, stop);
    if (d < bestDistance) {
      bestDistance = d;
      bestStop = stop;
    }
  }
  return { stop: bestStop, distanceMeters: Math.round(bestDistance) };
}

function walkMinutes(distanceMeters: number): number {
  return Math.max(1, Math.round(distanceMeters / WALK_SPEED_M_PER_MIN));
}

function segmentJeepSlices(route: JeepRoute, fromId: string, toId: string): Stop[][] {
  if (fromId === toId) return [];
  const ids = route.stopIds;
  const slices: string[][] = [];

  if (route.kind === 'loop') {
    const startIdx = ids.indexOf(fromId);
    const endIdx = ids.indexOf(toId);
    if (startIdx === -1 || endIdx === -1) return [];
    const slice: string[] = [];
    let i = startIdx;
    while (true) {
      slice.push(ids[i]);
      if (i === endIdx) break;
      i = (i + 1) % ids.length;
      if (slice.length > ids.length) return [];
    }
    slices.push(slice);
  } else if (route.kind === 'two-way') {
    const startIdx = ids.indexOf(fromId);
    const endIdx = ids.indexOf(toId);
    if (startIdx === -1 || endIdx === -1) return [];
    if (startIdx < endIdx) {
      slices.push(ids.slice(startIdx, endIdx + 1));
    } else {
      slices.push(ids.slice(endIdx, startIdx + 1).reverse());
    }
  } else {
    const startIndices: number[] = [];
    const endIndices: number[] = [];
    ids.forEach((id, idx) => {
      if (id === fromId) startIndices.push(idx);
      if (id === toId) endIndices.push(idx);
    });
    for (const sIdx of startIndices) {
      for (const eIdx of endIndices) {
        if (sIdx < eIdx) {
          slices.push(ids.slice(sIdx, eIdx + 1));
        }
      }
    }
  }

  return slices.map((sliceIds) => sliceIds.map((id) => STOP_BY_ID[id]).filter(Boolean));
}

function buildJeepLeg(route: JeepRoute, stops: Stop[]): JeepLeg {
  const path = getJeepLegPath(stops);
  let distanceMeters = 0;
  let minutes = BOARDING_WAIT_MINUTES + Math.max(0, stops.length - 2) * STOP_DWELL_MINUTES;

  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i];
    const b = stops[i + 1];
    const segCoords = getSegmentPath(a.id, b.id, [a.lat, a.lng], [b.lat, b.lng]);
    const segDist = pathLengthMeters(segCoords);
    distanceMeters += segDist;
    const isArterial = ARTERIAL_STOP_IDS.has(a.id) || ARTERIAL_STOP_IDS.has(b.id);
    minutes += segDist / (isArterial ? ARTERIAL_JEEP_SPEED_M_PER_MIN : CAMPUS_JEEP_SPEED_M_PER_MIN);
  }

  const touchesSmNorth = stops.some((s) => s.id === 'sm-north');
  const regularFare =
    route.id === 'sm-north' && !touchesSmNorth && route.campusOnlyRegularFare
      ? route.campusOnlyRegularFare
      : route.regularFare;
  const studentFare =
    route.id === 'sm-north' && !touchesSmNorth && route.campusOnlyStudentFare
      ? route.campusOnlyStudentFare
      : route.studentFare;

  return {
    type: 'jeep',
    route,
    from: stops[0],
    to: stops[stops.length - 1],
    stops,
    path,
    distanceMeters: Math.round(distanceMeters),
    minutes: Math.max(3, Math.round(minutes)),
    regularFare,
    studentFare,
  };
}

function makeWalkLeg(from: Stop, to: Stop): WalkLeg | null {
  if (from.id === to.id) return null;
  const dist = Math.round(haversineMeters(from, to));
  return {
    type: 'walk',
    from,
    to,
    distanceMeters: dist,
    minutes: walkMinutes(dist),
  };
}

function summarizePlan(legs: RouteLeg[], badgeHint?: JourneyPlan['badge']): JourneyPlan {
  let totalMinutes = 0;
  let totalRegularFare = 0;
  let totalStudentFare = 0;
  let jeepCount = 0;
  let totalWalkMeters = 0;
  const keyParts: string[] = [];

  for (const leg of legs) {
    totalMinutes += leg.minutes;
    if (leg.type === 'jeep') {
      jeepCount += 1;
      totalRegularFare += leg.regularFare;
      totalStudentFare += leg.studentFare;
      keyParts.push(`${leg.route.id}:${leg.from.id}->${leg.to.id}`);
    } else {
      totalWalkMeters += leg.distanceMeters;
      keyParts.push(`walk:${leg.from.id}->${leg.to.id}`);
    }
  }

  const transfers = Math.max(0, jeepCount - 1);
  const badge: JourneyPlan['badge'] =
    badgeHint ?? (jeepCount === 0 ? 'Walk' : transfers === 0 ? 'Direct' : 'Transfer');

  return {
    id: keyParts.join('|'),
    badge,
    legs,
    totalMinutes,
    totalRegularFare,
    totalStudentFare,
    transfers,
    totalWalkMeters,
  };
}

function stopsWithinWalk(target: Stop, route: JeepRoute, maxMeters: number): Stop[] {
  const uniqueIds = Array.from(new Set(route.stopIds));
  return uniqueIds
    .map((id) => STOP_BY_ID[id])
    .filter((stop): stop is Stop => Boolean(stop))
    .map((stop) => ({ stop, dist: haversineMeters(target, stop) }))
    .filter((item) => item.dist <= maxMeters)
    .sort((a, b) => a.dist - b.dist)
    .map((item) => item.stop);
}

export function findRoutes(originId: string, destinationId: string): JourneyPlan[] {
  const origin = STOP_BY_ID[originId];
  const destination = STOP_BY_ID[destinationId];
  if (!origin || !destination || origin.id === destination.id) {
    return [];
  }

  const candidates: JourneyPlan[] = [];
  const directDist = haversineMeters(origin, destination);

  if (directDist <= MAX_DIRECT_WALK_METERS) {
    const walk = makeWalkLeg(origin, destination);
    if (walk) candidates.push(summarizePlan([walk], 'Walk'));
  }

  for (const route of JEEP_ROUTES) {
    const boardOptions = stopsWithinWalk(origin, route, MAX_ACCESS_WALK_METERS);
    const alightOptions = stopsWithinWalk(destination, route, MAX_ACCESS_WALK_METERS);

    let bestForRoute: JourneyPlan | null = null;

    for (const boardStop of boardOptions) {
      for (const alightStop of alightOptions) {
        if (boardStop.id === alightStop.id) continue;
        const slices = segmentJeepSlices(route, boardStop.id, alightStop.id);
        for (const slice of slices) {
          const legs: RouteLeg[] = [];
          const preWalk = makeWalkLeg(origin, boardStop);
          if (preWalk) legs.push(preWalk);
          legs.push(buildJeepLeg(route, slice));
          const postWalk = makeWalkLeg(alightStop, destination);
          if (postWalk) legs.push(postWalk);

          const plan = summarizePlan(legs, 'Direct');
          if (!bestForRoute || plan.totalMinutes < bestForRoute.totalMinutes) {
            bestForRoute = plan;
          }
        }
      }
    }

    if (bestForRoute) {
      candidates.push(bestForRoute);
    }
  }

  for (const r1 of JEEP_ROUTES) {
    const boardOptions = stopsWithinWalk(origin, r1, MAX_ACCESS_WALK_METERS);
    if (boardOptions.length === 0) continue;

    for (const r2 of JEEP_ROUTES) {
      if (r1.id === r2.id) continue;
      if (
        (r1.id === 'philcoa' && r2.id === 'sm-north') ||
        (r1.id === 'sm-north' && r2.id === 'philcoa')
      ) {
        continue;
      }

      const alightOptions = stopsWithinWalk(destination, r2, MAX_ACCESS_WALK_METERS);
      if (alightOptions.length === 0) continue;

      const r1Stops = Array.from(new Set(r1.stopIds)).map((id) => STOP_BY_ID[id]).filter(Boolean);
      const r2Stops = Array.from(new Set(r2.stopIds)).map((id) => STOP_BY_ID[id]).filter(Boolean);

      let bestTransfer: JourneyPlan | null = null;

      for (const s1 of r1Stops) {
        for (const s2 of r2Stops) {
          const xferWalkDist = haversineMeters(s1, s2);
          if (xferWalkDist > MAX_ACCESS_WALK_METERS) continue;

          for (const boardStop of boardOptions) {
            if (boardStop.id === s1.id) continue;
            const slices1 = segmentJeepSlices(r1, boardStop.id, s1.id);
            if (slices1.length === 0) continue;

            for (const alightStop of alightOptions) {
              if (s2.id === alightStop.id) continue;
              const slices2 = segmentJeepSlices(r2, s2.id, alightStop.id);
              if (slices2.length === 0) continue;

              for (const sl1 of slices1) {
                for (const sl2 of slices2) {
                  const legs: RouteLeg[] = [];
                  const preWalk = makeWalkLeg(origin, boardStop);
                  if (preWalk) legs.push(preWalk);
                  legs.push(buildJeepLeg(r1, sl1));
                  const midWalk = makeWalkLeg(s1, s2);
                  if (midWalk) legs.push(midWalk);
                  legs.push(buildJeepLeg(r2, sl2));
                  const postWalk = makeWalkLeg(alightStop, destination);
                  if (postWalk) legs.push(postWalk);

                  const plan = summarizePlan(legs, 'Transfer');
                  if (!bestTransfer || plan.totalMinutes < bestTransfer.totalMinutes) {
                    bestTransfer = plan;
                  }
                }
              }
            }
          }
        }
      }

      if (bestTransfer) {
        candidates.push(bestTransfer);
      }
    }
  }

  const hasDirectJeep = candidates.some((p) => p.transfers === 0 && p.legs.some((l) => l.type === 'jeep'));
  const filtered = candidates.filter((plan) => {
    if (hasDirectJeep && plan.transfers > 0) {
      const fastestDirect = Math.min(
        ...candidates
          .filter((c) => c.transfers === 0 && c.legs.some((l) => l.type === 'jeep'))
          .map((c) => c.totalMinutes),
      );
      return plan.totalMinutes <= fastestDirect - 3;
    }
    return true;
  });

  const seen = new Set<string>();
  const unique: JourneyPlan[] = [];
  filtered.sort((a, b) => {
    if (a.totalMinutes !== b.totalMinutes) return a.totalMinutes - b.totalMinutes;
    if (a.transfers !== b.transfers) return a.transfers - b.transfers;
    return a.totalRegularFare - b.totalRegularFare;
  });

  for (const plan of filtered) {
    const routeSig = plan.legs
      .map((l) => (l.type === 'jeep' ? l.route.id : 'walk'))
      .join('+');
    if (seen.has(routeSig)) continue;
    seen.add(routeSig);
    unique.push(plan);
  }

  const top = unique.slice(0, 4);
  if (top.length > 0 && top[0].badge !== 'Walk') {
    top[0] = { ...top[0], badge: 'Fastest' };
  }

  return top;
}

export function getRoutePolylineCoords(routeId: RouteId): [number, number][] {
  const route = ROUTE_BY_ID[routeId];
  const stops = route.stopIds
    .map((id) => STOP_BY_ID[id])
    .filter((s): s is Stop => Boolean(s));
  if (route.kind === 'loop' && stops.length > 0) {
    stops.push(stops[0]);
  }
  return stitchRoadSegments(stops);
}
