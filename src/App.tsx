import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpDown, LocateFixed, MapPin, Search } from 'lucide-react';
import { CampusMap } from './components/CampusMap';
import { CoffeeSupport } from './components/CoffeeSupport';
import { RouteResults } from './components/RouteResults';
import { RoutesDialog } from './components/RoutesDialog';
import { StopCombobox } from './components/StopCombobox';
import { JEEP_ROUTES, STOP_BY_ID, type RouteId } from './data/routes';
import type { LatLngPoint } from './lib/externalMaps';
import { findNearestStop, findRoutes } from './lib/router';
import { ICON_SIZE, ICON_STROKE } from './styles/constants';

const ROUTE_PILL_LABELS: Record<RouteId, string> = {
  ikot: 'IKOT',
  philcoa: 'PhilCOA',
  'sm-north': 'SM North',
  katipunan: 'Katipunan',
};

export function App() {
  const [originId, setOriginId] = useState<string>('');
  const [destinationId, setDestinationId] = useState<string>('');
  const [selectedPlanId, setSelectedPlanId] = useState<string>('');
  const [isDiscounted, setIsDiscounted] = useState<boolean>(true);
  const [routeFilter, setRouteFilter] = useState<RouteId | 'none'>('none');
  const [guideOpen, setGuideOpen] = useState<boolean>(false);
  const [cardCollapsed, setCardCollapsed] = useState<boolean>(false);
  const [sheetExpanded, setSheetExpanded] = useState<boolean>(false);

  const [userLocation, setUserLocation] = useState<LatLngPoint | null>(null);
  const [originIsUserLocation, setOriginIsUserLocation] = useState<boolean>(false);
  const [locationMessage, setLocationMessage] = useState<string>('');
  const [locating, setLocating] = useState<boolean>(false);

  const cardSwipeStartYRef = useRef<number | null>(null);

  // Track exact visualViewport height so in-place dropdown never hides behind the mobile keyboard
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;

    const syncViewport = () => {
      const rootStyle = document.documentElement.style;
      rootStyle.setProperty('--vvh', `${Math.round(vv.height)}px`);
      rootStyle.setProperty('--vvt', `${Math.round(vv.offsetTop)}px`);
    };

    syncViewport();
    vv.addEventListener('resize', syncViewport);
    vv.addEventListener('scroll', syncViewport);

    return () => {
      vv.removeEventListener('resize', syncViewport);
      vv.removeEventListener('scroll', syncViewport);
    };
  }, []);

  const plans = useMemo(() => {
    if (!originId || !destinationId || originId === destinationId) {
      return [];
    }
    return findRoutes(originId, destinationId);
  }, [originId, destinationId]);

  const activePlan = useMemo(() => {
    if (plans.length === 0) return null;
    return plans.find((p) => p.id === selectedPlanId) ?? plans[0];
  }, [plans, selectedPlanId]);

  const handleSwap = () => {
    setOriginId(destinationId);
    setDestinationId(originId);
    setOriginIsUserLocation(false);
    setSelectedPlanId('');
  };

  const handlePickFromMap = (role: 'origin' | 'destination', stopId: string) => {
    if (role === 'origin') {
      setOriginId(stopId);
      setOriginIsUserLocation(false);
    } else {
      setDestinationId(stopId);
    }
    setSelectedPlanId('');
    setCardCollapsed(false);
  };

  const handleShareLocation = () => {
    if (!navigator.geolocation) {
      setLocationMessage('Location sharing is unavailable in this browser.');
      return;
    }
    setLocating(true);
    setLocationMessage('Detecting your current location...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords: LatLngPoint = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        };
        setUserLocation(coords);
        const { stop, distanceMeters } = findNearestStop(coords.lat, coords.lng);
        setOriginId(stop.id);
        setOriginIsUserLocation(true);
        setSelectedPlanId('');
        setLocating(false);
        setLocationMessage(
          distanceMeters > 1500
            ? `GPS detected (${Math.round(distanceMeters / 1000)} km away). Nearest stop: ${stop.shortName}.`
            : `Nearest stop set: ${stop.shortName} (${distanceMeters} m away).`,
        );
      },
      (err) => {
        setLocating(false);
        setLocationMessage(
          err.code === err.PERMISSION_DENIED
            ? 'Location access denied. Allow permission to auto-detect your stop.'
            : 'Could not detect GPS location. Select your starting stop manually.',
        );
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const originStop = originId ? STOP_BY_ID[originId] : undefined;
  const destinationStop = destinationId ? STOP_BY_ID[destinationId] : undefined;
  const sameStopSelected = Boolean(originId && destinationId && originId === destinationId);

  const collapsedSummary =
    originStop && destinationStop
      ? `${originStop.shortName} → ${destinationStop.shortName}`
      : originStop
        ? `From ${originStop.shortName}`
        : destinationStop
          ? `To ${destinationStop.shortName}`
          : 'Search UP Diliman stops…';

  return (
    <main className="app-shell">
      <h1 className="sr-only">UP Diliman Jeep Routes</h1>

      <div className="planner-column">
        <section
          className={`search-card${cardCollapsed ? ' is-collapsed' : ''}`}
          aria-label="Route planner"
        >
          {cardCollapsed ? (
            <button
              type="button"
              className="collapsed-bar-btn"
              onClick={() => setCardCollapsed(false)}
              aria-label="Expand route planner"
            >
              <Search
                size={ICON_SIZE.sm}
                strokeWidth={ICON_STROKE}
                className="collapsed-bar-icon"
                aria-hidden="true"
              />
              <span className="collapsed-bar-text">{collapsedSummary}</span>
              {activePlan && (
                <span className="collapsed-bar-meta tabular">
                  {activePlan.totalMinutes} min{' '}
                  {isDiscounted
                    ? activePlan.totalStudentFare === 0
                      ? 'Free'
                      : `₱${activePlan.totalStudentFare}`
                    : activePlan.totalRegularFare === 0
                      ? 'Free'
                      : `₱${activePlan.totalRegularFare}`}
                </span>
              )}
            </button>
          ) : (
            <>
              <search>
                <form
                  className="trip-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                  }}
                >
                  <div className="route-inputs-grid">
                    <div className="route-rail">
                      <button
                        type="button"
                        className={`rail-locate-btn${locating ? ' is-locating' : ''}`}
                        aria-label="Use my current location"
                        title="Use my current location"
                        onClick={handleShareLocation}
                        disabled={locating}
                      >
                        <LocateFixed size={20} strokeWidth={2} aria-hidden="true" />
                      </button>
                      <span className="rail-dots" aria-hidden="true" />
                      <span className="rail-pin" aria-hidden="true">
                        <MapPin size={20} strokeWidth={2} />
                      </span>
                    </div>

                    <div className="route-inputs">
                      <StopCombobox
                        label="Starting point"
                        placeholder="Your current location"
                        valueId={originId}
                        onChange={(id) => {
                          setOriginId(id);
                          setOriginIsUserLocation(false);
                          setSelectedPlanId('');
                          setLocationMessage('');
                        }}
                      />

                      <StopCombobox
                        label="Destination"
                        placeholder="Your destination"
                        valueId={destinationId}
                        onChange={(id) => {
                          setDestinationId(id);
                          setSelectedPlanId('');
                        }}
                      />
                    </div>

                    <button
                      type="button"
                      className="swap-btn"
                      aria-label="Swap start and destination"
                      title="Swap start and destination"
                      onClick={handleSwap}
                      disabled={!originId && !destinationId}
                    >
                      <ArrowUpDown size={20} strokeWidth={1.9} aria-hidden="true" />
                    </button>
                  </div>
                </form>
              </search>

              {locationMessage && (
                <p className="status-note" role="status">
                  {locationMessage}
                </p>
              )}

              {sameStopSelected && (
                <p className="status-note is-error" role="status">
                  Start and destination are the same spot. Pick a different destination.
                </p>
              )}

              <hr className="card-divider" />

              <div className="route-pills-row" role="group" aria-label="Preview jeepney route">
                {JEEP_ROUTES.map((route) => {
                  const isActive = routeFilter === route.id;
                  const isDimmed = routeFilter !== 'none' && !isActive;
                  return (
                    <button
                      key={route.id}
                      type="button"
                      className={`route-pill is-${route.id}${isDimmed ? ' is-dimmed' : ''}`}
                      aria-pressed={isActive}
                      onClick={() =>
                        setRouteFilter((prev) => (prev === route.id ? 'none' : route.id))
                      }
                    >
                      {ROUTE_PILL_LABELS[route.id]}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          <button
            type="button"
            className="card-handle-btn"
            aria-expanded={!cardCollapsed}
            aria-label={cardCollapsed ? 'Expand search panel' : 'Collapse search panel'}
            onClick={() => setCardCollapsed((prev) => !prev)}
            onTouchStart={(e) => {
              cardSwipeStartYRef.current = e.touches[0]?.clientY ?? null;
            }}
            onTouchEnd={(e) => {
              if (cardSwipeStartYRef.current === null) return;
              const endY = e.changedTouches[0]?.clientY ?? cardSwipeStartYRef.current;
              const deltaY = endY - cardSwipeStartYRef.current;
              cardSwipeStartYRef.current = null;
              if (deltaY < -20) setCardCollapsed(true);
              else if (deltaY > 20) setCardCollapsed(false);
            }}
          >
            <span className="card-handle-pill" aria-hidden="true" />
          </button>
        </section>

        {activePlan && originStop && destinationStop && (
          <RouteResults
            plans={plans}
            selectedPlanId={activePlan.id}
            onSelectPlan={setSelectedPlanId}
            isDiscounted={isDiscounted}
            onToggleDiscounted={setIsDiscounted}
            originStop={originStop}
            destinationStop={destinationStop}
            userLocation={userLocation}
            originIsUserLocation={originIsUserLocation}
            sheetExpanded={sheetExpanded}
            onSheetExpandedChange={setSheetExpanded}
          />
        )}
      </div>

      <CampusMap
        selectedPlan={activePlan}
        originId={originId}
        destinationId={destinationId}
        routeFilter={routeFilter}
        userLocation={userLocation}
        onPickStop={handlePickFromMap}
        onOpenGuide={() => setGuideOpen(true)}
      />

      <CoffeeSupport hasBottomSheet={Boolean(activePlan)} />

      <RoutesDialog open={guideOpen} onClose={() => setGuideOpen(false)} />
    </main>
  );
}

export default App;
