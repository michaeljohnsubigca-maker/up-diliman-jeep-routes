import { useEffect, useId, useRef, useState } from 'react';
import { Coffee } from 'lucide-react';
import { ICON_SIZE, ICON_STROKE } from '../styles/constants';

const BUY_ME_A_COFFEE_URL = 'https://buymeacoffee.com/sooobigca';

const MOBILE_NUDGES = [
  'Love this?',
  'Care to buy me a coffee?',
  'Thanks for using this!',
  'Coffee pls? 🥺',
] as const;

interface CoffeeSupportProps {
  hasBottomSheet: boolean;
}

export function CoffeeSupport({ hasBottomSheet }: CoffeeSupportProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [nudgeIndex, setNudgeIndex] = useState(0);
  const [nudgeVisible, setNudgeVisible] = useState(false);

  // Occasional non-blocking whisper text next to mobile coffee FAB
  useEffect(() => {
    if (modalOpen) {
      setNudgeVisible(false);
      return;
    }

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    let showTimer: number | null = null;
    let hideTimer: number | null = null;

    const scheduleCycle = (delayMs: number) => {
      showTimer = window.setTimeout(() => {
        setNudgeVisible(true);
        hideTimer = window.setTimeout(() => {
          setNudgeVisible(false);
          setNudgeIndex((prev) => (prev + 1) % MOBILE_NUDGES.length);
          scheduleCycle(9000);
        }, 3200);
      }, delayMs);
    };

    scheduleCycle(4000);

    return () => {
      if (showTimer !== null) window.clearTimeout(showTimer);
      if (hideTimer !== null) window.clearTimeout(hideTimer);
    };
  }, [modalOpen]);

  // Open/close native <dialog> via showModal() + Safari light-dismiss fallback for closedby="any"
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (modalOpen && !dialog.open) {
      dialog.showModal();
    } else if (!modalOpen && dialog.open) {
      dialog.close();
    }
  }, [modalOpen]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;

    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };

    let pressedOutside = false;
    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', onPointerDown);
    dialog.addEventListener('pointerup', onPointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', onPointerDown);
      dialog.removeEventListener('pointerup', onPointerUp);
    };
  }, []);

  const handleConfirmRedirect = () => {
    window.open(BUY_ME_A_COFFEE_URL, '_blank', 'noopener,noreferrer');
    setModalOpen(false);
  };

  return (
    <>
      <div className={`coffee-dock${hasBottomSheet ? ' has-bottom-sheet' : ''}`}>
        {/* Desktop corner pill */}
        <button
          type="button"
          className="coffee-pill-btn"
          onClick={() => setModalOpen(true)}
        >
          <span className="coffee-icon-badge" aria-hidden="true">
            <Coffee size={ICON_SIZE.sm} strokeWidth={ICON_STROKE} />
          </span>
          <span>Did you love this? Buy me a coffee please!</span>
        </button>

        {/* Mobile compact circular button (44x44) + occasional whisper text */}
        <div className="coffee-fab-wrap">
          <span
            className={`coffee-nudge${nudgeVisible ? ' is-visible' : ''}`}
            aria-hidden="true"
          >
            {MOBILE_NUDGES[nudgeIndex]}
          </span>
          <button
            type="button"
            className="coffee-fab"
            aria-label="Buy me a coffee"
            title="Buy me a coffee"
            onClick={() => setModalOpen(true)}
          >
            <Coffee size={ICON_SIZE.md} strokeWidth={ICON_STROKE} aria-hidden="true" />
          </button>
        </div>
      </div>

      <dialog
        ref={dialogRef}
        className="coffee-dialog"
        aria-labelledby={titleId}
        {...({ closedby: 'any' } as Record<string, string>)}
        onClose={() => setModalOpen(false)}
      >
        <div className="coffee-dialog-body">
          <div className="coffee-dialog-head">
            <span className="coffee-icon-badge" aria-hidden="true">
              <Coffee size={ICON_SIZE.sm} strokeWidth={ICON_STROKE} />
            </span>
            <h1 id={titleId} className="coffee-dialog-title">
              Buy me a coffee
            </h1>
          </div>
          <p className="coffee-dialog-text">
            You will be redirected to BuyMeACoffee page.
          </p>
          <div className="coffee-dialog-actions">
            <button
              type="button"
              className="coffee-btn-secondary"
              onClick={() => setModalOpen(false)}
            >
              Go back
            </button>
            <button
              type="button"
              className="coffee-btn-primary"
              onClick={handleConfirmRedirect}
            >
              Okay
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
