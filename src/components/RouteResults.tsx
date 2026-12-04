import {
  ArrowRight,
  Bus,
  ChevronDown,
  ExternalLink,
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
  originStop: Stop;
  destinationStop: Stop;
  userLocation: LatLngPoint | null;
  originIsUserLocation: boolean;
}

export function RouteResults({
  plans,
  selectedPlanId,
  onSelectPlan,
  isDiscounted,
  originStop,
  destinationStop,
  userLocation,
  originIsUserLocation,
}: RouteResultsProps) {
  if (plans.length === 0) {
    return (
      <div className="section-block" aria-live="polite">
        <p className="status-note">
          Select a starting spot and destination for step-by-step UP Diliman navigation.
        </p>
      </div>
    );
  }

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

  return (
    <section className="section-block" aria-label="Navigation guide">
      <div className="results-header" aria-live="polite">
        <h2 className="results-title">
          {originStop.shortName} to {destinationStop.shortName}
        </h2>
        <span className="results-meta tabular">
          {plans.length} {plans.length === 1 ? 'option' : 'options'}
        </span>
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

      <article className="guide-panel">
        <div className="guide-summary-head">
          <div className="guide-summary-badges">
            {activePlan.legs.filter((l) => l.type === 'jeep').length === 0 ? (
              <span className="walk-tag">
                <Footprints size={ICON_SIZE.sm} strokeWidth={ICON_STROKE} aria-hidden="true" />
                <span>Walk</span>
              </span>
            ) : (
              activePlan.legs
                .filter((l) => l.type === 'jeep')
                .map((leg, idx) => (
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
          <a
            href={externalLinks.googleMaps}
            target="_blank"
            rel="noopener noreferrer"
            className="ext-link"
          >
            <span>Google Maps</span>
            <ExternalLink size={ICON_SIZE.sm} strokeWidth={ICON_STROKE} aria-hidden="true" />
          </a>
          <a
            href={externalLinks.appleMaps}
            target="_blank"
            rel="noopener noreferrer"
            className="ext-link"
          >
            <span>Apple Maps</span>
            <ExternalLink size={ICON_SIZE.sm} strokeWidth={ICON_STROKE} aria-hidden="true" />
          </a>
          <a
            href={externalLinks.waze}
            target="_blank"
            rel="noopener noreferrer"
            className="ext-link"
          >
            <span>Waze</span>
            <ExternalLink size={ICON_SIZE.sm} strokeWidth={ICON_STROKE} aria-hidden="true" />
          </a>
        </div>
      </article>
    </section>
  );
}
