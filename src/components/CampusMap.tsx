import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { JEEP_ROUTES, STOP_BY_ID, STOPS, type RouteId } from '../data/routes';
import { getRoutePolylineCoords, type JourneyPlan } from '../lib/router';

interface CampusMapProps {
  selectedPlan: JourneyPlan | null;
  originId: string;
  destinationId: string;
  routeFilter: RouteId | 'all';
  onPickStop: (role: 'origin' | 'destination', stopId: string) => void;
}

const UPD_CENTER: [number, number] = [14.6542, 121.0684];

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
  const border = colorHex ?? '#5e554a';
  return L.divIcon({
    className: '',
    iconSize: [12, 12],
    iconAnchor: [6, 6],
    html: `<div class="stop-dot-marker" style="width:12px;height:12px;border-color:${border};"></div>`,
  });
}

export function CampusMap({
  selectedPlan,
  originId,
  destinationId,
  routeFilter,
  onPickStop,
}: CampusMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const onPickStopRef = useRef(onPickStop);
  onPickStopRef.current = onPickStop;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const map = L.map(el, {
      center: UPD_CENTER,
      zoom: 15,
      zoomControl: false,
    });

    L.control.zoom({ position: 'topright' }).addTo(map);

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const layerGroup = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = layerGroup;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerGroupRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    const isMobile = window.innerWidth < 768;
    const fitOptions: L.FitBoundsOptions = isMobile
      ? { paddingTopLeft: [28, 86], paddingBottomRight: [28, 220], maxZoom: 16 }
      : { padding: [48, 48], maxZoom: 16 };

    if (selectedPlan) {
      const boundsPoints: [number, number][] = [];

      for (const leg of selectedPlan.legs) {
        if (leg.type === 'walk') {
          const pts: [number, number][] = [
            [leg.from.lat, leg.from.lng],
            [leg.to.lat, leg.to.lng],
          ];
          boundsPoints.push(...pts);
          L.polyline(pts, {
            color: '#7b7266',
            weight: 4,
            dashArray: '6 8',
            opacity: 0.9,
          }).addTo(layer);
        } else {
          const pts: [number, number][] = leg.stops.map((s) => [s.lat, s.lng]);
          boundsPoints.push(...pts);
          L.polyline(pts, {
            color: leg.route.colorHex,
            weight: 6,
            opacity: 0.95,
            lineJoin: 'round',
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

      // Mark transfer points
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
      return;
    }

    // Overview mode: draw active routes & clickable stops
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
        color: route.colorHex,
        weight: routeFilter === 'all' ? 3.5 : 5,
        opacity: routeFilter === 'all' ? 0.72 : 0.92,
        lineJoin: 'round',
      }).addTo(layer);
    }

    for (const stop of STOPS) {
      if (routeFilter !== 'all' && !visibleStopIds.has(stop.id)) continue;

      const isOrigin = stop.id === originId;
      const isDest = stop.id === destinationId;
      const icon = isOrigin
        ? createPinIcon('A', 'origin')
        : isDest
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

    if (routeFilter === 'all') {
      map.setView(UPD_CENTER, isMobile ? 14.5 : 15);
    } else if (overviewPoints.length >= 2) {
      map.fitBounds(L.latLngBounds(overviewPoints), fitOptions);
    }
  }, [selectedPlan, originId, destinationId, routeFilter]);

  return <div ref={containerRef} className="map-stage" aria-label="UP Diliman campus jeep map" />;
}
