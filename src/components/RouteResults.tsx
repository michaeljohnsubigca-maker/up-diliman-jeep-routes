import { ArrowRight, Bus, ChevronDown, Footprints } from 'lucide-react';
import type { JourneyPlan } from '../lib/router';

interface RouteResultsProps {
  plans: JourneyPlan[];
  selectedPlanId: string;
  onSelectPlan: (planId: string) => void;
  isDiscounted: boolean;
  originName: string;
  destinationName: string;
}

export function RouteResults({
  plans,
  selectedPlanId,
  onSelectPlan,
  isDiscounted,
  originName,
  destinationName,
}: RouteResultsProps) {
  if (plans.length === 0) {
    return (
      <div className="section-block" aria-live="polite">
        <p className="status-note">
          Select two different UP Diliman landmarks or terminals to calculate routes, travel time, and fare.
        </p>
      </div>
    );
  }

  return (
    <section className="section-block" aria-label="Recommended routes">
      <div className="results-header" aria-live="polite">
        <h2 className="results-title">
          {originName} to {destinationName}
        </h2>
        <span className="results-meta tabular">
          {plans.length} {plans.length === 1 ? 'option' : 'options'}
        </span>
      </div>

      <div className="results-list">
        {plans.map((plan) => {
          const isSelected = plan.id === selectedPlanId;
          const firstJeep = plan.legs.find((l) => l.type === 'jeep');
          const stripeColor = firstJeep ? firstJeep.route.colorHex : '#7b7266';
          const fare = isDiscounted ? plan.totalStudentFare : plan.totalRegularFare;
          const jeepLegs = plan.legs.filter((l) => l.type === 'jeep');

          return (
            <article
              key={plan.id}
              className={`journey-card${isSelected ? ' is-selected' : ''}`}
            >
              <div
                className="roof-stripe"
                style={{ backgroundColor: stripeColor }}
                aria-hidden="true"
              />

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
                        <Footprints size={14} strokeWidth={1.75} aria-hidden="true" />
                        <span>Walk</span>
                      </span>
                    ) : (
                      jeepLegs.map((leg, idx) => (
                        <span key={`${leg.route.id}-${idx}`} className="journey-routes">
                          {idx > 0 && (
                            <ArrowRight size={14} strokeWidth={1.5} aria-hidden="true" />
                          )}
                          <span
                            className="route-tag"
                            style={{
                              backgroundColor: leg.route.colorHex,
                              color: leg.route.textOnColor,
                            }}
                          >
                            <Bus size={14} strokeWidth={1.75} aria-hidden="true" />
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
                  <span className="metric-fare mono">
                    {fare === 0 ? 'Free' : `₱${fare}`}
                  </span>
                  <span className="metric-sub tabular">
                    {plan.transfers === 0
                      ? jeepLegs.length === 0
                        ? `${plan.totalWalkMeters} m walk`
                        : 'Direct ride'
                      : `${plan.transfers} transfer`}
                  </span>
                </div>

                <div className="journey-legs-summary">
                  {plan.legs.map((leg, idx) =>
                    leg.type === 'walk' ? (
                      <div key={`walk-${idx}`} className="leg-line">
                        <Footprints
                          size={14}
                          strokeWidth={1.5}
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
                          size={14}
                          strokeWidth={1.5}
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

              {jeepLegs.length > 0 && (
                <details className="stops-details">
                  <summary className="stops-summary">
                    <span>View stop sequence</span>
                    <ChevronDown
                      size={16}
                      strokeWidth={1.5}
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
