import { useId, useMemo, useRef, useState } from 'react';
import { LocateFixed, MapPin, X } from 'lucide-react';
import { STOP_BY_ID, STOPS, type Stop } from '../data/routes';
import { findNearestStop } from '../lib/router';

interface StopComboboxProps {
  label: string;
  placeholder: string;
  valueId: string;
  onChange: (stopId: string) => void;
  allowGps?: boolean;
}

function matchesQuery(stop: Stop, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  if (stop.name.toLowerCase().includes(q)) return true;
  if (stop.shortName.toLowerCase().includes(q)) return true;
  if (stop.zone.toLowerCase().includes(q)) return true;
  return stop.aliases.some((alias) => alias.toLowerCase().includes(q));
}

export function StopCombobox({
  label,
  placeholder,
  valueId,
  onChange,
  allowGps = false,
}: StopComboboxProps) {
  const inputId = useId();
  const listId = useId();
  const selectedStop = valueId ? STOP_BY_ID[valueId] : undefined;

  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [gpsStatus, setGpsStatus] = useState<string>('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  const displayValue = isOpen ? query : (selectedStop?.name ?? query);

  const filteredStops = useMemo(() => {
    const base = STOPS.filter((stop) => matchesQuery(stop, isOpen ? query : ''));
    return base.slice(0, 18);
  }, [isOpen, query]);

  const commitStop = (stop: Stop) => {
    onChange(stop.id);
    setQuery('');
    setIsOpen(false);
    setActiveIndex(0);
  };

  const handleClear = () => {
    onChange('');
    setQuery('');
    setIsOpen(true);
    setActiveIndex(0);
    setGpsStatus('');
    inputRef.current?.focus();
  };

  const handleLocate = () => {
    if (!navigator.geolocation) {
      setGpsStatus('Location is unavailable in this browser');
      return;
    }
    setGpsStatus('Checking location...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { stop, distanceMeters } = findNearestStop(
          pos.coords.latitude,
          pos.coords.longitude,
        );
        commitStop(stop);
        setGpsStatus(`Nearest stop: ${stop.shortName} (${distanceMeters} m)`);
      },
      () => {
        setGpsStatus('Could not access GPS location');
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  return (
    <div className="field-group">
      <div className="field-label-row">
        <label htmlFor={inputId} className="field-label">
          {label}
        </label>
        {allowGps && (
          <button type="button" className="gps-btn" onClick={handleLocate}>
            <LocateFixed size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>Near me</span>
          </button>
        )}
      </div>

      <div className="combobox-wrap">
        <span className="combobox-icon" aria-hidden="true">
          <MapPin size={16} strokeWidth={1.5} />
        </span>
        <input
          ref={inputRef}
          id={inputId}
          type="search"
          role="combobox"
          aria-expanded={isOpen}
          aria-controls={listId}
          aria-autocomplete="list"
          className="combobox-input"
          placeholder={placeholder}
          value={displayValue}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="search"
          onFocus={() => {
            setQuery('');
            setIsOpen(true);
            setActiveIndex(0);
          }}
          onBlur={() => {
            window.setTimeout(() => setIsOpen(false), 140);
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
            setActiveIndex(0);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setIsOpen(true);
              setActiveIndex((prev) =>
                filteredStops.length > 0 ? (prev + 1) % filteredStops.length : 0,
              );
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setIsOpen(true);
              setActiveIndex((prev) =>
                filteredStops.length > 0
                  ? (prev - 1 + filteredStops.length) % filteredStops.length
                  : 0,
              );
            } else if (e.key === 'Enter' && isOpen) {
              if (e.nativeEvent.isComposing) return;
              const picked = filteredStops[activeIndex];
              if (picked) {
                e.preventDefault();
                commitStop(picked);
              }
            } else if (e.key === 'Escape') {
              setIsOpen(false);
            }
          }}
        />
        {(valueId || query) && (
          <button
            type="button"
            className="clear-btn"
            aria-label={`Clear ${label.toLowerCase()}`}
            onClick={handleClear}
          >
            <X size={16} strokeWidth={1.5} aria-hidden="true" />
          </button>
        )}

        {isOpen && (
          <ul id={listId} role="listbox" className="combobox-list">
            {filteredStops.length === 0 ? (
              <li className="option-empty">No matching campus stops</li>
            ) : (
              filteredStops.map((stop, index) => (
                <li key={stop.id} role="option" aria-selected={stop.id === valueId}>
                  <button
                    type="button"
                    className={`combobox-option${index === activeIndex ? ' is-active' : ''}`}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      commitStop(stop);
                    }}
                    onClick={() => commitStop(stop)}
                  >
                    <span className="option-main">
                      <span className="option-name">{stop.name}</span>
                      <span className="option-zone">{stop.zone}</span>
                    </span>
                  </button>
                </li>
              ))
            )}
          </ul>
        )}
      </div>

      {gpsStatus && <p className="status-note">{gpsStatus}</p>}
    </div>
  );
}
