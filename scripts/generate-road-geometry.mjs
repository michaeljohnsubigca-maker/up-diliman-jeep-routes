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

// Exact OSM intersection waypoints for short campus turns where oneway tags cause OSRM detours
const OVERRIDES = {
  'surp->lakandula-arch': [
    [14.65482, 121.06233],
    [14.65296, 121.06233],
    [14.65303, 121.0638],
  ],
  'lakandula-arch->vargas-our': [
    [14.65303, 121.0638],
    [14.65303, 121.06517],
    [14.6523, 121.0662],
  ],
  'vargas-our->nsri-stat': [
    [14.6523, 121.0662],
    [14.6518, 121.067],
    [14.65249, 121.06864],
  ],
  'nsri-stat->palma-hall': [
    [14.65249, 121.06864],
    [14.65252, 121.07069],
  ],
  'palma-hall->lagmay-slis': [
    [14.65252, 121.07069],
    [14.65253, 121.07169],
    [14.65315, 121.07168],
  ],
  'lagmay-slis->benitez-upis': [
    [14.65315, 121.07168],
    [14.65391, 121.07166],
  ],
  'benitez-upis->vinzons': [
    [14.65391, 121.07166],
    [14.65393, 121.07266],
    [14.65405, 121.07285],
  ],
  'malcolm-law->atencio-ic': [
    [14.65616, 121.07276],
    [14.65756, 121.07274],
    [14.6584, 121.07273],
  ],
  'atencio-ic->uhs-phs': [
    [14.6584, 121.07273],
    [14.65945, 121.07272],
    [14.65944, 121.07161],
  ],
  'cswcd-dmst->surp': [
    [14.65769, 121.06236],
    [14.65496, 121.06233],
  ],
  'surp->gyudfood-cfa': [
    [14.65496, 121.06233],
    [14.65296, 121.06233],
    [14.65185, 121.06233],
  ],
  'surp->ncpag': [
    [14.65496, 121.06233],
    [14.65492, 121.0604],
  ],
  'shuster-gate->gt-toyota': [
    [14.65359, 121.07451],
    [14.65567, 121.07456],
    [14.65757, 121.07451],
    [14.65756, 121.07379],
  ],
};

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
      if (directDist < 900 && roadDist > Math.max(700, directDist * 2.5)) {
        console.warn(
          `Detour warning ${key}: direct=${Math.round(directDist)}m road=${Math.round(roadDist)}m -> keeping endpoints`,
        );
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

  const out = `// Auto-generated by scripts/generate-road-geometry.mjs from OSRM + OSM UP Diliman road network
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
  console.log(
    `Wrote src/data/roadGeometry.ts (${Object.keys(result).length} segments, ${fallbackCount} fallbacks)`,
  );
}

main();
