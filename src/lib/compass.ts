import { haversineMeters } from './router';

export type CardinalDirection = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW';

export interface RouteArrow {
  lat: number;
  lng: number;
  bearing: number;
}

const CARDINALS: CardinalDirection[] = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

const DIRECTION_LABELS: Record<CardinalDirection, string> = {
  N: 'North',
  NE: 'Northeast',
  E: 'East',
  SE: 'Southeast',
  S: 'South',
  SW: 'Southwest',
  W: 'West',
  NW: 'Northwest',
};

export function computeBearingDegrees(
  from: [number, number],
  to: [number, number],
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const toDeg = (rad: number) => (rad * 180) / Math.PI;

  const lat1 = toRad(from[0]);
  const lat2 = toRad(to[0]);
  const dLng = toRad(to[1] - from[1]);

  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);

  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

export function bearingToCardinal(degrees: number): CardinalDirection {
  const normalized = ((degrees % 360) + 360) % 360;
  const index = Math.round(normalized / 45) % 8;
  return CARDINALS[index];
}

export function bearingToDirectionLabel(degrees: number): string {
  return DIRECTION_LABELS[bearingToCardinal(degrees)];
}

export function sampleRouteArrows(
  path: [number, number][],
  spacingMeters = 300,
): RouteArrow[] {
  if (path.length < 2) return [];

  const arrows: RouteArrow[] = [];
  let accumulated = 0;
  let nextThreshold = Math.max(120, spacingMeters * 0.55);

  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i];
    const b = path[i + 1];
    const segLen = haversineMeters({ lat: a[0], lng: a[1] }, { lat: b[0], lng: b[1] });
    if (segLen < 1) continue;

    while (accumulated + segLen >= nextThreshold) {
      const ratio = (nextThreshold - accumulated) / segLen;
      const lat = a[0] + (b[0] - a[0]) * ratio;
      const lng = a[1] + (b[1] - a[1]) * ratio;
      const bearing = computeBearingDegrees(a, b);
      arrows.push({ lat, lng, bearing });
      nextThreshold += spacingMeters;
    }

    accumulated += segLen;
  }

  // Drop an arrow too close to the final endpoint pin
  if (arrows.length > 0) {
    const last = arrows[arrows.length - 1];
    const endPt = path[path.length - 1];
    const distToEnd = haversineMeters(
      { lat: last.lat, lng: last.lng },
      { lat: endPt[0], lng: endPt[1] },
    );
    if (distToEnd < 75) {
      arrows.pop();
    }
  }

  return arrows;
}
