import { WALK_ADJ, WALK_NODES } from '../data/walkGraph';

export interface WalkRouteResult {
  path: [number, number][];
  distanceMeters: number;
}

const MAX_SNAP_METERS = 350;
const WALK_FALLBACK_FACTOR = 1.25;

const walkCache = new Map<string, WalkRouteResult>();

function haversineMeters(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const lat1 = toRad(aLat);
  const lat2 = toRad(bLat);
  const sLat = Math.sin(dLat / 2);
  const sLng = Math.sin(dLng / 2);
  const h = sLat * sLat + Math.cos(lat1) * Math.cos(lat2) * sLng * sLng;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function findNearestWalkNode(lat: number, lng: number): { index: number; dist: number } {
  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < WALK_NODES.length; i++) {
    const n = WALK_NODES[i];
    // Fast bounding-box pre-filter (~0.004 deg ~ 440m)
    if (Math.abs(n[0] - lat) > 0.005 || Math.abs(n[1] - lng) > 0.005) continue;
    const d = haversineMeters(lat, lng, n[0], n[1]);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  }
  if (bestDist === Infinity) {
    for (let i = 0; i < WALK_NODES.length; i++) {
      const n = WALK_NODES[i];
      const d = haversineMeters(lat, lng, n[0], n[1]);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
  }
  return { index: bestIdx, dist: bestDist };
}

function runDijkstra(startIdx: number, endIdx: number): number[] | null {
  if (startIdx === endIdx) return [startIdx];

  const n = WALK_NODES.length;
  const dist = new Float64Array(n);
  dist.fill(Infinity);
  const prev = new Int32Array(n);
  prev.fill(-1);

  dist[startIdx] = 0;
  const heapDist: number[] = [0];
  const heapNode: number[] = [startIdx];

  const push = (d: number, node: number) => {
    heapDist.push(d);
    heapNode.push(node);
    let i = heapDist.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heapDist[p] <= heapDist[i]) break;
      const td = heapDist[p];
      const tn = heapNode[p];
      heapDist[p] = heapDist[i];
      heapNode[p] = heapNode[i];
      heapDist[i] = td;
      heapNode[i] = tn;
      i = p;
    }
  };

  const pop = (): [number, number] => {
    const topD = heapDist[0];
    const topN = heapNode[0];
    const lastD = heapDist.pop()!;
    const lastN = heapNode.pop()!;
    if (heapDist.length > 0) {
      heapDist[0] = lastD;
      heapNode[0] = lastN;
      let i = 0;
      const len = heapDist.length;
      while (true) {
        const l = 2 * i + 1;
        const r = 2 * i + 2;
        let s = i;
        if (l < len && heapDist[l] < heapDist[s]) s = l;
        if (r < len && heapDist[r] < heapDist[s]) s = r;
        if (s === i) break;
        const td = heapDist[s];
        const tn = heapNode[s];
        heapDist[s] = heapDist[i];
        heapNode[s] = heapNode[i];
        heapDist[i] = td;
        heapNode[i] = tn;
        i = s;
      }
    }
    return [topD, topN];
  };

  while (heapDist.length > 0) {
    const [d, u] = pop();
    if (d > dist[u]) continue;
    if (u === endIdx) break;
    const edges = WALK_ADJ[u];
    for (let i = 0; i < edges.length; i++) {
      const v = edges[i][0];
      const nd = d + edges[i][1];
      if (nd < dist[v]) {
        dist[v] = nd;
        prev[v] = u;
        push(nd, v);
      }
    }
  }

  if (prev[endIdx] === -1) return null;

  const out: number[] = [];
  let cur = endIdx;
  while (cur !== -1) {
    out.push(cur);
    if (cur === startIdx) break;
    cur = prev[cur];
  }
  out.reverse();
  return out;
}

export function findWalkPath(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number },
): WalkRouteResult {
  const key = `${from.lat.toFixed(5)},${from.lng.toFixed(5)}->${to.lat.toFixed(5)},${to.lng.toFixed(5)}`;
  const cached = walkCache.get(key);
  if (cached) return cached;

  const directDist = haversineMeters(from.lat, from.lng, to.lat, to.lng);
  const startSnap = findNearestWalkNode(from.lat, from.lng);
  const endSnap = findNearestWalkNode(to.lat, to.lng);

  if (startSnap.dist > MAX_SNAP_METERS || endSnap.dist > MAX_SNAP_METERS) {
    const fallback: WalkRouteResult = {
      path: [
        [from.lat, from.lng],
        [to.lat, to.lng],
      ],
      distanceMeters: Math.round(directDist * WALK_FALLBACK_FACTOR),
    };
    walkCache.set(key, fallback);
    return fallback;
  }

  const nodePath = runDijkstra(startSnap.index, endSnap.index);
  if (!nodePath) {
    const fallback: WalkRouteResult = {
      path: [
        [from.lat, from.lng],
        [to.lat, to.lng],
      ],
      distanceMeters: Math.round(directDist * WALK_FALLBACK_FACTOR),
    };
    walkCache.set(key, fallback);
    return fallback;
  }

  const coords: [number, number][] = [];
  if (startSnap.dist > 4) {
    coords.push([from.lat, from.lng]);
  }
  for (let i = 0; i < nodePath.length; i++) {
    coords.push(WALK_NODES[nodePath[i]]);
  }
  if (endSnap.dist > 4) {
    coords.push([to.lat, to.lng]);
  }

  if (coords.length < 2) {
    coords.push([to.lat, to.lng]);
  }

  let totalMeters = 0;
  for (let i = 0; i < coords.length - 1; i++) {
    totalMeters += haversineMeters(coords[i][0], coords[i][1], coords[i + 1][0], coords[i + 1][1]);
  }

  const result: WalkRouteResult = {
    path: coords,
    distanceMeters: Math.max(1, Math.round(totalMeters)),
  };
  walkCache.set(key, result);
  return result;
}
