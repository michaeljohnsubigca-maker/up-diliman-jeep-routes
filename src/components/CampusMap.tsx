import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import '../lib/setupLeafletGlobal';
import 'leaflet-rotate';
import { Locate, RotateCcw, RotateCw } from 'lucide-react';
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

interface RotatableMap extends L.Map {
  setBearing?: (theta: number) => void;
  getBearing?: () => number;
}

interface RotatableMapOptions extends L.MapOptions {
  rotate?: boolean;
  touchRotate?: boolean;
  shiftKeyRotate?: boolean;
  bearing?: number;
}

interface RotatableMarkerOptions extends L.MarkerOptions {
  rotation?: number;
  rotateWithView?: boolean;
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

function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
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

function createFacingConeIcon(): L.DivIcon {
  return L.divIcon({
    className: 'point-a-cone',
    iconSize: [68, 68],
    iconAnchor: [34, 34],
    html: `<svg width="68" height="68" viewBox="0 0 68 68" fill="none" aria-hidden="true">
      <defs>
        <radialGradient id="coneGrad" cx="50%" cy="50%" r="50%">
          <stop offset="15%" stop-color="var(--accent)" stop-opacity="0.48"/>
          <stop offset="100%" stop-color="var(--accent)" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <path d="M34 34L14 6A32 32 0 0 1 54 6L34 34Z" fill="url(#coneGrad)"/>
      <path d="M34 10L39 20H29L34 10Z" fill="var(--accent)"/>
    </svg>`,
  });
}

function createDotIcon(colorHex?: string): L.DivIcon {
  const style = colorHex
    ? `style="width:10px;height:10px;border-color:${colorHex};"`
    : 'style="width:10px;height:10px;"';
  return L.divIcon({
    className: '',
    iconSize: [10, 10],
    iconAnchor: [5, 5],
    html: `<div class="stop-dot-marker" ${style}></div>`,
  });
}

function createRouteArrowIcon(colorHex: string): L.DivIcon {
  return L.divIcon({
    className: 'route-arrow-marker',
    iconSize: [20, 20],
    iconAnchor: [10, 10],
    html: `<div class="route-arrow-badge"><svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M6 1.5L10 9.5L6 7.5L2 9.5L6 1.5Z" fill="${colorHex}"/></svg></div>`,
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
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<RotatableMap | null>(null);
  const canvasRendererRef = useRef<L.Canvas | null>(null);
  const svgRendererRef = useRef<L.SVG | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const userLayerRef = useRef<L.LayerGroup | null>(null);
  const coneMarkerRef = useRef<L.Marker | null>(null);
  const onPickStopRef = useRef(onPickStop);
  onPickStopRef.current = onPickStop;

  const [compassActive, setCompassActive] = useState(false);
  const [userHeading, setUserHeading] = useState<number | null>(null);
  const [mapBearing, setMapBearing] = useState<number>(0);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const mapOptions: RotatableMapOptions = {
      center: UPD_CENTER,
      zoom: 15,
      zoomControl: false,
      zoomSnap: 0.25,
      zoomDelta: 0.5,
      wheelPxPerZoomLevel: 100,
      wheelDebounceTime: 15,
      bounceAtZoomLimits: false,
      inertiaDeceleration: 2400,
      inertiaMaxSpeed: 1800,
      preferCanvas: true,
      rotate: true,
      touchRotate: true,
      shiftKeyRotate: true,
      bearing: 0,
    };

    const map = L.map(el, mapOptions) as RotatableMap;
    canvasRendererRef.current = L.canvas({ padding: 0.5 }).addTo(map);
    svgRendererRef.current = L.svg({ padding: 0.5 }).addTo(map);

    L.control.zoom({ position: 'topright' }).addTo(map);

    const thunderforestKey = (
      import.meta as ImportMeta & { env?: Record<string, string | undefined> }
    ).env?.VITE_THUNDERFOREST_API_KEY;
    const tileUrl = thunderforestKey
      ? `https://tile.thunderforest.com/transport/{z}/{x}/{y}.png?apikey=${encodeURIComponent(thunderforestKey)}`
      : 'https://tileserver.memomaps.de/tilegen/{z}/{x}/{y}.png';

    const tileLayer = L.tileLayer(tileUrl, {
      attribution: thunderforestKey
        ? '&copy; OpenStreetMap contributors, Thunderforest Transport'
        : '&copy; OpenStreetMap contributors, Map &copy; memomaps.de (ÖPNVKarte)',
      maxNativeZoom: thunderforestKey ? 19 : 18,
      maxZoom: 19,
      updateWhenZooming: false,
      updateWhenIdle: false,
      keepBuffer: 4,
    }).addTo(map);

    let tileErrors = 0;
    let switchedFallback = false;
    tileLayer.on('tileerror', () => {
      tileErrors += 1;
      if (tileErrors >= 3 && !switchedFallback) {
        switchedFallback = true;
        tileLayer.setUrl('https://tile.openstreetmap.org/{z}/{x}/{y}.png');
      }
    });

    const handleRotate = () => {
      const deg = map.getBearing ? map.getBearing() : 0;
      setMapBearing(((deg % 360) + 360) % 360);
    };
    const handleInteractStart = () => {
      wrapRef.current?.classList.add('is-interacting');
    };
    const handleInteractEnd = () => {
      wrapRef.current?.classList.remove('is-interacting');
    };

    map.on('rotate', handleRotate);
    map.on('zoomstart movestart rotatestart', handleInteractStart);
    map.on('zoomend moveend rotateend', handleInteractEnd);

    routeLayerRef.current = L.layerGroup().addTo(map);
    userLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.off('rotate', handleRotate);
      map.off('zoomstart movestart rotatestart', handleInteractStart);
      map.off('zoomend moveend rotateend', handleInteractEnd);
      routeLayerRef.current?.clearLayers();
      userLayerRef.current?.clearLayers();
      const canvas = canvasRendererRef.current as
        | (L.Canvas & { _redrawRequest?: number | null })
        | null;
      if (canvas?._redrawRequest) {
        L.Util.cancelAnimFrame(canvas._redrawRequest);
        canvas._redrawRequest = null;
      }
      map.remove();
      mapRef.current = null;
      canvasRendererRef.current = null;
      svgRendererRef.current = null;
      routeLayerRef.current = null;
      userLayerRef.current = null;
      coneMarkerRef.current = null;
    };
  }, []);

  // Device orientation listener when live compass facing is active
  useEffect(() => {
    if (!compassActive) {
      setUserHeading(null);
      return;
    }

    const handleOrientation = (event: DeviceOrientationEvent) => {
      const ev = event as DeviceOrientationWithWebkit;
      if (typeof ev.webkitCompassHeading === 'number') {
        setUserHeading(ev.webkitCompassHeading);
      } else if (typeof event.alpha === 'number') {
        setUserHeading((360 - event.alpha) % 360);
      }
    };

    window.addEventListener('deviceorientationabsolute', handleOrientation as EventListener);
    window.addEventListener('deviceorientation', handleOrientation);

    return () => {
      window.removeEventListener('deviceorientationabsolute', handleOrientation as EventListener);
      window.removeEventListener('deviceorientation', handleOrientation);
    };
  }, [compassActive]);

  const handleCompassTap = async () => {
    const map = mapRef.current;
    // If map is rotated away from North, tapping resets North-up first
    if (map?.setBearing && Math.abs(mapBearing) > 1 && Math.abs(mapBearing - 360) > 1) {
      map.setBearing(0);
      setMapBearing(0);
      return;
    }

    if (compassActive) {
      setCompassActive(false);
      setUserHeading(null);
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

  const rotateBy = (deltaDeg: number) => {
    const map = mapRef.current;
    if (!map?.setBearing) return;
    const next = (((mapBearing + deltaDeg) % 360) + 360) % 360;
    map.setBearing(next);
    setMapBearing(next);
  };

  // User shared GPS marker + live facing beam when no Point A stop is selected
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

    const facing = userHeading ?? selectedPlan?.initialBearing ?? null;
    if (facing !== null) {
      const coneOpts: RotatableMarkerOptions = {
        icon: createFacingConeIcon(),
        rotation: degToRad(facing),
        rotateWithView: true,
        interactive: false,
        zIndexOffset: 280,
      };
      L.marker([userLocation.lat, userLocation.lng], coneOpts).addTo(layer);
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
  }, [userLocation, userHeading, selectedPlan]);

  // Update Point A compass cone rotation cleanly when live heading changes
  useEffect(() => {
    const cone = coneMarkerRef.current as (L.Marker & { setRotation?: (r: number) => void }) | null;
    if (!cone || !cone.setRotation) return;
    const targetDeg = userHeading ?? selectedPlan?.initialBearing ?? 0;
    cone.setRotation(degToRad(targetDeg));
  }, [userHeading, selectedPlan]);

  // Active route or overview layers with road-snapped paths and directional compass arrows
  useEffect(() => {
    const map = mapRef.current;
    const layer = routeLayerRef.current;
    const canvasRenderer = canvasRendererRef.current ?? undefined;
    const svgRenderer = svgRendererRef.current ?? undefined;
    if (!map || !layer) return;

    layer.clearLayers();
    coneMarkerRef.current = null;

    const isMobile = window.innerWidth < 768;
    const fitOptions: L.FitBoundsOptions = isMobile
      ? { paddingTopLeft: [28, 86], paddingBottomRight: [28, 232], maxZoom: 16 }
      : { paddingTopLeft: [420, 48], paddingBottomRight: [48, 48], maxZoom: 16 };

    const casingColor = getCssToken('--casing-color', '#ffffff');
    const walkColor = getCssToken('--text-secondary', '#4b5563');
    const flowColor = getCssToken('--pin-text', '#ffffff');

    if (selectedPlan) {
      const boundsPoints: [number, number][] = [];

      for (const leg of selectedPlan.legs) {
        if (leg.type === 'walk') {
          const walkPts = leg.path;
          boundsPoints.push(...walkPts);

          L.polyline(walkPts, {
            renderer: canvasRenderer,
            color: casingColor,
            weight: 7,
            opacity: 0.85,
            lineJoin: 'round',
            lineCap: 'round',
            interactive: false,
          }).addTo(layer);

          L.polyline(walkPts, {
            renderer: canvasRenderer,
            color: walkColor,
            weight: 4,
            dashArray: '4 8',
            opacity: 0.92,
            lineJoin: 'round',
            lineCap: 'round',
            interactive: false,
          }).addTo(layer);
        } else {
          const pts = leg.path;
          boundsPoints.push(...pts);

          L.polyline(pts, {
            renderer: canvasRenderer,
            color: casingColor,
            weight: 9,
            opacity: 0.92,
            lineJoin: 'round',
            lineCap: 'round',
            interactive: false,
          }).addTo(layer);

          L.polyline(pts, {
            renderer: canvasRenderer,
            color: leg.route.colorHex,
            weight: 5.5,
            opacity: 0.96,
            lineJoin: 'round',
            lineCap: 'round',
            interactive: false,
          }).addTo(layer);

          L.polyline(pts, {
            renderer: svgRenderer,
            color: flowColor,
            weight: 2.5,
            opacity: 0.9,
            dashArray: '6 16',
            className: 'jeep-flow-line',
            interactive: false,
          }).addTo(layer);

          const arrows = sampleRouteArrows(pts, 320);
          for (const arrow of arrows) {
            const arrowOpts: RotatableMarkerOptions = {
              icon: createRouteArrowIcon(leg.route.colorHex),
              rotation: degToRad(arrow.bearing),
              rotateWithView: true,
              interactive: false,
              zIndexOffset: 120,
            };
            L.marker([arrow.lat, arrow.lng], arrowOpts).addTo(layer);
          }

          for (let i = 1; i < leg.stops.length - 1; i++) {
            const stop = leg.stops[i];
            L.circleMarker([stop.lat, stop.lng], {
              renderer: canvasRenderer,
              radius: 4.5,
              color: leg.route.colorHex,
              weight: 2,
              fillColor: casingColor,
              fillOpacity: 1,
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
            .bindTooltip(`Transfer to ${leg.route.name} at ${leg.from.shortName}`, {
              direction: 'top',
            })
            .addTo(layer);
        }
      });

      if (originStop) {
        const coneBearing = userHeading ?? selectedPlan.initialBearing;
        const coneOpts: RotatableMarkerOptions = {
          icon: createFacingConeIcon(),
          rotation: degToRad(coneBearing),
          rotateWithView: true,
          interactive: false,
          zIndexOffset: 185,
        };
        coneMarkerRef.current = L.marker([originStop.lat, originStop.lng], coneOpts).addTo(layer);

        L.marker([originStop.lat, originStop.lng], {
          icon: createPinIcon('A', 'origin'),
          zIndexOffset: 200,
        })
          .bindTooltip(
            `Start: ${originStop.shortName} (facing ${bearingToCardinal(coneBearing)})`,
            { direction: 'top' },
          )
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

    // Overview mode: draw road-snapped loops on Canvas for smooth 60fps zoom & pinch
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
        renderer: canvasRenderer,
        color: casingColor,
        weight: routeFilter === 'all' ? 5.5 : 8,
        opacity: 0.85,
        lineJoin: 'round',
        interactive: false,
      }).addTo(layer);

      L.polyline(coords, {
        renderer: canvasRenderer,
        color: route.colorHex,
        weight: routeFilter === 'all' ? 3 : 5,
        opacity: routeFilter === 'all' ? 0.82 : 0.95,
        lineJoin: 'round',
        interactive: false,
      }).addTo(layer);

      if (routeFilter !== 'all') {
        L.polyline(coords, {
          renderer: svgRenderer,
          color: flowColor,
          weight: 2.5,
          opacity: 0.9,
          dashArray: '6 16',
          className: 'jeep-flow-line',
          interactive: false,
        }).addTo(layer);

        const arrows = sampleRouteArrows(coords, 380);
        for (const arrow of arrows) {
          const arrowOpts: RotatableMarkerOptions = {
            icon: createRouteArrowIcon(route.colorHex),
            rotation: degToRad(arrow.bearing),
            rotateWithView: true,
            interactive: false,
            zIndexOffset: 100,
          };
          L.marker([arrow.lat, arrow.lng], arrowOpts).addTo(layer);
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

      if (stop.id === originId) {
        const coneBearing = userHeading ?? 0;
        const coneOpts: RotatableMarkerOptions = {
          icon: createFacingConeIcon(),
          rotation: degToRad(coneBearing),
          rotateWithView: true,
          interactive: false,
          zIndexOffset: 185,
        };
        coneMarkerRef.current = L.marker([stop.lat, stop.lng], coneOpts).addTo(layer);
      }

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
  }, [selectedPlan, originId, destinationId, routeFilter, userLocation]);

  const isRotated = Math.abs(mapBearing) > 1 && Math.abs(mapBearing - 360) > 1;
  const compassLabel = compassActive && userHeading !== null
    ? bearingToCardinal(userHeading)
    : 'N';
  const needleRotationDeg = compassActive && userHeading !== null
    ? mapBearing - userHeading
    : mapBearing;

  return (
    <div ref={wrapRef} className="map-stage-wrap">
      <div ref={containerRef} className="map-stage" aria-label="UP Diliman campus jeep map" />

      <div className="map-compass-dock">
        <button
          type="button"
          className="compass-btn"
          aria-pressed={compassActive || isRotated}
          aria-label={
            isRotated
              ? `Map rotated ${Math.round(mapBearing)} degrees. Tap to reset North up`
              : compassActive
                ? 'Live compass active. Tap to disable'
                : 'North compass. Tap to track your facing direction'
          }
          title={isRotated ? 'Reset North up' : 'Compass / Track facing direction'}
          onClick={handleCompassTap}
        >
          <svg
            width={ICON_SIZE.sm}
            height={ICON_SIZE.sm}
            viewBox="0 0 16 16"
            className="compass-needle"
            style={{ transform: `rotate(${Math.round(needleRotationDeg)}deg)` }}
            aria-hidden="true"
          >
            <path d="M8 1.5L10.5 8H5.5L8 1.5Z" fill="var(--compass-north)" />
            <path d="M8 14.5L5.5 8H10.5L8 14.5Z" fill="var(--compass-south)" />
          </svg>
          <span className="compass-label tabular">{compassLabel}</span>
        </button>

        <div className="rotate-controls" role="group" aria-label="Rotate map">
          <button
            type="button"
            className="rotate-btn"
            aria-label="Rotate map left 45 degrees"
            title="Rotate map left"
            onClick={() => rotateBy(-45)}
          >
            <RotateCcw size={ICON_SIZE.sm} strokeWidth={ICON_STROKE} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="rotate-btn"
            aria-label="Rotate map right 45 degrees"
            title="Rotate map right"
            onClick={() => rotateBy(45)}
          >
            <RotateCw size={ICON_SIZE.sm} strokeWidth={ICON_STROKE} aria-hidden="true" />
          </button>
        </div>
      </div>

      {userLocation && (
        <div className="map-action-bar">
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
        </div>
      )}
    </div>
  );
}
