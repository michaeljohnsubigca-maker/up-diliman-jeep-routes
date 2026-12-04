import { useEffect, useRef } from 'react';
import { Clock, X } from 'lucide-react';
import { JEEP_ROUTES } from '../data/routes';
import { ICON_SIZE, ICON_STROKE } from '../styles/constants';

interface RoutesDialogProps {
  open: boolean;
  onClose: () => void;
}

export function RoutesDialog({ open, onClose }: RoutesDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className="routes-dialog"
      aria-labelledby="routes-dialog-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) {
          onClose();
        }
      }}
    >
      <div className="dialog-inner">
        <header className="dialog-header">
          <h2 id="routes-dialog-title" className="dialog-title">
            UP Diliman Jeepney Guide
          </h2>
          <button
            type="button"
            className="clear-btn"
            style={{ position: 'static' }}
            aria-label="Close guide"
            onClick={onClose}
          >
            <X size={ICON_SIZE.md} strokeWidth={ICON_STROKE} aria-hidden="true" />
          </button>
        </header>

        <div className="dialog-body">
          {JEEP_ROUTES.map((route) => (
            <article key={route.id} className="guide-card">
              <div className="guide-card-head">
                <h3 className="guide-card-name">{route.name}</h3>
                <span
                  className="route-tag"
                  style={{
                    backgroundColor: route.colorHex,
                    color: route.textOnColor,
                  }}
                >
                  {route.roofColorName} roof
                </span>
              </div>

              <div className="guide-card-meta tabular">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <Clock size={ICON_SIZE.sm} strokeWidth={ICON_STROKE} aria-hidden="true" />
                  {route.operatingHours}
                </span>
                <span>Regular ₱{route.regularFare}</span>
                <span>Student/PWD ₱{route.studentFare}</span>
                {route.campusOnlyRegularFare && (
                  <span>Within campus ₱{route.campusOnlyRegularFare}</span>
                )}
              </div>

              <p className="guide-card-summary">{route.summary}</p>
            </article>
          ))}

          <div className="guide-source">
            <span>
              Corridors, operating hours (6:00 AM - 10:00 PM), and base fares follow the UP Diliman Transport Map 2025 and NCES Jeepney Routes Guide.
            </span>
            <span>
              Note: UP Philcoa and UP Katipunan follow their Main Route during regular hours; on weekends and weekdays after 5:00 PM (depending on school hours and events), they may take Alternative Routes along the Academic Oval or Shuster Gate / Katipunan Ave.
            </span>
            <span>
              Vehicles without a UP Car Sticker enter and exit through University Avenue. Fares may adjust based on demand.
            </span>
          </div>
        </div>
      </div>
    </dialog>
  );
}
