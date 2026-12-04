import { useId, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { STOP_BY_ID, STOPS, type Stop } from '../data/routes';
import { ICON_SIZE, ICON_STROKE } from '../styles/constants';

interface StopComboboxProps {
  label: string;
  placeholder: string;
  valueId: string;
  onChange: (stopId: string) => void;
  onFocusChange?: (focused: boolean) => void;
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
  onFocusChange,
}: StopComboboxProps) {
  const inputId = useId();
  const listId = useId();
  const selectedStop = valueId ? STOP_BY_ID[valueId] : undefined;

  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const displayValue = isOpen ? query : (selectedStop?.name ?? query);

  const filteredStops = useMemo(() => {
    const base = STOPS.filter((stop) => matchesQuery(stop, isOpen ? query : ''));
    return base.slice(0, 22);
  }, [isOpen, query]);

  const commitStop = (stop: Stop) => {
    onChange(stop.id);
    setQuery('');
    setIsOpen(false);
    setActiveIndex(0);
    onFocusChange?.(false);
    inputRef.current?.blur();
  };

  const handleClear = () => {
    onChange('');
    setQuery('');
    setIsOpen(true);
    setActiveIndex(0);
    inputRef.current?.focus();
  };

  return (
    <div className="field-group">
      <label htmlFor={inputId} className="field-label">
        {label}
      </label>

      <div className="combobox-wrap">
        <input
          ref={inputRef}
          id={inputId}
          type="search"
          role="combobox"
          aria-label={label}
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
            onFocusChange?.(true);
          }}
          onBlur={() => {
            window.setTimeout(() => {
              setIsOpen(false);
              onFocusChange?.(false);
            }, 140);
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
              onFocusChange?.(false);
              inputRef.current?.blur();
            }
          }}
        />
        {(valueId || query) && (
          <button
            type="button"
            className="clear-btn"
            aria-label={`Clear ${label.toLowerCase()}`}
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleClear}
          >
            <X size={ICON_SIZE.sm} strokeWidth={ICON_STROKE} aria-hidden="true" />
          </button>
        )}

        {isOpen && (
          <ul id={listId} role="listbox" className="combobox-list">
            {filteredStops.length === 0 ? (
              <li className="option-empty">No matching campus stops or spots</li>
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
    </div>
  );
}
