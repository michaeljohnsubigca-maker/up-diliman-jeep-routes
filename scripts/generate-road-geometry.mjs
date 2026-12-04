import fs from 'node:fs';
import path from 'node:path';

// Parses STOPS and JEEP_ROUTES directly from src/data/routes.ts via regex/eval-safe extraction
const routesSrc = fs.readFileSync(path.resolve('src/data/routes.ts'), 'utf8');

const stopMap = new Map();
const stopRegex = /\{\s*id:\s*'([^']+)'[\s\S]*?lat:\s*([\d.]+),\s*lng:\s*([\d.]+)/g;
for (const m of routesSrc.matchAll(stopRegex)) {
  stopMap.set(m[1], { id: m[1], lat: parseFloat(m[2]), lng: parseFloat(m[3]) });
}

const routeStopLists = [];
const routeRegex = /id:\s*'(ikot|philcoa|sm-north|katipunan)'[\s\S]*?kind:\s*'([^']+)'[\s\S]*?stopIds:\s*\[([\s\S]*?)\]/g;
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

async function fetchOsrmSegment(fromStop, toStop) {
  const url = `https://router.project-osrm.org/route/v1/driving/${fromStop.lng},${fromStop.lat};${toStop.lng},${toStop.lat}?overview=full&geometries=geojson`;
  const res = await fetch(url, { headers: { 'User-Agent': 'up-jeep-routes-builder/1.0' } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  if (data.code !== 'Ok' || !data.routes?.[0]?.geometry?.coordinates) {
    throw new Error(`OSRM error: ${data.code}`);
  }
  const pts = data.routes[0].geometry.coordinates.map(([lng, lat]) => [
    roundCoord(lat),
    roundCoord(lng),
  ]);
  const roadDist = data.routes[0].distance;
  const directDist = haversine([fromStop.lat, fromStop.lng], [toStop.lat, toStop.lng]);
  return { pts, roadDist, directDist };
}

// Exact intersection geometry for short campus turns where OSM oneway tags cause OSRM detours
const OVERRIDES = {
  'nsri-stat->palma-hall': [
    [14.65249, 121.06864],
    [14.65317, 121.06863],
    [14.65387, 121.06862],
    [14.65388, 121.06986],
  ],
  'malcolm-law->atencio-ic': [
    [14.65615, 121.07213],
    [14.65616, 121.07276],
    [14.65571, 121.07308],
    [14.65755, 121.07308],
    [14.65755, 121.0729],
  ],
  'bahay-ng-alumni->university-theater': [
    [14.65758, 121.0666],
    [14.65758, 121.06509],
    [14.65758, 121.0648],
    [14.65644, 121.06478],
    [14.65626, 121.06477],
    [14.6561, 121.06492],
    [14.6561, 121.0658],
  ],
  'cmu->quezon-hall': [
    [14.65593, 121.06475],
    [14.6553, 121.06447],
    [14.655, 121.06431],
    [14.65482, 121.06431],
  ],
  'quezon-hall->cmc': [
    [14.65482, 121.06431],
    [14.655, 121.06431],
    [14.65593, 121.06475],
    [14.65626, 121.06477],
    [14.65644, 121.06478],
    [14.65758, 121.0648],
  ],
};

async function main() {
  const result = {};
  let fallbackCount = 0;

  for (const [key, [fromId, toId]] of pairs.entries()) {
    if (OVERRIDES[key]) {
      result[key] = OVERRIDES[key];
      console.log(`OVERRIDE ${key}: ${result[key].length} pts`);
      continue;
    }
    const fromStop = stopMap.get(fromId);
    const toStop = stopMap.get(toId);
    if (!fromStop || !toStop) {
      throw new Error(`Missing stop for ${key}`);
    }
    try {
      const { pts, roadDist, directDist } = await fetchOsrmSegment(fromStop, toStop);
      // Guard against OSM oneway-tag detours inside campus (> 2.8x straight line for short campus hops)
      if (directDist < 900 && roadDist > Math.max(700, directDist * 2.8)) {
        console.warn(`Detour warning ${key}: direct=${Math.round(directDist)}m road=${Math.round(roadDist)}m -> keeping endpoints`);
        result[key] = [
          [roundCoord(fromStop.lat), roundCoord(fromStop.lng)],
          [roundCoord(toStop.lat), roundCoord(toStop.lng)],
        ];
        fallbackCount += 1;
      } else {
        result[key] = pts;
        console.log(`OK ${key}: ${pts.length} pts (${Math.round(roadDist)}m)`);
      }
    } catch (err) {
      console.warn(`Fallback ${key}: ${err.message}`);
      result[key] = [
        [roundCoord(fromStop.lat), roundCoord(fromStop.lng)],
        [roundCoord(toStop.lat), roundCoord(toStop.lng)],
      ];
      fallbackCount += 1;
    }
    await new Promise((r) => setTimeout(r, 120));
  }

  const out = `// Auto-generated by scripts/generate-road-geometry.mjs from OSRM road network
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
  fs.writeFileSync(path.resolve('src/data/roadGeometry.ts'), out);
  console.log(`Wrote src/data/roadGeometry.ts (${Object.keys(result).length} segments, ${fallbackCount} fallbacks)`);
}

main();
