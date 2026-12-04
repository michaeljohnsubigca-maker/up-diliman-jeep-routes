import fs from 'node:fs';
import path from 'node:path';

const routesSrc = fs.readFileSync(path.resolve('src/data/routes.ts'), 'utf8');

const stopMap = new Map();
const stopRegex = /\{\s*id:\s*'([^']+)'[\s\S]*?lat:\s*([\d.]+),\s*lng:\s*([\d.]+)/g;
for (const m of routesSrc.matchAll(stopRegex)) {
  stopMap.set(m[1], { id: m[1], lat: parseFloat(m[2]), lng: parseFloat(m[3]) });
}

const routeStopLists = [];
const routeRegex =
  /id:\s*'(ikot|philcoa|sm-north|katipunan)'[\s\S]*?kind:\s*'([^']+)'[\s\S]*?stopIds:\s*\[([\s\S]*?)\]/g;
for (const m of routesSrc.matchAll(routeRegex)) {
  const kind = m[2];
  const ids = [...m[3].matchAll(/'([^']+)'/g)].map((x) => x[1]);
  routeStopLists.push({ id: m[1], kind, ids });
}

const pairs = new Map();
for (const route of routeStopLists) {
  for (let i = 0; i < route.ids.length - 1; i++) {
    const a = route.ids[i];
    const b = route.ids[i + 1];
    pairs.set(`${a}->${b}`, [a, b]);
  }
  if (route.kind === 'loop') {
    const last = route.ids[route.ids.length - 1];
    const first = route.ids[0];
    pairs.set(`${last}->${first}`, [last, first]);
  }
  if (route.kind === 'two-way') {
    for (let i = route.ids.length - 1; i > 0; i--) {
      const a = route.ids[i];
      const b = route.ids[i - 1];
      pairs.set(`${a}->${b}`, [a, b]);
    }
  }
}

// Bounding box covering UP Diliman campus + Katipunan/UPTC + NCPAG/Commonwealth gate
const BBOX = {
  south: 14.644,
  west: 121.057,
  north: 14.663,
  east: 121.078,
};

function insideBbox(stop) {
  return (
    stop.lat >= BBOX.south + 0.0005 &&
    stop.lat <= BBOX.north - 0.0005 &&
    stop.lng >= BBOX.west + 0.0005 &&
    stop.lng <= BBOX.east - 0.0005
  );
}

function roundCoord(n) {
  return Math.round(n * 100000) / 100000;
}

function haversine(a, b) {
  const R = 6371000;
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b[0] - a[0]);
  const dLng = rad(b[1] - a[1]);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function perpDistanceMeters(p, a, b) {
  const cosLat = Math.cos((a[0] * Math.PI) / 180);
  const scaleLat = 111320;
  const scaleLng = 111320 * cosLat;
  const ax = a[1] * scaleLng;
  const ay = a[0] * scaleLat;
  const bx = b[1] * scaleLng;
  const by = b[0] * scaleLat;
  const px = p[1] * scaleLng;
  const py = p[0] * scaleLat;
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

const DRIVABLE_HIGHWAYS = new Set([
  'trunk',
  'trunk_link',
  'primary',
  'primary_link',
  'secondary',
  'secondary_link',
  'tertiary',
  'tertiary_link',
  'unclassified',
  'residential',
  'living_street',
  'service',
]);

const WALKABLE_HIGHWAYS = new Set([
  'footway',
  'path',
  'pedestrian',
  'steps',
  'living_street',
  'residential',
  'service',
  'unclassified',
  'tertiary',
  'tertiary_link',
  'secondary',
  'secondary_link',
  'track',
]);

function buildGraph(osmData, mode) {
  const nodeCoords = new Map();
  for (const el of osmData.elements) {
    if (el.type === 'node') {
      nodeCoords.set(el.id, [el.lat, el.lon]);
    }
  }

  const adj = new Map();
  const addEdge = (u, v, weight) => {
    if (!adj.has(u)) adj.set(u, []);
    adj.get(u).push([v, weight]);
  };

  for (const el of osmData.elements) {
    if (el.type !== 'way' || !el.tags?.highway || !Array.isArray(el.nodes)) continue;
    const hw = el.tags.highway;
    const access = el.tags.access;
    const service = el.tags.service;

    if (mode === 'drive') {
      if (!DRIVABLE_HIGHWAYS.has(hw)) continue;
      if (access === 'private' || access === 'no') continue;
      if (hw === 'service' && (service === 'parking_aisle' || service === 'driveway')) continue;
    } else {
      if (!WALKABLE_HIGHWAYS.has(hw)) continue;
      if (el.tags.foot === 'no' || access === 'no') continue;
      if (access === 'private' && hw === 'service') continue;
    }

    // Prefer main roads slightly over service roads for driving, prefer footpaths/campus paths for walking
    let penalty = 1.0;
    if (mode === 'drive') {
      if (hw === 'service') penalty = 1.6;
      else if (hw === 'residential' || hw === 'living_street') penalty = 1.08;
    } else {
      if (hw === 'footway' || hw === 'path' || hw === 'pedestrian' || hw === 'steps') penalty = 0.96;
      else if (hw === 'secondary' || hw === 'secondary_link') penalty = 1.15;
    }

    for (let i = 0; i < el.nodes.length - 1; i++) {
      const u = el.nodes[i];
      const v = el.nodes[i + 1];
      const cu = nodeCoords.get(u);
      const cv = nodeCoords.get(v);
      if (!cu || !cv) continue;
      const d = haversine(cu, cv);
      const w = d * penalty;
      addEdge(u, v, w);
      addEdge(v, u, w);
    }
  }

  // Keep only the largest connected component so snaps never land on disconnected loops
  const visited = new Set();
  let largest = [];
  for (const start of adj.keys()) {
    if (visited.has(start)) continue;
    const comp = [];
    const queue = [start];
    visited.add(start);
    while (queue.length > 0) {
      const cur = queue.pop();
      comp.push(cur);
      for (const [nb] of adj.get(cur) || []) {
        if (!visited.has(nb)) {
          visited.add(nb);
          queue.push(nb);
        }
      }
    }
    if (comp.length > largest.length) largest = comp;
  }

  const keepSet = new Set(largest);
  const filteredAdj = new Map();
  for (const id of largest) {
    filteredAdj.set(
      id,
      (adj.get(id) || []).filter(([nb]) => keepSet.has(nb)),
    );
  }

  return { nodeCoords, adj: filteredAdj, nodeIds: largest };
}

function findNearestNode(graph, lat, lng) {
  let bestId = null;
  let bestDist = Infinity;
  for (const id of graph.nodeIds) {
    const c = graph.nodeCoords.get(id);
    const d = haversine([lat, lng], c);
    if (d < bestDist) {
      bestDist = d;
      bestId = id;
    }
  }
  return { id: bestId, dist: bestDist };
}

function dijkstra(graph, startId, endId) {
  if (startId === endId) return [graph.nodeCoords.get(startId)];
  const dist = new Map();
  const prev = new Map();
  dist.set(startId, 0);

  // Binary min-heap
  const heap = [[0, startId]];
  const push = (item) => {
    heap.push(item);
    let i = heap.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heap[p][0] <= heap[i][0]) break;
      [heap[p], heap[i]] = [heap[i], heap[p]];
      i = p;
    }
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop();
    if (heap.length > 0) {
      heap[0] = last;
      let i = 0;
      while (true) {
        let l = 2 * i + 1;
        let r = 2 * i + 2;
        let s = i;
        if (l < heap.length && heap[l][0] < heap[s][0]) s = l;
        if (r < heap.length && heap[r][0] < heap[s][0]) s = r;
        if (s === i) break;
        [heap[s], heap[i]] = [heap[i], heap[s]];
        i = s;
      }
    }
    return top;
  };

  while (heap.length > 0) {
    const [d, u] = pop();
    if (d > (dist.get(u) ?? Infinity)) continue;
    if (u === endId) break;
    for (const [v, w] of graph.adj.get(u) || []) {
      const nd = d + w;
      if (nd < (dist.get(v) ?? Infinity)) {
        dist.set(v, nd);
        prev.set(v, u);
        push([nd, v]);
      }
    }
  }

  if (!prev.has(endId)) return null;
  const pathIds = [];
  let cur = endId;
  while (cur !== undefined) {
    pathIds.push(cur);
    if (cur === startId) break;
    cur = prev.get(cur);
  }
  pathIds.reverse();
  return pathIds.map((id) => {
    const c = graph.nodeCoords.get(id);
    return [roundCoord(c[0]), roundCoord(c[1])];
  });
}

function simplifyWalkGraph(graph) {
  // Contract degree-2 collinear nodes (deviation < 2.2m) to keep graph compact while preserving all curves & corners
  const adj = new Map();
  for (const [u, edges] of graph.adj.entries()) {
    const dedup = new Map();
    for (const [v] of edges) {
      if (v === u) continue;
      const d = haversine(graph.nodeCoords.get(u), graph.nodeCoords.get(v));
      if (!dedup.has(v) || d < dedup.get(v)) dedup.set(v, d);
    }
    adj.set(u, dedup);
  }

  let removed = 0;
  for (const u of Array.from(adj.keys())) {
    const nbs = adj.get(u);
    if (!nbs || nbs.size !== 2) continue;
    const [a, b] = Array.from(nbs.keys());
    if (a === b) continue;
    const ca = graph.nodeCoords.get(a);
    const cu = graph.nodeCoords.get(u);
    const cb = graph.nodeCoords.get(b);
    const dev = perpDistanceMeters(cu, ca, cb);
    const totalLen = nbs.get(a) + nbs.get(b);
    if (dev <= 2.2 && totalLen <= 120) {
      const na = adj.get(a);
      const nb = adj.get(b);
      if (!na || !nb) continue;
      na.delete(u);
      nb.delete(u);
      const existing = na.get(b);
      if (existing === undefined || totalLen < existing) {
        na.set(b, totalLen);
        nb.set(a, totalLen);
      }
      adj.delete(u);
      removed += 1;
    }
  }

  const ids = Array.from(adj.keys());
  const idToIdx = new Map(ids.map((id, i) => [id, i]));
  const nodes = ids.map((id) => {
    const c = graph.nodeCoords.get(id);
    return [roundCoord(c[0]), roundCoord(c[1])];
  });
  const compactAdj = ids.map((id) => {
    const out = [];
    for (const [nbId, dist] of adj.get(id).entries()) {
      out.push([idToIdx.get(nbId), Math.max(1, Math.round(dist))]);
    }
    return out;
  });

  console.log(
    `Walk graph simplified: ${graph.nodeIds.length} -> ${nodes.length} nodes (removed ${removed} collinear nodes)`,
  );
  return { nodes, adj: compactAdj };
}

async function fetchOsrmSegment(fromStop, toStop) {
  const url = `https://router.project-osrm.org/route/v1/driving/${fromStop.lng},${fromStop.lat};${toStop.lng},${toStop.lat}?overview=full&geometries=geojson`;
  const res = await fetch(url, { headers: { 'User-Agent': 'up-jeep-routes-builder/2.0' } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  if (data.code !== 'Ok' || !data.routes?.[0]?.geometry?.coordinates) {
    throw new Error(`OSRM error: ${data.code}`);
  }
  const pts = data.routes[0].geometry.coordinates.map(([lng, lat]) => [
    roundCoord(lat),
    roundCoord(lng),
  ]);
  return { pts, roadDist: data.routes[0].distance };
}

async function main() {
  const overpassQuery = `[out:json][timeout:30];way["highway"](${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east});(._;>;);out body;`;
  const overpassUrl = `https://overpass-api.de/api/interpreter`;
  console.log(`Downloading UP Diliman OSM highway network from Overpass API...`);
  const res = await fetch(overpassUrl, {
    method: 'POST',
    headers: {
      'User-Agent': 'up-jeep-routes-builder/2.0',
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: `data=${encodeURIComponent(overpassQuery)}`,
  });
  if (!res.ok) {
    throw new Error(`OSM download failed: HTTP ${res.status}`);
  }
  const osmData = await res.json();
  console.log(`Downloaded ${osmData.elements.length} OSM highway elements.`);

  const driveGraph = buildGraph(osmData, 'drive');
  console.log(`Drivable campus road graph: ${driveGraph.nodeIds.length} nodes.`);

  const walkGraph = buildGraph(osmData, 'walk');
  console.log(`Walkable campus graph (raw): ${walkGraph.nodeIds.length} nodes.`);

  // 1. Build roadGeometry.ts for all 37 jeep segments
  const result = {};
  let externalCount = 0;

  for (const [key, [fromId, toId]] of pairs.entries()) {
    const fromStop = stopMap.get(fromId);
    const toStop = stopMap.get(toId);
    if (!fromStop || !toStop) throw new Error(`Missing stop for ${key}`);

    if (insideBbox(fromStop) && insideBbox(toStop)) {
      const startSnap = findNearestNode(driveGraph, fromStop.lat, fromStop.lng);
      const endSnap = findNearestNode(driveGraph, toStop.lat, toStop.lng);
      const pts = dijkstra(driveGraph, startSnap.id, endSnap.id);
      if (pts && pts.length >= 2) {
        result[key] = pts;
        let len = 0;
        for (let i = 0; i < pts.length - 1; i++) len += haversine(pts[i], pts[i + 1]);
        console.log(
          `OSM ${key}: ${pts.length} pts (${Math.round(len)}m, snap ${Math.round(startSnap.dist)}m/${Math.round(endSnap.dist)}m)`,
        );
        continue;
      }
    }

    // External arterial segments (SM North <-> Philcoa, Philcoa <-> NCPAG, LRT-2 Katipunan <-> UPTC)
    externalCount += 1;
    const { pts, roadDist } = await fetchOsrmSegment(fromStop, toStop);
    result[key] = pts;
    console.log(`OSRM ${key}: ${pts.length} pts (${Math.round(roadDist)}m)`);
    await new Promise((r) => setTimeout(r, 120));
  }

  const roadOut = `// Auto-generated by scripts/generate-road-geometry.mjs from OSM UP Diliman road network + OSRM arterials
export const SEGMENT_GEOMETRY: Record<string, [number, number][]> = ${JSON.stringify(result, null, 2)};

export function getSegmentPath(
  fromId: string,
  toId: string,
  fallbackFrom: [number, number],
  fallbackTo: [number, number],
): [number, number][] {
  return SEGMENT_GEOMETRY[\`\${fromId}->\${toId}\`] ?? [fallbackFrom, fallbackTo];
}
`;
  fs.writeFileSync(path.resolve('src/data/roadGeometry.ts'), roadOut);
  console.log(
    `Wrote src/data/roadGeometry.ts (${Object.keys(result).length} segments, ${externalCount} external OSRM)`,
  );

  // 2. Build compact local walkGraph.ts for instant offline footpath routing
  const simplified = simplifyWalkGraph(walkGraph);
  const walkOut = `// Auto-generated by scripts/generate-road-geometry.mjs from OSM UP Diliman walkable paths & roads
// Nodes are [lat, lng]; edges are [neighborIndex, distanceMeters]
export const WALK_NODES: [number, number][] = ${JSON.stringify(simplified.nodes)};
export const WALK_ADJ: [number, number][][] = ${JSON.stringify(simplified.adj)};
`;
  fs.writeFileSync(path.resolve('src/data/walkGraph.ts'), walkOut);
  const sizeKb = Math.round(Buffer.byteLength(walkOut, 'utf8') / 1024);
  console.log(`Wrote src/data/walkGraph.ts (${simplified.nodes.length} nodes, ${sizeKb} KB)`);
}

main();
