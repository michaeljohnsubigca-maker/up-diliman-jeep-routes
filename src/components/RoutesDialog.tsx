import { useEffect, useRef } from 'react';
import { Clock, X } from 'lucide-react';
import { JEEP_ROUTES } from '../data/routes';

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
            <X size={18} strokeWidth={1.5} aria-hidden="true" />
          </button>
        </header>

        <div className="dialog-body">
          {JEEP_ROUTES.map((route) => (
            <article key={route.id} className="guide-card">
              <div
                className="roof-stripe"
                style={{ backgroundColor: route.colorHex }}
                aria-hidden="true"
              />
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
                  <Clock size={13} strokeWidth={1.5} aria-hidden="true" />
                  {route.operatingHours}
                </span>
                <span>
                  Regular ₱{route.regularFare} · Student/PWD ₱{route.studentFare}
                </span>
                {route.campusOnlyRegularFare && (
                  <span>Within campus ₱{route.campusOnlyRegularFare}</span>
                )}
              </div>

              <p className="guide-card-summary">{route.summary}</p>
            </article>
          ))}

          <div className="guide-source">
            <span>
              Route loops, roof colors, operating hours (6:00 AM - 10:00 PM), and base fares follow the National Civil Engineering Summit (NCES) 2026 UP Diliman Jeepney Routes and Commute Guide.
            </span>
            <span>
              Disclaimer: Fares and operating availability may change based on demand and campus traffic rules. Vehicles without a UP Car Sticker enter and exit through University Avenue.
            </span>
            <a
              href="https://www.facebook.com/ncesummit/posts/pfbid02GSRN9EvZAp2c3qionGsh3sZ1M6PaLtQ6ASQJdKbPxdbeTzv6ZECH6vBhnygmdU1Cl"
              target="_blank"
              rel="noreferrer"
            >
              View original NCES 2026 Facebook post
            </a>
          </div>
        </div>
      </div>
    </dialog>
  );
}
