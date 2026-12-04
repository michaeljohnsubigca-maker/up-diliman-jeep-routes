import { useMemo, useState } from 'react';
import { ArrowRight, ArrowUpDown, BookOpen, Bus, ChevronDown, ChevronUp } from 'lucide-react';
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
import { findRoutes } from './lib/router';

export function App() {
  const [originId, setOriginId] = useState<string>('');
  const [destinationId, setDestinationId] = useState<string>('');
  const [selectedPlanId, setSelectedPlanId] = useState<string>('');
  const [isDiscounted, setIsDiscounted] = useState<boolean>(true);
  const [routeFilter, setRouteFilter] = useState<RouteId | 'all'>('all');
  const [guideOpen, setGuideOpen] = useState<boolean>(false);
  const [mobileExpanded, setMobileExpanded] = useState<boolean>(true);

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
    setSelectedPlanId('');
  };

  const handlePickFromMap = (role: 'origin' | 'destination', stopId: string) => {
    if (role === 'origin') {
      setOriginId(stopId);
    } else {
      setDestinationId(stopId);
    }
    setSelectedPlanId('');
    setMobileExpanded(true);
  };

  const originStop = originId ? STOP_BY_ID[originId] : undefined;
  const destinationStop = destinationId ? STOP_BY_ID[destinationId] : undefined;
  const sameStopSelected = Boolean(originId && destinationId && originId === destinationId);

  return (
    <div className="app-shell">
      <header className="mobile-topbar">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <Bus size={18} strokeWidth={1.75} />
          </div>
          <div>
            <h1 className="brand-title">UP Diliman Jeep Routes</h1>
            <p className="brand-sub">6:00 AM - 10:00 PM</p>
          </div>
        </div>
        <button type="button" className="ghost-btn" onClick={() => setGuideOpen(true)}>
          <BookOpen size={15} strokeWidth={1.5} aria-hidden="true" />
          <span>Routes</span>
        </button>
      </header>

      <aside className={`planner-panel${mobileExpanded ? '' : ' is-collapsed'}`}>
        <header className="panel-header">
          <div className="brand">
            <div className="brand-mark" aria-hidden="true">
              <Bus size={18} strokeWidth={1.75} />
            </div>
            <div>
              <h1 className="brand-title">UP Diliman Jeep Routes</h1>
              <p className="brand-sub">Ikot · Philcoa · SM North · Katipunan</p>
            </div>
          </div>
          <button type="button" className="ghost-btn" onClick={() => setGuideOpen(true)}>
            <BookOpen size={15} strokeWidth={1.5} aria-hidden="true" />
            <span>Routes</span>
          </button>
        </header>

        <div className="sheet-handle-row">
          <button
            type="button"
            className="sheet-toggle-btn"
            aria-expanded={mobileExpanded}
            onClick={() => setMobileExpanded((prev) => !prev)}
          >
            <span>
              {activePlan
                ? `${activePlan.totalMinutes} min · ₱${isDiscounted ? activePlan.totalStudentFare : activePlan.totalRegularFare}`
                : 'Plan campus trip'}
            </span>
            <span className="sheet-pill" aria-hidden="true" />
            {mobileExpanded ? (
              <ChevronDown size={16} strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <ChevronUp size={16} strokeWidth={1.5} aria-hidden="true" />
            )}
          </button>
        </div>

        <div className="panel-scroll">
          <search>
            <form
              className="trip-form"
              onSubmit={(e) => {
                e.preventDefault();
              }}
            >
              <div className="inputs-stack">
                <StopCombobox
                  label="Where are you"
                  placeholder="Search landmark or terminal"
                  valueId={originId}
                  onChange={(id) => {
                    setOriginId(id);
                    setSelectedPlanId('');
                  }}
                  allowGps
                />

                <StopCombobox
                  label="Where are you going"
                  placeholder="Search building, dorm, or gate"
                  valueId={destinationId}
                  onChange={(id) => {
                    setDestinationId(id);
                    setSelectedPlanId('');
                  }}
                />
              </div>

              <div className="controls-row">
                <button
                  type="button"
                  className="swap-btn"
                  onClick={handleSwap}
                  disabled={!originId && !destinationId}
                >
                  <ArrowUpDown size={14} strokeWidth={1.5} aria-hidden="true" />
                  <span>Swap</span>
                </button>

                <label className="fare-toggle">
                  <input
                    type="checkbox"
                    checked={isDiscounted}
                    onChange={(e) => setIsDiscounted(e.target.checked)}
                  />
                  <span>Student / Senior / PWD</span>
                </label>
              </div>
            </form>
          </search>

          {sameStopSelected && (
            <p className="status-note is-error" role="status">
              Start and destination are the same landmark. Pick a different destination.
            </p>
          )}

          {activePlan && originStop && destinationStop ? (
            <RouteResults
              plans={plans}
              selectedPlanId={activePlan.id}
              onSelectPlan={setSelectedPlanId}
              isDiscounted={isDiscounted}
              originName={originStop.shortName}
              destinationName={destinationStop.shortName}
            />
          ) : (
            <>
              <section className="section-block" aria-label="Filter campus routes on map">
                <h2 className="section-heading">Campus jeep loops</h2>
                <div className="filter-pills">
                  <button
                    type="button"
                    className="chip"
                    aria-pressed={routeFilter === 'all'}
                    onClick={() => setRouteFilter('all')}
                  >
                    All routes
                  </button>
                  {JEEP_ROUTES.map((route) => (
                    <button
                      key={route.id}
                      type="button"
                      className="chip"
                      aria-pressed={routeFilter === route.id}
                      onClick={() => setRouteFilter(route.id)}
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
                <h2 className="section-heading">Common trips</h2>
                <div className="preset-list">
                  {QUICK_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      className="preset-btn"
                      onClick={() => {
                        setOriginId(preset.originId);
                        setDestinationId(preset.destinationId);
                        setSelectedPlanId('');
                      }}
                    >
                      <span>{preset.label}</span>
                      <ArrowRight size={15} strokeWidth={1.5} aria-hidden="true" />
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
        onPickStop={handlePickFromMap}
      />

      <RoutesDialog open={guideOpen} onClose={() => setGuideOpen(false)} />
    </div>
  );
}

export default App;
