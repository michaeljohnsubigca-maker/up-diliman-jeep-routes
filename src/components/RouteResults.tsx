import {
  ArrowRight,
  Bus,
  ChevronDown,
  ExternalLink,
  Footprints,
  Navigation,
} from 'lucide-react';
import type { Stop } from '../data/routes';
import { bearingToCardinal, computeBearingDegrees } from '../lib/compass';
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
          Select a starting spot and destination to calculate road-snapped jeepney routes, time, and fare.
        </p>
      </div>
    );
  }

  const tripBearing = computeBearingDegrees(
    [originStop.lat, originStop.lng],
    [destinationStop.lat, destinationStop.lng],
  );
  const tripCardinal = bearingToCardinal(tripBearing);

  return (
    <section className="section-block" aria-label="Recommended routes">
      <div className="results-header" aria-live="polite">
        <h2 className="results-title">
          {originStop.shortName} to {destinationStop.shortName}
        </h2>
        <span className="results-meta tabular">
          {plans.length} {plans.length === 1 ? 'option' : 'options'}
        </span>
      </div>

      <div className="results-list">
        {plans.map((plan) => {
          const isSelected = plan.id === selectedPlanId;
          const fare = isDiscounted ? plan.totalStudentFare : plan.totalRegularFare;
          const jeepLegs = plan.legs.filter((l) => l.type === 'jeep');
          const externalLinks = isSelected
            ? buildExternalMapLinks(
                originStop,
                destinationStop,
                plan,
                userLocation,
                originIsUserLocation,
              )
            : null;

          return (
            <article
              key={plan.id}
              className={`journey-card${isSelected ? ' is-selected' : ''}`}
            >
              <button
                type="button"
                className="journey-select-btn"
                aria-pressed={isSelected}
                onClick={() => onSelectPlan(plan.id)}
              >
                <div className="journey-top">
                  <div className="journey-routes">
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
                  <span className="plan-badge">{plan.badge}</span>
                </div>

                <div className="journey-metrics">
                  <span className="metric-time tabular">{plan.totalMinutes} min</span>
                  <span className="metric-fare tabular">
                    {fare === 0 ? 'Free' : `₱${fare}`}
                  </span>
                  <span className="metric-compass tabular">
                    <Navigation
                      size={ICON_SIZE.sm}
                      strokeWidth={ICON_STROKE}
                      style={{ transform: `rotate(${Math.round(tripBearing - 45)}deg)` }}
                      aria-hidden="true"
                    />
                    <span>{tripCardinal}</span>
                  </span>
                </div>

                <div className="journey-legs-summary">
                  {plan.legs.map((leg, idx) =>
                    leg.type === 'walk' ? (
                      <div key={`walk-${idx}`} className="leg-line">
                        <Footprints
                          size={ICON_SIZE.sm}
                          strokeWidth={ICON_STROKE}
                          className="leg-icon"
                          aria-hidden="true"
                        />
                        <span>
                          Walk {leg.minutes} min ({leg.distanceMeters} m) to {leg.to.shortName}
                        </span>
                      </div>
                    ) : (
                      <div key={`jeep-${idx}`} className="leg-line">
                        <Bus
                          size={ICON_SIZE.sm}
                          strokeWidth={ICON_STROKE}
                          className="leg-icon"
                          aria-hidden="true"
                        />
                        <span>
                          {leg.route.name} ({leg.route.roofColorName} roof) from {leg.from.shortName} to {leg.to.shortName} ({leg.stops.length - 1} {leg.stops.length - 1 === 1 ? 'stop' : 'stops'})
                        </span>
                      </div>
                    ),
                  )}
                </div>
              </button>

              {externalLinks && (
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
              )}

              {jeepLegs.length > 0 && (
                <details className="stops-details">
                  <summary className="stops-summary">
                    <span>View stop sequence</span>
                    <ChevronDown
                      size={ICON_SIZE.sm}
                      strokeWidth={ICON_STROKE}
                      className="summary-chevron"
                      aria-hidden="true"
                    />
                  </summary>
                  <ol className="stops-timeline">
                    {jeepLegs.flatMap((leg, legIdx) =>
                      leg.stops.map((stop, stopIdx) => (
                        <li key={`${legIdx}-${stop.id}-${stopIdx}`}>
                          {stop.shortName}
                          {stopIdx === 0 ? ` (Board ${leg.route.name})` : ''}
                          {stopIdx === leg.stops.length - 1 ? ' (Get off)' : ''}
                        </li>
                      )),
                    )}
                  </ol>
                </details>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
