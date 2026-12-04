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
]);

// Directional carriageway snap coordinates & OSRM bearings for divided highways
const SEGMENT_SNAP_OVERRIDES = {
  'ncpag->surp': { from: [14.65477, 121.0604], to: [14.6548, 121.06233] },
  'surp->lakandula-arch': { from: [14.6548, 121.06233] },
  'surp->ncpag': { from: [14.65496, 121.06233], to: [14.65493, 121.0604] },
  'philcoa->ncpag': {
    from: [14.65372, 121.05326],
    to: [14.65477, 121.0604],
    bearings: '50,45;90,45',
  },
  'ncpag->philcoa': {
    from: [14.65493, 121.0604],
    to: [14.65412, 121.05285],
    bearings: '270,45;230,45',
  },
  'sm-north->philcoa': {
    from: [14.65523, 121.0323],
    to: [14.65372, 121.05326],
    bearings: '110,45;50,45',
  },
  'philcoa->sm-north': {
    from: [14.65412, 121.05285],
    to: [14.65584, 121.03195],
    bearings: '230,45;290,45',
  },
  'lrt-katipunan->uptc': {
    from: [14.6313, 121.07424],
    to: [14.65036, 121.07448],
    bearings: '0,45;0,45',
  },
  'uptc->lrt-katipunan': {
    from: [14.6502, 121.07431],
    to: [14.63095, 121.07368],
    bearings: '180,45;200,90',
  },
  'uptc->shuster-gate': { from: [14.65036, 121.07448], to: [14.65351, 121.07451] },
  'shuster-gate->gt-toyota': { from: [14.65351, 121.07451] },
  'gt-toyota->shuster-gate': { to: [14.65359, 121.07428] },
  'shuster-gate->uptc': { from: [14.65359, 121.07428], to: [14.6502, 121.07431] },
};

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
    } else {
      if (!WALKABLE_HIGHWAYS.has(hw)) continue;
      if (el.tags.foot === 'no' || access === 'no') continue;
      if (access === 'private' && hw === 'service') continue;
    }

    // Prefer main roads slightly over residential roads for driving, prefer footpaths/campus paths for walking
    let penalty = 1.0;
    if (mode === 'drive') {
      if (hw === 'residential' || hw === 'living_street') penalty = 1.08;
    } else {
      if (hw === 'footway' || hw === 'path' || hw === 'pedestrian' || hw === 'steps') penalty = 0.96;
      else if (hw === 'secondary' || hw === 'secondary_link') penalty = 1.15;
    }

    const oneway = el.tags.oneway;
    const allowFwd = mode !== 'drive' || oneway !== '-1';
    const allowRev = mode !== 'drive' || (oneway !== 'yes' && oneway !== '1');

    for (let i = 0; i < el.nodes.length - 1; i++) {
      const u = el.nodes[i];
      const v = el.nodes[i + 1];
      const cu = nodeCoords.get(u);
      const cv = nodeCoords.get(v);
      if (!cu || !cv) continue;
      const d = haversine(cu, cv);
      const w = d * penalty;
      if (allowFwd) addEdge(u, v, w);
      if (allowRev) addEdge(v, u, w);
    }
  }

  // Keep only the largest connected component (treating directed graph as undirected for connectivity)
  const undirAdj = new Map();
  for (const [u, edges] of adj.entries()) {
    if (!undirAdj.has(u)) undirAdj.set(u, []);
    for (const [v] of edges) {
      undirAdj.get(u).push(v);
      if (!undirAdj.has(v)) undirAdj.set(v, []);
      undirAdj.get(v).push(u);
    }
  }

  const visited = new Set();
  let largest = [];
  for (const start of undirAdj.keys()) {
    if (visited.has(start)) continue;
    const comp = [];
    const queue = [start];
    visited.add(start);
    while (queue.length > 0) {
      const cur = queue.pop();
      comp.push(cur);
      for (const nb of undirAdj.get(cur) || []) {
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

function projectOnEdge(p, a, b) {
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
  const t = lenSq === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  const proj = [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
  const dist = Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
  return { t, proj, dist };
}

function findNearestEdge(graph, lat, lng) {
  let best = null;
  let bestDist = Infinity;
  const p = [lat, lng];
  for (const u of graph.nodeIds) {
    const cu = graph.nodeCoords.get(u);
    for (const [v, w] of graph.adj.get(u) || []) {
      const cv = graph.nodeCoords.get(v);
      const { t, proj, dist } = projectOnEdge(p, cu, cv);
      if (dist < bestDist) {
        bestDist = dist;
        best = { u, v, w, t, proj, dist };
      }
    }
  }
  return best;
}

function dijkstraEdgeSnapped(graph, startCoord, endCoord) {
  const startEdge = findNearestEdge(graph, startCoord[0], startCoord[1]);
  const endEdge = findNearestEdge(graph, endCoord[0], endCoord[1]);
  if (!startEdge || !endEdge) return null;

  const hasReverse = (a, b) => (graph.adj.get(b) || []).some(([nb]) => nb === a);

  const START_V = '__START__';
  const END_V = '__END__';
  const localCoords = new Map(graph.nodeCoords);
  localCoords.set(START_V, startEdge.proj);
  localCoords.set(END_V, endEdge.proj);

  const extraEdges = new Map();
  const addExtra = (a, b, w) => {
    if (!extraEdges.has(a)) extraEdges.set(a, []);
    extraEdges.get(a).push([b, w]);
  };

  addExtra(START_V, startEdge.v, (1 - startEdge.t) * startEdge.w);
  if (startEdge.t * startEdge.w <= 5 || hasReverse(startEdge.u, startEdge.v)) {
    addExtra(START_V, startEdge.u, startEdge.t * startEdge.w);
  }
  addExtra(endEdge.u, END_V, endEdge.t * endEdge.w);
  if ((1 - endEdge.t) * endEdge.w <= 5 || hasReverse(endEdge.u, endEdge.v)) {
    addExtra(endEdge.v, END_V, (1 - endEdge.t) * endEdge.w);
  }
  if (startEdge.u === endEdge.u && startEdge.v === endEdge.v && startEdge.t <= endEdge.t) {
    addExtra(START_V, END_V, (endEdge.t - startEdge.t) * startEdge.w);
  }

  const dist = new Map([[START_V, 0]]);
  const prev = new Map();
  const heap = [[0, START_V]];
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
        const l = 2 * i + 1;
        const r = 2 * i + 2;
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
    if (u === END_V) break;
    const neighbors = [...(graph.adj.get(u) || []), ...(extraEdges.get(u) || [])];
    for (const [v, w] of neighbors) {
      const nd = d + w;
      if (nd < (dist.get(v) ?? Infinity)) {
        dist.set(v, nd);
        prev.set(v, u);
        push([nd, v]);
      }
    }
  }

  if (!prev.has(END_V)) return null;
  const pathIds = [];
  let cur = END_V;
  while (cur !== undefined) {
    pathIds.push(cur);
    if (cur === START_V) break;
    cur = prev.get(cur);
  }
  pathIds.reverse();
  const pts = [];
  for (const id of pathIds) {
    const c = localCoords.get(id);
    const rounded = [roundCoord(c[0]), roundCoord(c[1])];
    const last = pts[pts.length - 1];
    if (!last || last[0] !== rounded[0] || last[1] !== rounded[1]) {
      pts.push(rounded);
    }
  }
  return { pts, startDist: startEdge.dist, endDist: endEdge.dist };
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

async function fetchOsrmSegment(fromCoord, toCoord, bearings) {
  const bParam = bearings ? `&bearings=${bearings}` : '';
  const url = `https://router.project-osrm.org/route/v1/driving/${fromCoord[1]},${fromCoord[0]};${toCoord[1]},${toCoord[0]}?overview=full&geometries=geojson${bParam}`;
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
  let osmData;
  const cachePath = '/tmp/upd_osm.json';
  if (process.env.USE_CACHED_OSM && fs.existsSync(cachePath)) {
    osmData = JSON.parse(fs.readFileSync(cachePath, 'utf8'));
    console.log(`Loaded cached OSM network from ${cachePath}.`);
  } else {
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
    osmData = await res.json();
  }
  console.log(`Loaded ${osmData.elements.length} OSM highway elements.`);

  const driveGraph = buildGraph(osmData, 'drive');
  console.log(`Drivable campus road graph: ${driveGraph.nodeIds.length} nodes.`);

  const walkGraph = buildGraph(osmData, 'walk');
  console.log(`Walkable campus graph (raw): ${walkGraph.nodeIds.length} nodes.`);

  const result = {};
  let externalCount = 0;

  for (const [key, [fromId, toId]] of pairs.entries()) {
    const fromStop = stopMap.get(fromId);
    const toStop = stopMap.get(toId);
    if (!fromStop || !toStop) throw new Error(`Missing stop for ${key}`);

    const override = SEGMENT_SNAP_OVERRIDES[key] || {};
    const fromCoord = override.from || [fromStop.lat, fromStop.lng];
    const toCoord = override.to || [toStop.lat, toStop.lng];

    if (insideBbox(fromStop) && insideBbox(toStop)) {
      const snapped = dijkstraEdgeSnapped(driveGraph, fromCoord, toCoord);
      if (snapped && snapped.pts.length >= 2) {
        result[key] = snapped.pts;
        let len = 0;
        for (let i = 0; i < snapped.pts.length - 1; i++) len += haversine(snapped.pts[i], snapped.pts[i + 1]);
        console.log(
          `OSM ${key}: ${snapped.pts.length} pts (${Math.round(len)}m, snap ${Math.round(snapped.startDist)}m/${Math.round(snapped.endDist)}m)`,
        );
        continue;
      }
    }

    // External arterial segments (SM North <-> Philcoa, Philcoa <-> NCPAG, LRT-2 Katipunan <-> UPTC)
    externalCount += 1;
    const { pts, roadDist } = await fetchOsrmSegment(fromCoord, toCoord, override.bearings);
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
