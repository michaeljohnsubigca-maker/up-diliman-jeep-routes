import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Locate, Pause, Play } from 'lucide-react';
import { JEEP_ROUTES, STOP_BY_ID, STOPS, type RouteId } from '../data/routes';
import type { LatLngPoint } from '../lib/externalMaps';
import { getRoutePolylineCoords, type JourneyPlan } from '../lib/router';

interface CampusMapProps {
  selectedPlan: JourneyPlan | null;
  originId: string;
  destinationId: string;
  routeFilter: RouteId | 'all';
  userLocation: LatLngPoint | null;
  onPickStop: (role: 'origin' | 'destination', stopId: string) => void;
}

const UPD_CENTER: [number, number] = [14.6545, 121.0684];

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function createPinIcon(label: string, variant: 'origin' | 'dest' | 'transfer'): L.DivIcon {
  const size = variant === 'transfer' ? 24 : 28;
  return L.divIcon({
    className: '',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `<div class="pin-marker pin-${variant}" style="width:${size}px;height:${size}px;">${escapeHtml(label)}</div>`,
  });
}

function createDotIcon(colorHex?: string): L.DivIcon {
  const border = colorHex ?? '#4b5563';
  return L.divIcon({
    className: '',
    iconSize: [10, 10],
    iconAnchor: [5, 5],
    html: `<div class="stop-dot-marker" style="width:10px;height:10px;border-color:${border};"></div>`,
  });
}

function createUserLocationIcon(): L.DivIcon {
  return L.divIcon({
    className: '',
    iconSize: [16, 16],
    iconAnchor: [8, 8],
    html: '<div class="user-gps-dot"></div>',
  });
}

export function CampusMap({
  selectedPlan,
  originId,
  destinationId,
  routeFilter,
  userLocation,
  onPickStop,
}: CampusMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const userLayerRef = useRef<L.LayerGroup | null>(null);
  const onPickStopRef = useRef(onPickStop);
  onPickStopRef.current = onPickStop;

  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const map = L.map(el, {
      center: UPD_CENTER,
      zoom: 15,
      zoomControl: false,
    });

    L.control.zoom({ position: 'topright' }).addTo(map);

    L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
      {
        attribution: 'Tiles &copy; Esri &mdash; OpenStreetMap contributors',
        maxZoom: 19,
      },
    ).addTo(map);

    routeLayerRef.current = L.layerGroup().addTo(map);
    userLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      routeLayerRef.current = null;
      userLayerRef.current = null;
    };
  }, []);

  // User shared GPS marker
  useEffect(() => {
    const map = mapRef.current;
    const layer = userLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    if (!userLocation) return;

    if (userLocation.accuracy && userLocation.accuracy < 1500) {
      L.circle([userLocation.lat, userLocation.lng], {
        radius: userLocation.accuracy,
        color: '#1a73e8',
        weight: 1,
        fillColor: '#1a73e8',
        fillOpacity: 0.12,
        interactive: false,
      }).addTo(layer);
    }

    L.marker([userLocation.lat, userLocation.lng], {
      icon: createUserLocationIcon(),
      zIndexOffset: 300,
    })
      .bindTooltip('Your location', { direction: 'top' })
      .addTo(layer);

    if (!selectedPlan) {
      map.setView([userLocation.lat, userLocation.lng], 16, { animate: true });
    }
  }, [userLocation, selectedPlan]);

  // Active route or overview layers
  useEffect(() => {
    const map = mapRef.current;
    const layer = routeLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    const controller = new AbortController();

    const isMobile = window.innerWidth < 768;
    const fitOptions: L.FitBoundsOptions = isMobile
      ? { paddingTopLeft: [28, 86], paddingBottomRight: [28, 220], maxZoom: 16 }
      : { paddingTopLeft: [420, 48], paddingBottomRight: [48, 48], maxZoom: 16 };

    const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const casingColor = isDark ? '#141416' : '#ffffff';

    if (selectedPlan) {
      const boundsPoints: [number, number][] = [];

      for (const leg of selectedPlan.legs) {
        if (leg.type === 'walk') {
          const fallbackPts: [number, number][] = [
            [leg.from.lat, leg.from.lng],
            [leg.to.lat, leg.to.lng],
          ];
          boundsPoints.push(...fallbackPts);

          const walkLine = L.polyline(fallbackPts, {
            color: '#4b5563',
            weight: 4,
            dashArray: '4 8',
            opacity: 0.85,
          }).addTo(layer);

          // Snap walking segments to pedestrian footpaths via OSRM foot profile
          const walkUrl = `https://router.project-osrm.org/route/v1/foot/${leg.from.lng},${leg.from.lat};${leg.to.lng},${leg.to.lat}?overview=full&geometries=geojson`;
          fetch(walkUrl, { signal: controller.signal })
            .then((r) => (r.ok ? r.json() : null))
            .then((data) => {
              const coords = data?.routes?.[0]?.geometry?.coordinates;
              if (Array.isArray(coords) && coords.length > 1 && !controller.signal.aborted) {
                walkLine.setLatLngs(
                  coords.map(([lng, lat]: [number, number]) => [lat, lng] as [number, number]),
                );
              }
            })
            .catch(() => {
              // Keep straight-line fallback silently when offline or aborted
            });
        } else {
          const pts = leg.path;
          boundsPoints.push(...pts);

          // 1. Road casing for Google-Maps contrast
          L.polyline(pts, {
            color: casingColor,
            weight: 9,
            opacity: 0.92,
            lineJoin: 'round',
            lineCap: 'round',
          }).addTo(layer);

          // 2. Solid roof-colored route lane
          L.polyline(pts, {
            color: leg.route.colorHex,
            weight: 5.5,
            opacity: 0.96,
            lineJoin: 'round',
            lineCap: 'round',
          }).addTo(layer);

          // 3. Directional animated flow line indicating jeepney direction
          L.polyline(pts, {
            color: '#ffffff',
            weight: 2.5,
            opacity: 0.9,
            dashArray: '6 16',
            className: 'jeep-flow-line',
            interactive: false,
          }).addTo(layer);

          for (let i = 1; i < leg.stops.length - 1; i++) {
            const stop = leg.stops[i];
            L.marker([stop.lat, stop.lng], {
              icon: createDotIcon(leg.route.colorHex),
            })
              .bindTooltip(stop.shortName, { direction: 'top', offset: [0, -6] })
              .addTo(layer);
          }
        }
      }

      const originStop = STOP_BY_ID[originId];
      const destStop = STOP_BY_ID[destinationId];

      selectedPlan.legs.forEach((leg, index) => {
        if (leg.type === 'jeep' && index > 0 && leg.from.id !== originId) {
          L.marker([leg.from.lat, leg.from.lng], {
            icon: createPinIcon('T', 'transfer'),
          })
            .bindTooltip(`Board ${leg.route.name} at ${leg.from.shortName}`, {
              direction: 'top',
            })
            .addTo(layer);
        }
      });

      if (originStop) {
        L.marker([originStop.lat, originStop.lng], {
          icon: createPinIcon('A', 'origin'),
          zIndexOffset: 200,
        })
          .bindTooltip(`Start: ${originStop.shortName}`, { direction: 'top' })
          .addTo(layer);
      }

      if (destStop) {
        L.marker([destStop.lat, destStop.lng], {
          icon: createPinIcon('B', 'dest'),
          zIndexOffset: 220,
        })
          .bindTooltip(`Destination: ${destStop.shortName}`, { direction: 'top' })
          .addTo(layer);
      }

      if (boundsPoints.length >= 2) {
        map.fitBounds(L.latLngBounds(boundsPoints), fitOptions);
      }
      return () => controller.abort();
    }

    // Overview mode: draw road-snapped loops
    const visibleRoutes =
      routeFilter === 'all'
        ? JEEP_ROUTES
        : JEEP_ROUTES.filter((route) => route.id === routeFilter);

    const visibleStopIds = new Set<string>();
    const overviewPoints: [number, number][] = [];

    for (const route of visibleRoutes) {
      const coords = getRoutePolylineCoords(route.id);
      overviewPoints.push(...coords);
      route.stopIds.forEach((id) => visibleStopIds.add(id));

      L.polyline(coords, {
        color: casingColor,
        weight: routeFilter === 'all' ? 5.5 : 8,
        opacity: 0.85,
        lineJoin: 'round',
      }).addTo(layer);

      L.polyline(coords, {
        color: route.colorHex,
        weight: routeFilter === 'all' ? 3 : 5,
        opacity: routeFilter === 'all' ? 0.82 : 0.95,
        lineJoin: 'round',
      }).addTo(layer);

      if (routeFilter !== 'all') {
        L.polyline(coords, {
          color: '#ffffff',
          weight: 2.5,
          opacity: 0.9,
          dashArray: '6 16',
          className: 'jeep-flow-line',
          interactive: false,
        }).addTo(layer);
      }
    }

    for (const stop of STOPS) {
      const isSelectedPin = stop.id === originId || stop.id === destinationId;
      // Keep the simplified map uncluttered in "All" mode by showing hangouts & key terminals + selected pins
      if (
        routeFilter === 'all' &&
        !isSelectedPin &&
        stop.zone !== 'Hangouts' &&
        stop.zone !== 'Gate & Terminal'
      ) {
        continue;
      }
      if (routeFilter !== 'all' && !visibleStopIds.has(stop.id) && !isSelectedPin) continue;

      const icon =
        stop.id === originId
          ? createPinIcon('A', 'origin')
          : stop.id === destinationId
            ? createPinIcon('B', 'dest')
            : createDotIcon();

      const marker = L.marker([stop.lat, stop.lng], { icon }).addTo(layer);

      const popupEl = document.createElement('div');
      popupEl.className = 'map-popup';
      popupEl.innerHTML = `
        <p class="map-popup-title">${escapeHtml(stop.name)}</p>
        <p class="map-popup-zone">${escapeHtml(stop.zone)}</p>
        <div class="map-popup-actions">
          <button type="button" class="map-popup-btn is-primary" data-role="origin">Start here</button>
          <button type="button" class="map-popup-btn" data-role="destination">Go here</button>
        </div>
      `;

      popupEl.addEventListener('click', (e) => {
        const target = (e.target as HTMLElement).closest('button[data-role]');
        if (!target) return;
        const role = target.getAttribute('data-role') as 'origin' | 'destination';
        onPickStopRef.current(role, stop.id);
        marker.closePopup();
      });

      marker.bindPopup(popupEl);
    }

    if (routeFilter === 'all' && !userLocation) {
      map.setView(UPD_CENTER, isMobile ? 14.5 : 15);
    } else if (routeFilter !== 'all' && overviewPoints.length >= 2) {
      map.fitBounds(L.latLngBounds(overviewPoints), fitOptions);
    }

    return () => controller.abort();
  }, [selectedPlan, originId, destinationId, routeFilter, userLocation]);

  const hasAnimatedLine = Boolean(
    selectedPlan?.legs.some((l) => l.type === 'jeep') || routeFilter !== 'all',
  );

  return (
    <div className={`map-stage-wrap${isPaused ? ' is-animation-paused' : ''}`}>
      <div ref={containerRef} className="map-stage" aria-label="UP Diliman campus jeep map" />

      {(hasAnimatedLine || userLocation) && (
        <div className="map-action-bar">
          {userLocation && (
            <button
              type="button"
              className="map-pill-btn"
              onClick={() => {
                mapRef.current?.setView([userLocation.lat, userLocation.lng], 16, {
                  animate: true,
                });
              }}
            >
              <Locate size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>Center</span>
            </button>
          )}
          {hasAnimatedLine && (
            <button
              type="button"
              className="map-pill-btn"
              onClick={() => setIsPaused((prev) => !prev)}
            >
              {isPaused ? (
                <>
                  <Play size={14} strokeWidth={1.75} aria-hidden="true" />
                  <span>Play flow</span>
                </>
              ) : (
                <>
                  <Pause size={14} strokeWidth={1.75} aria-hidden="true" />
                  <span>Pause flow</span>
                </>
              )}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
