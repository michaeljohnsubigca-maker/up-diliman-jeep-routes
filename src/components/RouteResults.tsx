import { useRef } from 'react';
import {
  ArrowRight,
  Bus,
  ChevronDown,
  ChevronUp,
  Footprints,
  MapPinCheck,
  Navigation,
  Repeat,
} from 'lucide-react';
import type { Stop } from '../data/routes';
import { bearingToCardinal, bearingToDirectionLabel } from '../lib/compass';
import { buildExternalMapLinks, type LatLngPoint } from '../lib/externalMaps';
import type { JourneyPlan } from '../lib/router';
import { ICON_SIZE, ICON_STROKE } from '../styles/constants';

interface RouteResultsProps {
  plans: JourneyPlan[];
  selectedPlanId: string;
  onSelectPlan: (planId: string) => void;
  isDiscounted: boolean;
  onToggleDiscounted: (discounted: boolean) => void;
  originStop: Stop;
  destinationStop: Stop;
  userLocation: LatLngPoint | null;
  originIsUserLocation: boolean;
  sheetExpanded: boolean;
  onSheetExpandedChange: (expanded: boolean) => void;
}

export function RouteResults({
  plans,
  selectedPlanId,
  onSelectPlan,
  isDiscounted,
  onToggleDiscounted,
  originStop,
  destinationStop,
  userLocation,
  originIsUserLocation,
  sheetExpanded,
  onSheetExpandedChange,
}: RouteResultsProps) {
  const swipeStartYRef = useRef<number | null>(null);

  if (plans.length === 0) return null;

  const activePlan = plans.find((p) => p.id === selectedPlanId) ?? plans[0];
  const fare = isDiscounted ? activePlan.totalStudentFare : activePlan.totalRegularFare;
  const startFacing = bearingToDirectionLabel(activePlan.initialBearing);
  const startCardinal = bearingToCardinal(activePlan.initialBearing);
  const externalLinks = buildExternalMapLinks(
    originStop,
    destinationStop,
    activePlan,
    userLocation,
    originIsUserLocation,
  );
  const jeepLegs = activePlan.legs.filter((l) => l.type === 'jeep');

  return (
    <section
      className={`results-shell${sheetExpanded ? '' : ' is-peek'}`}
      aria-label="Navigation guide"
    >
      <div
        className="results-sheet-handle"
        onTouchStart={(e) => {
          swipeStartYRef.current = e.touches[0]?.clientY ?? null;
        }}
        onTouchEnd={(e) => {
          if (swipeStartYRef.current === null) return;
          const endY = e.changedTouches[0]?.clientY ?? swipeStartYRef.current;
          const deltaY = endY - swipeStartYRef.current;
          swipeStartYRef.current = null;
          if (deltaY > 24) onSheetExpandedChange(false);
          else if (deltaY < -24) onSheetExpandedChange(true);
        }}
      >
        <button
          type="button"
          className="results-sheet-toggle"
          aria-expanded={sheetExpanded}
          onClick={() => onSheetExpandedChange(!sheetExpanded)}
        >
          <span className="card-handle-pill" aria-hidden="true" />
          <span className="results-peek-row">
            <span className="results-peek-summary tabular">
              <span>{activePlan.totalMinutes} min</span>
              <span>{fare === 0 ? 'Free' : `₱${fare}`}</span>
              {jeepLegs.length > 0 && (
                <span
                  className="route-tag"
                  style={{
                    backgroundColor: jeepLegs[0].route.colorHex,
                    color: jeepLegs[0].route.textOnColor,
                  }}
                >
                  {jeepLegs.map((j) => j.route.name.replace('UP ', '')).join(' + ')}
                </span>
              )}
            </span>
            <span className="results-peek-action">
              <span>{sheetExpanded ? 'Hide steps' : 'View steps'}</span>
              {sheetExpanded ? (
                <ChevronDown size={ICON_SIZE.sm} strokeWidth={ICON_STROKE} aria-hidden="true" />
              ) : (
                <ChevronUp size={ICON_SIZE.sm} strokeWidth={ICON_STROKE} aria-hidden="true" />
              )}
            </span>
          </span>
        </button>
      </div>

      <div className="results-scroll">
        <div className="results-header" aria-live="polite">
          <h2 className="results-title">
            {originStop.shortName} to {destinationStop.shortName}
          </h2>
          <label className="fare-toggle">
            <input
              type="checkbox"
              checked={isDiscounted}
              onChange={(e) => onToggleDiscounted(e.target.checked)}
            />
            <span>Student / PWD</span>
          </label>
        </div>

        {plans.length > 1 && (
          <div className="option-tabs" role="tablist" aria-label="Route options">
            {plans.map((plan, index) => {
              const isSelected = plan.id === activePlan.id;
              const planFare = isDiscounted ? plan.totalStudentFare : plan.totalRegularFare;
              const jeeps = plan.legs.filter((l) => l.type === 'jeep');
              const label =
                jeeps.length === 0
                  ? 'Walk'
                  : jeeps.map((j) => j.route.name.replace('UP ', '')).join(' + ');

              return (
                <button
                  key={plan.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  className={`option-tab${isSelected ? ' is-selected' : ''}`}
                  onClick={() => onSelectPlan(plan.id)}
                >
                  <span className="option-tab-name">
                    {index + 1}. {label}
                  </span>
                  <span className="option-tab-meta tabular">
                    {plan.totalMinutes} min {planFare === 0 ? 'Free' : `₱${planFare}`}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <div className="guide-body">
          <div className="guide-summary-head">
            <div className="guide-summary-badges">
              {jeepLegs.length === 0 ? (
                <span className="walk-tag">
                  <Footprints size={ICON_SIZE.sm} strokeWidth={ICON_STROKE} aria-hidden="true" />
                  <span>Walk</span>
                </span>
              ) : (
                jeepLegs.map((leg, idx) => (
                  <span key={`${leg.route.id}-${idx}`} className="journey-routes">
                    {idx > 0 && (
                      <ArrowRight size={ICON_SIZE.sm} strokeWidth={ICON_STROKE} aria-hidden="true" />
                    )}
                    <span
                      className="route-tag"
                      style={{
                        backgroundColor: leg.route.colorHex,
                        color: leg.route.textOnColor,
                      }}
                    >
                      <Bus size={ICON_SIZE.sm} strokeWidth={ICON_STROKE} aria-hidden="true" />
                      <span>{leg.route.name}</span>
                    </span>
                  </span>
                ))
              )}
            </div>
            <span className="plan-badge">{activePlan.reason}</span>
          </div>

          <div className="journey-metrics">
            <span className="metric-time tabular">{activePlan.totalMinutes} min</span>
            <span className="metric-fare tabular">{fare === 0 ? 'Free' : `₱${fare}`}</span>
            <span className="metric-compass tabular" title={`Start facing ${startFacing}`}>
              <Navigation
                size={ICON_SIZE.sm}
                strokeWidth={ICON_STROKE}
                style={{ transform: `rotate(${Math.round(activePlan.initialBearing - 45)}deg)` }}
                aria-hidden="true"
              />
              <span>Face {startCardinal}</span>
            </span>
          </div>

          <ol className="nav-steps">
            {activePlan.steps.map((step, idx) => (
              <li key={`${step.kind}-${idx}`} className="nav-step">
                <span className="nav-step-icon" aria-hidden="true">
                  {step.kind === 'walk' && (
                    <Footprints size={ICON_SIZE.sm} strokeWidth={ICON_STROKE} />
                  )}
                  {step.kind === 'board' && <Bus size={ICON_SIZE.sm} strokeWidth={ICON_STROKE} />}
                  {step.kind === 'transfer' && (
                    <Repeat size={ICON_SIZE.sm} strokeWidth={ICON_STROKE} />
                  )}
                  {step.kind === 'arrive' && (
                    <MapPinCheck size={ICON_SIZE.sm} strokeWidth={ICON_STROKE} />
                  )}
                </span>

                <div className="nav-step-body">
                  <p className="nav-step-title">{step.title}</p>
                  <p className="nav-step-detail">{step.detail}</p>

                  {step.stops && step.stops.length > 2 && (
                    <details className="step-stops-details">
                      <summary className="step-stops-summary">
                        <span>{step.stops.length - 1} stops along route</span>
                        <ChevronDown
                          size={ICON_SIZE.sm}
                          strokeWidth={ICON_STROKE}
                          className="summary-chevron"
                          aria-hidden="true"
                        />
                      </summary>
                      <ol className="stops-timeline">
                        {step.stops.map((stop, stopIdx) => (
                          <li key={`${stop.id}-${stopIdx}`}>
                            {stop.shortName}
                            {stopIdx === 0 ? ' (Board)' : ''}
                            {stopIdx === step.stops!.length - 1 ? ' (Get off)' : ''}
                          </li>
                        ))}
                      </ol>
                    </details>
                  )}
                </div>
              </li>
            ))}
          </ol>

          <div className="external-maps-bar" aria-label="Open route in external maps">
            <span className="external-maps-label">Open in</span>
            <div className="external-maps-actions">
              <a
                href={externalLinks.googleMaps}
                target="_blank"
                rel="noopener noreferrer"
                className="ext-link"
                aria-label="Open in Google Maps"
                title="Google Maps"
              >
                <svg
                  className="ext-link-logo"
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7Z"
                    fill="#34A853"
                  />
                  <path
                    d="M12 2C8.13 2 5 5.13 5 9c0 1.8.68 3.68 1.66 5.42L12 9V2Z"
                    fill="#EA4335"
                  />
                  <path
                    d="M12 2v7l5.34 5.42C18.32 12.68 19 10.8 19 9c0-3.87-3.13-7-7-7Z"
                    fill="#4285F4"
                  />
                  <circle cx="12" cy="9" r="2.75" fill="#FFFFFF" />
                </svg>
                <span>Google</span>
              </a>
              <a
                href={externalLinks.appleMaps}
                target="_blank"
                rel="noopener noreferrer"
                className="ext-link"
                aria-label="Open in Apple Maps"
                title="Apple Maps"
              >
                <svg
                  className="ext-link-logo"
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden="true"
                >
                  <rect x="2" y="2" width="20" height="20" rx="5" fill="#34C759" />
                  <path d="M2 13h20v4H2v-4Z" fill="#007AFF" />
                  <path d="M13 2h4v20h-4V2Z" fill="#FFFFFF" />
                  <circle cx="15" cy="15" r="3" fill="#007AFF" stroke="#FFFFFF" strokeWidth="1.5" />
                </svg>
                <span>Apple</span>
              </a>
              <a
                href={externalLinks.waze}
                target="_blank"
                rel="noopener noreferrer"
                className="ext-link"
                aria-label="Open in Waze"
                title="Waze"
              >
                <svg
                  className="ext-link-logo"
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M12.5 4C7.8 4 4.5 7.1 4.5 11.1c0 1.4.4 2.7 1.1 3.7-.3.7-.9 1.3-1.6 1.6.9.7 2.2 1.1 3.7 1.1h.4a2.2 2.2 0 0 0 4.3.2h2.2a2.2 2.2 0 0 0 4.2-.6c1.1-1.3 1.7-3.1 1.7-5.2C20.5 7.4 17.1 4 12.5 4Z"
                    fill="#33CCFF"
                  />
                  <circle cx="10" cy="10.5" r="1.2" fill="#111827" />
                  <circle cx="15" cy="10.5" r="1.2" fill="#111827" />
                  <path
                    d="M9.6 13.4c.8.9 2.1 1.4 3.4 1.4 1.3 0 2.4-.5 3.1-1.4"
                    stroke="#111827"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                </svg>
                <span>Waze</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
