import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpDown,
  BookOpen,
  ChevronDown,
  ChevronUp,
  LocateFixed,
} from 'lucide-react';
import { CampusMap } from './components/CampusMap';
import { RouteResults } from './components/RouteResults';
import { RoutesDialog } from './components/RoutesDialog';
import { StopCombobox } from './components/StopCombobox';
import {
  JEEP_ROUTES,
  QUICK_PRESETS,
  STOP_BY_ID,
  type RouteId,
} from './data/routes';
import type { LatLngPoint } from './lib/externalMaps';
import { findNearestStop, findRoutes } from './lib/router';
import { ICON_SIZE, ICON_STROKE } from './styles/constants';

export function App() {
  const [originId, setOriginId] = useState<string>('');
  const [destinationId, setDestinationId] = useState<string>('');
  const [selectedPlanId, setSelectedPlanId] = useState<string>('');
  const [isDiscounted, setIsDiscounted] = useState<boolean>(true);
  const [routeFilter, setRouteFilter] = useState<RouteId | 'none'>('none');
  const [guideOpen, setGuideOpen] = useState<boolean>(false);
  const [mobileExpanded, setMobileExpanded] = useState<boolean>(true);
  const [searchFocused, setSearchFocused] = useState<boolean>(false);

  const [userLocation, setUserLocation] = useState<LatLngPoint | null>(null);
  const [originIsUserLocation, setOriginIsUserLocation] = useState<boolean>(false);
  const [locationMessage, setLocationMessage] = useState<string>('');
  const [locating, setLocating] = useState<boolean>(false);

  const swipeStartYRef = useRef<number | null>(null);
  const blurTimerRef = useRef<number | null>(null);

  // Track exact visualViewport dimensions so iOS Safari keyboard leaves zero black gap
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

  const handleSearchFocusChange = (focused: boolean) => {
    if (blurTimerRef.current !== null) {
      window.clearTimeout(blurTimerRef.current);
      blurTimerRef.current = null;
    }
    if (focused) {
      setSearchFocused(true);
      setMobileExpanded(true);
    } else {
      blurTimerRef.current = window.setTimeout(() => {
        setSearchFocused(false);
      }, 100);
    }
  };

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
    setMobileExpanded(true);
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
            ? `GPS detected (${Math.round(distanceMeters / 1000)} km away). Nearest UP stop set to ${stop.shortName}.`
            : `Location set to nearest stop: ${stop.shortName} (${distanceMeters} m away).`,
        );
      },
      (err) => {
        setLocating(false);
        setLocationMessage(
          err.code === err.PERMISSION_DENIED
            ? 'Location access denied. Allow location permission to auto-detect your stop.'
            : 'Could not detect GPS location. Select your starting stop manually.',
        );
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const originStop = originId ? STOP_BY_ID[originId] : undefined;
  const destinationStop = destinationId ? STOP_BY_ID[destinationId] : undefined;
  const sameStopSelected = Boolean(originId && destinationId && originId === destinationId);

  return (
    <div className="app-shell">
      {!searchFocused && (
        <header className="mobile-topbar">
          <div>
            <h1 className="brand-title">UP Diliman Jeep</h1>
            <p className="brand-sub">6:00 AM - 10:00 PM</p>
          </div>
          <button type="button" className="ghost-btn" onClick={() => setGuideOpen(true)}>
            <BookOpen size={ICON_SIZE.sm} strokeWidth={ICON_STROKE} aria-hidden="true" />
            <span>Routes</span>
          </button>
        </header>
      )}

      <aside
        className={`planner-panel${mobileExpanded ? '' : ' is-collapsed'}${searchFocused ? ' is-keyboard-open' : ''}`}
      >
        <header className="panel-header">
          <div>
            <h1 className="brand-title">UP Diliman Jeep</h1>
            <p className="brand-sub">
              <span>Ikot</span>
              <span>Philcoa</span>
              <span>SM North</span>
              <span>Katipunan</span>
            </p>
          </div>
          <button type="button" className="ghost-btn" onClick={() => setGuideOpen(true)}>
            <BookOpen size={ICON_SIZE.sm} strokeWidth={ICON_STROKE} aria-hidden="true" />
            <span>Routes</span>
          </button>
        </header>

        <div
          className="sheet-handle-row"
          onTouchStart={(e) => {
            if (searchFocused) return;
            swipeStartYRef.current = e.touches[0]?.clientY ?? null;
          }}
          onTouchEnd={(e) => {
            if (searchFocused || swipeStartYRef.current === null) return;
            const endY = e.changedTouches[0]?.clientY ?? swipeStartYRef.current;
            const deltaY = endY - swipeStartYRef.current;
            swipeStartYRef.current = null;
            if (deltaY > 28) setMobileExpanded(false);
            else if (deltaY < -28) setMobileExpanded(true);
          }}
        >
          {searchFocused ? (
            <div className="keyboard-bar">
              <span className="keyboard-bar-title">Choose campus stop</span>
              <button
                type="button"
                className="done-btn"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  setSearchFocused(false);
                  if (document.activeElement instanceof HTMLElement) {
                    document.activeElement.blur();
                  }
                }}
              >
                Done
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="sheet-toggle-btn"
              aria-expanded={mobileExpanded}
              onClick={() => setMobileExpanded((prev) => !prev)}
            >
              <span className="tabular">
                {activePlan
                  ? `${activePlan.totalMinutes} min  ₱${isDiscounted ? activePlan.totalStudentFare : activePlan.totalRegularFare}`
                  : 'Plan campus trip'}
              </span>
              <span className="sheet-pill" aria-hidden="true" />
              {mobileExpanded ? (
                <ChevronDown size={ICON_SIZE.sm} strokeWidth={ICON_STROKE} aria-hidden="true" />
              ) : (
                <ChevronUp size={ICON_SIZE.sm} strokeWidth={ICON_STROKE} aria-hidden="true" />
              )}
            </button>
          )}
        </div>

        <div className="panel-scroll">
          <search>
            <form
              className="trip-form"
              onSubmit={(e) => {
                e.preventDefault();
              }}
            >
              <div className="route-box">
                <div className="route-rail" aria-hidden="true">
                  <span className="rail-dot-origin" />
                  <span className="rail-line" />
                  <span className="rail-dot-dest" />
                </div>

                <div className="route-inputs">
                  <StopCombobox
                    label="Starting point"
                    placeholder="Where are you? (e.g. DiliMall)"
                    valueId={originId}
                    onFocusChange={handleSearchFocusChange}
                    onChange={(id) => {
                      setOriginId(id);
                      setOriginIsUserLocation(false);
                      setSelectedPlanId('');
                    }}
                  />

                  <StopCombobox
                    label="Destination"
                    placeholder="Where to? (e.g. Sunken Garden)"
                    valueId={destinationId}
                    onFocusChange={handleSearchFocusChange}
                    onChange={(id) => {
                      setDestinationId(id);
                      setSelectedPlanId('');
                    }}
                  />
                </div>

                <div className="swap-col">
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label="Swap start and destination"
                    onClick={handleSwap}
                    disabled={!originId && !destinationId}
                  >
                    <ArrowUpDown size={ICON_SIZE.sm} strokeWidth={ICON_STROKE} aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="controls-row">
                <button
                  type="button"
                  className="locate-btn"
                  onClick={handleShareLocation}
                  disabled={locating}
                >
                  <LocateFixed size={ICON_SIZE.sm} strokeWidth={ICON_STROKE} aria-hidden="true" />
                  <span>{locating ? 'Locating...' : 'Use my location'}</span>
                </button>

                <label className="fare-toggle">
                  <input
                    type="checkbox"
                    checked={isDiscounted}
                    onChange={(e) => setIsDiscounted(e.target.checked)}
                  />
                  <span>Student / PWD</span>
                </label>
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

          {activePlan && originStop && destinationStop ? (
            <RouteResults
              plans={plans}
              selectedPlanId={activePlan.id}
              onSelectPlan={setSelectedPlanId}
              isDiscounted={isDiscounted}
              originStop={originStop}
              destinationStop={destinationStop}
              userLocation={userLocation}
              originIsUserLocation={originIsUserLocation}
            />
          ) : (
            <>
              <section className="section-block" aria-label="Preview a jeep loop on map">
                <h2 className="section-heading">Preview a jeep loop</h2>
                <div className="filter-pills">
                  <button
                    type="button"
                    className="chip"
                    aria-pressed={routeFilter === 'none'}
                    onClick={() => setRouteFilter('none')}
                  >
                    Clean map
                  </button>
                  {JEEP_ROUTES.map((route) => (
                    <button
                      key={route.id}
                      type="button"
                      className="chip"
                      aria-pressed={routeFilter === route.id}
                      onClick={() =>
                        setRouteFilter((prev) => (prev === route.id ? 'none' : route.id))
                      }
                    >
                      <span
                        className="roof-dot"
                        style={{ backgroundColor: route.colorHex }}
                        aria-hidden="true"
                      />
                      <span>{route.name.replace('UP ', '')}</span>
                    </button>
                  ))}
                </div>
              </section>

              <section className="section-block" aria-label="Popular trips">
                <h2 className="section-heading">Popular campus trips</h2>
                <div className="preset-list">
                  {QUICK_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      className="preset-btn"
                      onClick={() => {
                        setOriginId(preset.originId);
                        setDestinationId(preset.destinationId);
                        setOriginIsUserLocation(false);
                        setSelectedPlanId('');
                      }}
                    >
                      <span>{preset.label}</span>
                      <ArrowRight size={ICON_SIZE.sm} strokeWidth={ICON_STROKE} aria-hidden="true" />
                    </button>
                  ))}
                </div>
              </section>
            </>
          )}
        </div>
      </aside>

      <CampusMap
        selectedPlan={activePlan}
        originId={originId}
        destinationId={destinationId}
        routeFilter={routeFilter}
        userLocation={userLocation}
        onPickStop={handlePickFromMap}
      />

      <RoutesDialog open={guideOpen} onClose={() => setGuideOpen(false)} />
    </div>
  );
}

export default App;
