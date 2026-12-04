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
import { bearingToCardinal, computeBearingDegrees } from './compass';
import { findWalkPath } from './walkRouter';

export interface WalkLeg {
  type: 'walk';
  from: Stop;
  to: Stop;
  path: [number, number][];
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

export interface JourneyStep {
  kind: 'walk' | 'board' | 'transfer' | 'arrive';
  title: string;
  detail: string;
  route?: JeepRoute;
  stops?: Stop[];
  bearing?: number;
}

export interface JourneyPlan {
  id: string;
  badge: 'Recommended' | 'Fastest' | 'Direct' | 'Transfer' | 'Walk';
  reason: string;
  legs: RouteLeg[];
  steps: JourneyStep[];
  totalMinutes: number;
  totalRegularFare: number;
  totalStudentFare: number;
  transfers: number;
  totalWalkMeters: number;
  initialBearing: number;
}

const WALK_GRID_FACTOR = 1.25;
const WALK_SPEED_M_PER_MIN = 75;
const CAMPUS_JEEP_SPEED_M_PER_MIN = 250;
const ARTERIAL_JEEP_SPEED_M_PER_MIN = 350;
const BOARDING_WAIT_MINUTES = 3;
const STOP_DWELL_MINUTES = 0.25;
const MAX_ACCESS_WALK_METERS = 420;
const MAX_DIRECT_WALK_MINUTES = 10;
const MAX_ALT_WALK_MINUTES = 13;

const ARTERIAL_STOP_IDS = new Set([
  'sm-north',
  'philcoa',
  'lrt-katipunan',
  'uptc',
  'shuster-gate',
]);

const KATIPUNAN_SIDEWALK_IDS = new Set(['lrt-katipunan', 'uptc', 'shuster-gate', 'gt-toyota']);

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

function canWalkBetween(a: Stop, b: Stop): boolean {
  if (a.id === b.id) return false;
  if (!a.outsideFence && !b.outsideFence) return true;
  // Katipunan sidewalk connects UPTC, Shuster Gate, and GT-Toyota without crossing campus fence
  return KATIPUNAN_SIDEWALK_IDS.has(a.id) && KATIPUNAN_SIDEWALK_IDS.has(b.id);
}

function walkDistanceMeters(a: Stop, b: Stop): number {
  return Math.round(haversineMeters(a, b) * WALK_GRID_FACTOR);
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
  const walk = findWalkPath(from, to);
  return {
    type: 'walk',
    from,
    to,
    path: walk.path,
    distanceMeters: walk.distanceMeters,
    minutes: walkMinutes(walk.distanceMeters),
  };
}

function buildSteps(legs: RouteLeg[], destination: Stop): JourneyStep[] {
  const steps: JourneyStep[] = [];
  let seenJeep = false;

  for (let i = 0; i < legs.length; i++) {
    const leg = legs[i];
    if (leg.type === 'walk') {
      const bearing = computeBearingDegrees([leg.from.lat, leg.from.lng], [leg.to.lat, leg.to.lng]);
      const dir = bearingToCardinal(bearing);
      const isLast = i === legs.length - 1;
      steps.push({
        kind: 'walk',
        title: isLast ? `Walk to ${leg.to.shortName}` : `Walk to ${leg.to.shortName}`,
        detail: `Head ${dir} on ${leg.to.street} (${leg.minutes} min, ${leg.distanceMeters} m)`,
        bearing,
      });
    } else {
      const stopCount = leg.stops.length - 1;
      const legBearing = computeBearingDegrees(
        [leg.from.lat, leg.from.lng],
        leg.path.length > 1 ? leg.path[Math.min(2, leg.path.length - 1)] : [leg.to.lat, leg.to.lng],
      );
      steps.push({
        kind: seenJeep ? 'transfer' : 'board',
        title: seenJeep
          ? `Transfer to ${leg.route.name} (${leg.route.roofColorName} roof)`
          : `Ride ${leg.route.name} (${leg.route.roofColorName} roof)`,
        detail: `Board at ${leg.from.shortName} (${leg.from.street}), ride ${stopCount} ${stopCount === 1 ? 'stop' : 'stops'} (~${leg.minutes} min), get off at ${leg.to.shortName} (${leg.to.street})`,
        route: leg.route,
        stops: leg.stops,
        bearing: legBearing,
      });
      seenJeep = true;
    }
  }

  steps.push({
    kind: 'arrive',
    title: `Arrive at ${destination.shortName}`,
    detail: destination.street,
  });

  return steps;
}

function summarizePlan(
  legs: RouteLeg[],
  destination: Stop,
  badgeHint?: JourneyPlan['badge'],
  reasonHint?: string,
): JourneyPlan {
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
  const reason =
    reasonHint ??
    (jeepCount === 0
      ? 'Walkable within 10 min'
      : transfers === 0
        ? 'Single jeep ride'
        : 'Time-saving transfer');

  const firstLeg = legs[0];
  let initialBearing = 0;
  if (firstLeg.path.length > 1) {
    initialBearing = computeBearingDegrees(
      firstLeg.path[0],
      firstLeg.path[Math.min(2, firstLeg.path.length - 1)],
    );
  } else if (firstLeg.type === 'walk') {
    initialBearing = computeBearingDegrees(
      [firstLeg.from.lat, firstLeg.from.lng],
      [firstLeg.to.lat, firstLeg.to.lng],
    );
  }

  return {
    id: keyParts.join('|'),
    badge,
    reason,
    legs,
    steps: buildSteps(legs, destination),
    totalMinutes,
    totalRegularFare,
    totalStudentFare,
    transfers,
    totalWalkMeters,
    initialBearing,
  };
}

function accessibleStopsFor(target: Stop, route: JeepRoute): Stop[] {
  const uniqueIds = Array.from(new Set(route.stopIds));
  const routeStops = uniqueIds
    .map((id) => STOP_BY_ID[id])
    .filter((stop): stop is Stop => Boolean(stop));

  // If the target itself is directly served by this route, board/alight directly with zero walk
  if (uniqueIds.includes(target.id)) {
    return [target];
  }

  if (target.outsideFence) {
    // Only allow Katipunan sidewalk hops (e.g. UPTC <-> Shuster Gate)
    return routeStops.filter(
      (s) => canWalkBetween(target, s) && walkDistanceMeters(target, s) <= MAX_ACCESS_WALK_METERS,
    );
  }

  return routeStops
    .filter((s) => canWalkBetween(target, s))
    .map((stop) => ({ stop, dist: walkDistanceMeters(target, stop) }))
    .filter((item) => item.dist <= MAX_ACCESS_WALK_METERS)
    .sort((a, b) => a.dist - b.dist)
    .map((item) => item.stop);
}

export function findRoutes(originId: string, destinationId: string): JourneyPlan[] {
  const origin = STOP_BY_ID[originId];
  const destination = STOP_BY_ID[destinationId];
  if (!origin || !destination || origin.id === destination.id) {
    return [];
  }

  const walkAllowed = canWalkBetween(origin, destination);
  const directWalkLeg = walkAllowed ? makeWalkLeg(origin, destination) : null;
  const walkPlan =
    directWalkLeg && directWalkLeg.minutes <= MAX_ALT_WALK_MINUTES
      ? summarizePlan([directWalkLeg], destination, 'Walk', 'Walkable within 10 min')
      : null;

  const jeepCandidates: JourneyPlan[] = [];

  // 1. Single-jeep candidates
  for (const route of JEEP_ROUTES) {
    const boardOptions = accessibleStopsFor(origin, route);
    const alightOptions = accessibleStopsFor(destination, route);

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

          const plan = summarizePlan(legs, destination, 'Direct', 'Single jeep ride');
          if (!bestForRoute || plan.totalMinutes < bestForRoute.totalMinutes) {
            bestForRoute = plan;
          }
        }
      }
    }

    if (bestForRoute) {
      jeepCandidates.push(bestForRoute);
    }
  }

  // 2. One-transfer candidates (always evaluate, prioritize when they save time or no direct exists)
  for (const r1 of JEEP_ROUTES) {
    const boardOptions = accessibleStopsFor(origin, r1);
    if (boardOptions.length === 0) continue;

    for (const r2 of JEEP_ROUTES) {
      if (r1.id === r2.id) continue;
      if (
        (r1.id === 'philcoa' && r2.id === 'sm-north') ||
        (r1.id === 'sm-north' && r2.id === 'philcoa')
      ) {
        continue;
      }

      const alightOptions = accessibleStopsFor(destination, r2);
      if (alightOptions.length === 0) continue;

      const r1Stops = Array.from(new Set(r1.stopIds))
        .map((id) => STOP_BY_ID[id])
        .filter((s): s is Stop => Boolean(s));
      const r2Stops = Array.from(new Set(r2.stopIds))
        .map((id) => STOP_BY_ID[id])
        .filter((s): s is Stop => Boolean(s));

      let bestTransfer: JourneyPlan | null = null;

      for (const s1 of r1Stops) {
        for (const s2 of r2Stops) {
          if (s1.id !== s2.id && (!canWalkBetween(s1, s2) || walkDistanceMeters(s1, s2) > 320)) {
            continue;
          }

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

                  const plan = summarizePlan(
                    legs,
                    destination,
                    'Transfer',
                    `Transfer at ${s1.shortName}`,
                  );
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
        jeepCandidates.push(bestTransfer);
      }
    }
  }

  const directJeeps = jeepCandidates.filter((c) => c.transfers === 0);
  const fastestDirectMinutes =
    directJeeps.length > 0 ? Math.min(...directJeeps.map((c) => c.totalMinutes)) : Infinity;

  // Keep transfers when no direct jeep exists OR when transferring strictly saves time
  const keptJeeps = jeepCandidates
    .filter((plan) => {
      if (plan.transfers === 0) return true;
      if (directJeeps.length === 0) return true;
      return plan.totalMinutes < fastestDirectMinutes;
    })
    .map((plan) => {
      if (plan.transfers > 0 && directJeeps.length > 0 && plan.totalMinutes < fastestDirectMinutes) {
        const saved = fastestDirectMinutes - plan.totalMinutes;
        return {
          ...plan,
          reason: `Saves ${saved} min vs direct jeep`,
        };
      }
      return plan;
    });

  // Sort jeep plans by fastest time, then fewer transfers, then lower fare
  keptJeeps.sort((a, b) => {
    if (a.totalMinutes !== b.totalMinutes) return a.totalMinutes - b.totalMinutes;
    if (a.transfers !== b.transfers) return a.transfers - b.transfers;
    return a.totalRegularFare - b.totalRegularFare;
  });

  // Deduplicate by route signature
  const seen = new Set<string>();
  const uniqueJeeps: JourneyPlan[] = [];
  for (const plan of keptJeeps) {
    const sig = plan.legs.map((l) => (l.type === 'jeep' ? l.route.id : 'walk')).join('+');
    if (seen.has(sig)) continue;
    seen.add(sig);
    uniqueJeeps.push(plan);
  }

  const topJeeps = uniqueJeeps.slice(0, 3);
  if (topJeeps.length > 0) {
    topJeeps[0] = {
      ...topJeeps[0],
      badge: topJeeps[0].transfers > 0 ? 'Fastest' : 'Recommended',
    };
  }

  // Enforce the user's <= 10 min walk rule:
  // If walking is <= 10 min, make Walk the #1 top suggested option.
  // If walking is > 10 min, resort to jeeps first.
  if (directWalkLeg && directWalkLeg.minutes <= MAX_DIRECT_WALK_MINUTES && walkPlan) {
    return [
      { ...walkPlan, badge: 'Recommended', reason: 'Walkable within 10 min' },
      ...topJeeps.slice(0, 2),
    ];
  }

  if (topJeeps.length > 0) {
    return topJeeps;
  }

  // Fallback walk if no jeep combination exists
  if (directWalkLeg) {
    return [
      summarizePlan(
        [directWalkLeg],
        destination,
        'Walk',
        directWalkLeg.minutes <= MAX_DIRECT_WALK_MINUTES ? 'Walkable within 10 min' : 'Direct walk',
      ),
    ];
  }

  return [];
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
