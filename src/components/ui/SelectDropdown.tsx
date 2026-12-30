import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Check, ChevronDown, Search, X } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
  hint?: string;
  dotColor?: string;
  disabled?: boolean;
}

interface SelectDropdownProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  clearable?: boolean;
  disabled?: boolean;
  ariaLabel?: string;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Chrono-Campus inspired frosted-glass pill dropdown rendered via portal.
 * Never clips inside modals or overflow-hidden cards, auto-flips upward near
 * viewport bottom, and supports keyboard navigation + instant filtering.
 */
export function SelectDropdown({
  id,
  value,
  onChange,
  options,
  placeholder = 'Select an option…',
  searchable = false,
  searchPlaceholder = 'Filter options…',
  clearable = false,
  disabled = false,
  ariaLabel,
  className = '',
  style,
}: SelectDropdownProps) {
  const autoId = useId();
  const controlId = id ?? autoId;
  const listId = `${controlId}-listbox`;
  const reduce = useReducedMotion();

  const triggerRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const [coords, setCoords] = useState<{ top: number; left: number; width: number; flipUp: boolean; maxHeight: number }>({
    top: 0,
    left: 0,
    width: 240,
    flipUp: false,
    maxHeight: 280,
  });

  const selected = options.find((o) => o.value === value) ?? null;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        o.value.toLowerCase().includes(q) ||
        (o.hint ?? '').toLowerCase().includes(q),
    );
  }, [options, query]);

  const measureRef = useRef<() => void>(() => {});
  measureRef.current = () => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const vv = window.visualViewport;
    const vh = vv?.height ?? window.innerHeight;
    const vw = vv?.width ?? window.innerWidth;
    const topEdge = vv?.offsetTop ?? 0;
    const bottomEdge = topEdge + vh;
    const spaceBelow = bottomEdge - rect.bottom - 10;
    const spaceAbove = rect.top - topEdge - 10;
    const estimatedHeight = Math.min(300, filtered.length * 42 + (searchable ? 62 : 16));
    const flipUp = spaceBelow < Math.min(estimatedHeight, 220) && spaceAbove > spaceBelow;
    const width = Math.max(rect.width, 196);
    const left = Math.max(8, Math.min(rect.left, vw - width - 8));
    const maxHeight = Math.max(140, Math.min(280, (flipUp ? spaceAbove : spaceBelow) - (searchable ? 58 : 16)));
    const top = flipUp ? rect.top - 8 : rect.bottom + 8;
    setCoords({ top, left, width, flipUp, maxHeight });
  };

  useLayoutEffect(() => {
    if (!open) return;
    measureRef.current();
    if (searchable) {
      requestAnimationFrame(() => searchRef.current?.focus());
    }
  }, [open, filtered.length, searchable]);

  useEffect(() => {
    if (!open) return;
    let rafId = 0;
    const onScrollOrResize = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        measureRef.current();
      });
    };
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || popRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    window.addEventListener('resize', onScrollOrResize, { passive: true });
    window.addEventListener('scroll', onScrollOrResize, { passive: true, capture: true });
    window.visualViewport?.addEventListener('resize', onScrollOrResize, { passive: true });
    window.visualViewport?.addEventListener('scroll', onScrollOrResize, { passive: true });
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey, true);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onScrollOrResize);
      window.removeEventListener('scroll', onScrollOrResize, { capture: true });
      window.visualViewport?.removeEventListener('resize', onScrollOrResize);
      window.visualViewport?.removeEventListener('scroll', onScrollOrResize);
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    const idx = Math.max(0, filtered.findIndex((o) => o.value === value));
    setActiveIdx(idx);
  }, [open, query, filtered, value]);

  useEffect(() => {
    if (!open || !listRef.current) return;
    const el = listRef.current.querySelector(`[data-idx="${activeIdx}"]`);
    el?.scrollIntoView({ block: 'nearest' });
  }, [activeIdx, open]);

  const pick = (opt: SelectOption) => {
    if (opt.disabled) return;
    onChange(opt.value);
    setOpen(false);
    setQuery('');
    triggerRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;
    if (!open) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => Math.min(i + 1, filtered.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter' && filtered[activeIdx]) {
      e.preventDefault();
      pick(filtered[activeIdx]);
    }
  };

  return (
    <div style={{ position: 'relative', minWidth: 0, width: '100%', ...style }} className={className}>
      <button
        ref={triggerRef}
        id={controlId}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={ariaLabel}
        onClick={() => !disabled && setOpen((o) => !o)}
        onKeyDown={handleKeyDown}
        className="ca-input"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          textAlign: 'left',
          cursor: disabled ? 'not-allowed' : 'pointer',
          borderColor: open ? 'var(--action-primary)' : undefined,
          backgroundColor: open ? 'var(--surface-raised)' : undefined,
          boxShadow: open ? 'var(--focus-ring)' : undefined,
        }}
      >
        <span style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flex: 1 }}>
          {selected?.dotColor && (
            <span
              aria-hidden="true"
              style={{
                width: 7,
                height: 7,
                borderRadius: 'var(--radius-full)',
                background: selected.dotColor,
                flexShrink: 0,
              }}
            />
          )}
          <span
            style={{
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              color: selected ? 'var(--text-primary)' : 'var(--text-muted)',
              fontWeight: selected ? 500 : 400,
            }}
          >
            {selected ? selected.label : placeholder}
          </span>
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
          {clearable && selected && !disabled && (
            <span
              role="button"
              tabIndex={0}
              aria-label="Clear selection"
              onClick={(e) => {
                e.stopPropagation();
                onChange('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.stopPropagation();
                  e.preventDefault();
                  onChange('');
                }
              }}
              style={{ padding: 2, borderRadius: 'var(--radius-full)', color: 'var(--text-muted)', display: 'grid', placeItems: 'center' }}
            >
              <X size={13} aria-hidden="true" />
            </span>
          )}
          <ChevronDown
            size={15}
            aria-hidden="true"
            style={{
              color: open ? 'var(--action-soft-ink)' : 'var(--text-muted)',
              transform: open ? 'rotate(180deg)' : 'rotate(0deg)',
              transition: 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1), color 160ms ease',
            }}
          />
        </span>
      </button>

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {open && (
              <div
                ref={popRef}
                style={{
                  position: 'fixed',
                  top: coords.top,
                  left: coords.left,
                  width: coords.width,
                  zIndex: 'var(--z-pop)',
                  transform: coords.flipUp ? 'translateY(-100%)' : undefined,
                  pointerEvents: 'auto',
                }}
              >
                <motion.div
                  initial={reduce ? { opacity: 0 } : { opacity: 0, y: coords.flipUp ? 6 : -6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={reduce ? { opacity: 0 } : { opacity: 0, y: coords.flipUp ? 4 : -4, scale: 0.98 }}
                  transition={{ duration: reduce ? 0.1 : 0.16, ease: [0.22, 1, 0.36, 1] }}
                  className="ca-pop"
                  style={{ padding: 6 }}
                >
                  {searchable && (
                    <div style={{ position: 'relative', marginBottom: 6 }}>
                      <Search
                        size={14}
                        aria-hidden="true"
                        style={{
                          position: 'absolute',
                          left: 12,
                          top: '50%',
                          transform: 'translateY(-50%)',
                          color: 'var(--text-muted)',
                          pointerEvents: 'none',
                        }}
                      />
                      <input
                        ref={searchRef}
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder={searchPlaceholder}
                        className="ca-input"
                        style={{ minHeight: 34, padding: '6px 12px 6px 34px', fontSize: 'var(--fs-xs)' }}
                        aria-label={searchPlaceholder}
                      />
                    </div>
                  )}

                  <ul
                    ref={listRef}
                    id={listId}
                    role="listbox"
                    style={{
                      listStyle: 'none',
                      margin: 0,
                      padding: 0,
                      maxHeight: coords.maxHeight,
                      overflowY: 'auto',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 2,
                    }}
                  >
                    {filtered.length === 0 ? (
                      <li style={{ padding: '10px 12px', fontSize: 'var(--fs-xs)', color: 'var(--text-muted)' }}>
                        No matching options
                      </li>
                    ) : (
                      filtered.map((opt, idx) => {
                        const isSelected = opt.value === value;
                        const isActive = idx === activeIdx;
                        return (
                          <li key={opt.value} role="option" aria-selected={isSelected} data-idx={idx}>
                            <button
                              type="button"
                              disabled={opt.disabled}
                              onMouseEnter={() => setActiveIdx(idx)}
                              onClick={() => pick(opt)}
                              className={`ca-menu-item${isActive ? ' is-active' : ''}${isSelected ? ' is-selected' : ''}`}
                              style={{ opacity: opt.disabled ? 0.45 : 1 }}
                            >
                              {opt.dotColor && (
                                <span
                                  aria-hidden="true"
                                  style={{
                                    width: 7,
                                    height: 7,
                                    borderRadius: 'var(--radius-full)',
                                    background: opt.dotColor,
                                    flexShrink: 0,
                                  }}
                                />
                              )}
                              <span style={{ flex: 1, minWidth: 0 }}>
                                <span style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                  {opt.label}
                                </span>
                                {opt.hint && (
                                  <span style={{ display: 'block', fontSize: '11px', color: 'var(--text-muted)', fontWeight: 400, marginTop: 1 }}>
                                    {opt.hint}
                                  </span>
                                )}
                              </span>
                              {isSelected && <Check size={15} style={{ flexShrink: 0 }} aria-hidden="true" />}
                            </button>
                          </li>
                        );
                      })
                    )}
                  </ul>
                </motion.div>
              </div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </div>
  );
}
