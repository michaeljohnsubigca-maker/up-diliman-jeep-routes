import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Locate, Pause, Play } from 'lucide-react';
import { JEEP_ROUTES, STOP_BY_ID, STOPS, type RouteId } from '../data/routes';
import { bearingToCardinal, sampleRouteArrows } from '../lib/compass';
import type { LatLngPoint } from '../lib/externalMaps';
import { getRoutePolylineCoords, type JourneyPlan } from '../lib/router';
import { ICON_SIZE, ICON_STROKE } from '../styles/constants';

interface CampusMapProps {
  selectedPlan: JourneyPlan | null;
  originId: string;
  destinationId: string;
  routeFilter: RouteId | 'all';
  userLocation: LatLngPoint | null;
  onPickStop: (role: 'origin' | 'destination', stopId: string) => void;
}

interface DeviceOrientationWithWebkit extends DeviceOrientationEvent {
  webkitCompassHeading?: number;
}

interface DeviceOrientationConstructorWithPermission {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

const UPD_CENTER: [number, number] = [14.6545, 121.0684];

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function getCssToken(name: string, fallback: string): string {
  const val = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return val || fallback;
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
  const style = colorHex ? `style="width:10px;height:10px;border-color:${colorHex};"` : 'style="width:10px;height:10px;"';
  return L.divIcon({
    className: '',
    iconSize: [10, 10],
    iconAnchor: [5, 5],
    html: `<div class="stop-dot-marker" ${style}></div>`,
  });
}

function createRouteArrowIcon(bearing: number, colorHex: string): L.DivIcon {
  return L.divIcon({
    className: 'route-arrow-marker',
    iconSize: [20, 20],
    iconAnchor: [10, 10],
    html: `<div class="route-arrow-badge" style="transform:rotate(${Math.round(bearing)}deg);"><svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M6 1.5L10 9.5L6 7.5L2 9.5L6 1.5Z" fill="${colorHex}"/></svg></div>`,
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
  const [compassActive, setCompassActive] = useState(false);
  const [headingDegrees, setHeadingDegrees] = useState<number>(0);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const map = L.map(el, {
      center: UPD_CENTER,
      zoom: 15,
      zoomControl: false,
    });

    L.control.zoom({ position: 'topright' }).addTo(map);

    const tileLayer = L.tileLayer(
      'https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png',
      {
        subdomains: 'abc',
        attribution: '&copy; OpenStreetMap contributors, Humanitarian style',
        maxZoom: 19,
      },
    ).addTo(map);

    let tileErrors = 0;
    let switchedFallback = false;
    tileLayer.on('tileerror', () => {
      tileErrors += 1;
      if (tileErrors >= 3 && !switchedFallback) {
        switchedFallback = true;
        tileLayer.setUrl('https://tile.openstreetmap.org/{z}/{x}/{y}.png');
      }
    });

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

  // Device compass listener when activated on mobile/sensor-capable devices
  useEffect(() => {
    if (!compassActive) {
      setHeadingDegrees(0);
      return;
    }

    const handleOrientation = (event: DeviceOrientationEvent) => {
      const ev = event as DeviceOrientationWithWebkit;
      if (typeof ev.webkitCompassHeading === 'number') {
        setHeadingDegrees(ev.webkitCompassHeading);
      } else if (typeof event.alpha === 'number') {
        setHeadingDegrees((360 - event.alpha) % 360);
      }
    };

    window.addEventListener('deviceorientationabsolute', handleOrientation as EventListener);
    window.addEventListener('deviceorientation', handleOrientation);

    return () => {
      window.removeEventListener('deviceorientationabsolute', handleOrientation as EventListener);
      window.removeEventListener('deviceorientation', handleOrientation);
    };
  }, [compassActive]);

  const handleToggleCompass = async () => {
    if (compassActive) {
      setCompassActive(false);
      setHeadingDegrees(0);
      mapRef.current?.setView(UPD_CENTER, window.innerWidth < 768 ? 14.5 : 15, { animate: true });
      return;
    }

    const ctor = window.DeviceOrientationEvent as unknown as
      | DeviceOrientationConstructorWithPermission
      | undefined;

    if (ctor && typeof ctor.requestPermission === 'function') {
      try {
        const permission = await ctor.requestPermission();
        if (permission !== 'granted') return;
      } catch {
        return;
      }
    }

    setCompassActive(true);
  };

  // User shared GPS marker
  useEffect(() => {
    const map = mapRef.current;
    const layer = userLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    if (!userLocation) return;

    const gpsColor = getCssToken('--gps-blue', '#1a73e8');
    if (userLocation.accuracy && userLocation.accuracy < 1500) {
      L.circle([userLocation.lat, userLocation.lng], {
        radius: userLocation.accuracy,
        color: gpsColor,
        weight: 1,
        fillColor: gpsColor,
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

  // Active route or overview layers with road-snapped paths and directional compass arrows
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

    const casingColor = getCssToken('--casing-color', '#ffffff');
    const walkColor = getCssToken('--text-secondary', '#4b5563');
    const flowColor = getCssToken('--pin-text', '#ffffff');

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
            color: walkColor,
            weight: 4,
            dashArray: '4 8',
            opacity: 0.85,
          }).addTo(layer);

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
              // Keep straight-line fallback when offline or aborted
            });
        } else {
          const pts = leg.path;
          boundsPoints.push(...pts);

          L.polyline(pts, {
            color: casingColor,
            weight: 9,
            opacity: 0.92,
            lineJoin: 'round',
            lineCap: 'round',
          }).addTo(layer);

          L.polyline(pts, {
            color: leg.route.colorHex,
            weight: 5.5,
            opacity: 0.96,
            lineJoin: 'round',
            lineCap: 'round',
          }).addTo(layer);

          L.polyline(pts, {
            color: flowColor,
            weight: 2.5,
            opacity: 0.9,
            dashArray: '6 16',
            className: 'jeep-flow-line',
            interactive: false,
          }).addTo(layer);

          const arrows = sampleRouteArrows(pts, 280);
          for (const arrow of arrows) {
            L.marker([arrow.lat, arrow.lng], {
              icon: createRouteArrowIcon(arrow.bearing, leg.route.colorHex),
              interactive: false,
              zIndexOffset: 120,
            }).addTo(layer);
          }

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
          color: flowColor,
          weight: 2.5,
          opacity: 0.9,
          dashArray: '6 16',
          className: 'jeep-flow-line',
          interactive: false,
        }).addTo(layer);

        const arrows = sampleRouteArrows(coords, 360);
        for (const arrow of arrows) {
          L.marker([arrow.lat, arrow.lng], {
            icon: createRouteArrowIcon(arrow.bearing, route.colorHex),
            interactive: false,
            zIndexOffset: 100,
          }).addTo(layer);
        }
      }
    }

    for (const stop of STOPS) {
      const isSelectedPin = stop.id === originId || stop.id === destinationId;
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

  const compassCardinal = compassActive ? bearingToCardinal(headingDegrees) : 'N';

  return (
    <div className={`map-stage-wrap${isPaused ? ' is-animation-paused' : ''}`}>
      <div ref={containerRef} className="map-stage" aria-label="UP Diliman campus jeep map" />

      <div className="map-compass-dock">
        <button
          type="button"
          className="compass-btn"
          aria-pressed={compassActive}
          aria-label={
            compassActive
              ? `Compass active, heading ${compassCardinal}. Tap to reset North`
              : 'North compass. Tap to track device heading'
          }
          title={compassActive ? `Heading ${compassCardinal} (tap to reset)` : 'North up (tap for compass)'}
          onClick={handleToggleCompass}
        >
          <svg
            width={ICON_SIZE.sm}
            height={ICON_SIZE.sm}
            viewBox="0 0 16 16"
            className="compass-needle"
            style={{ transform: `rotate(${Math.round(-headingDegrees)}deg)` }}
            aria-hidden="true"
          >
            <path d="M8 1.5L10.5 8H5.5L8 1.5Z" fill="var(--compass-north)" />
            <path d="M8 14.5L5.5 8H10.5L8 14.5Z" fill="var(--compass-south)" />
          </svg>
          <span className="compass-label tabular">{compassCardinal}</span>
        </button>
      </div>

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
              <Locate size={ICON_SIZE.sm} strokeWidth={ICON_STROKE} aria-hidden="true" />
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
                  <Play size={ICON_SIZE.sm} strokeWidth={ICON_STROKE} aria-hidden="true" />
                  <span>Play flow</span>
                </>
              ) : (
                <>
                  <Pause size={ICON_SIZE.sm} strokeWidth={ICON_STROKE} aria-hidden="true" />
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
