import type { Stop } from '../data/routes';
import type { JourneyPlan } from './router';

export interface LatLngPoint {
  lat: number;
  lng: number;
  accuracy?: number;
}

export interface ExternalMapLinks {
  googleMaps: string;
  appleMaps: string;
  waze: string;
}

export function buildExternalMapLinks(
  origin: Stop,
  destination: Stop,
  plan: JourneyPlan,
  userLocation?: LatLngPoint | null,
  originIsUserLocation?: boolean,
): ExternalMapLinks {
  const startLat = originIsUserLocation && userLocation ? userLocation.lat : origin.lat;
  const startLng = originIsUserLocation && userLocation ? userLocation.lng : origin.lng;
  const saddr = `${startLat.toFixed(6)},${startLng.toFixed(6)}`;
  const daddr = `${destination.lat.toFixed(6)},${destination.lng.toFixed(6)}`;
  const isWalkOnly = plan.legs.every((leg) => leg.type === 'walk');

  return {
    googleMaps: `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(saddr)}&destination=${encodeURIComponent(daddr)}&travelmode=${isWalkOnly ? 'walking' : 'transit'}`,
    appleMaps: `https://maps.apple.com/?saddr=${encodeURIComponent(saddr)}&daddr=${encodeURIComponent(daddr)}&dirflg=${isWalkOnly ? 'w' : 'r'}`,
    waze: `https://waze.com/ul?ll=${encodeURIComponent(daddr)}&navigate=yes`,
  };
}
