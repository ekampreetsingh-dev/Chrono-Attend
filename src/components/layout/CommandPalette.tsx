import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Search, Moon, Sun, ShieldCheck, ArrowRight, X, Cpu, Users, BookOpen } from 'lucide-react';
import { useAuth } from '../../app/AuthContext';
import { useData } from '../../app/DataContext';
import { useTheme } from '../../app/ThemeContext';
import { getNavForRole } from '../layout/navigation';
import type { RouteId } from '../../types/domain';

interface PaletteItem {
  id: string;
  group: string;
  label: string;
  hint?: string;
  icon: typeof Search;
  action: () => void;
}

export function CommandPalette({
  open,
  onClose,
  onNavigate,
}: {
  open: boolean;
  onClose: () => void;
  onNavigate: (r: RouteId) => void;
}) {
  const { user, loginAsRole } = useAuth();
  const { db, providerMode } = useData();
  const { resolvedTheme, setPreference } = useTheme();
  const reduce = useReducedMotion();

  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    if (!open) return;
    const prevActive = document.activeElement as HTMLElement | null;
    setQuery('');
    setActiveIdx(0);
    requestAnimationFrame(() => inputRef.current?.focus());
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      prevActive?.focus?.();
    };
  }, [open]);

  const items = useMemo<PaletteItem[]>(() => {
    if (!user) return [];
    const navItems = getNavForRole(user.role).map((it) => ({
      id: `nav-${it.id}`,
      group: 'Pages',
      label: it.label,
      hint: it.group,
      icon: it.icon,
      action: () => {
        onNavigate(it.id);
        onClose();
      },
    }));

    const quick: PaletteItem[] = [
      {
        id: 'act-theme',
        group: 'Quick Actions',
        label: `Switch to ${resolvedTheme === 'dark' ? 'Light' : 'Dark'} theme`,
        hint: 'Appearance',
        icon: resolvedTheme === 'dark' ? Sun : Moon,
        action: () => {
          setPreference(resolvedTheme === 'dark' ? 'light' : 'dark');
          onClose();
        },
      },
    ];

    if (providerMode === 'demo') {
      quick.push({
        id: 'act-role',
        group: 'Quick Actions',
        label: `Switch demo view to ${user.role === 'admin' ? 'Teacher' : 'Administrator'}`,
        hint: 'Demo Mode',
        icon: ShieldCheck,
        action: () => {
          loginAsRole(user.role === 'admin' ? 'teacher' : 'admin');
          onNavigate('overview');
          onClose();
        },
      });
    }

    const teachers: PaletteItem[] =
      user.role === 'admin'
        ? db.teachers.map((t) => ({
            id: `tch-${t.id}`,
            group: 'Teachers',
            label: t.fullName,
            hint: `${t.employeeCode} · ${t.department}`,
            icon: Users,
            action: () => {
              onNavigate('teachers');
              onClose();
            },
          }))
        : [];

    const devices: PaletteItem[] =
      user.role === 'admin'
        ? db.devices.map((d) => ({
            id: `dev-${d.id}`,
            group: 'Biometric Devices',
            label: d.name,
            hint: `${d.serialNumber} · ${d.location}`,
            icon: Cpu,
            action: () => {
              onNavigate('biometric-devices');
              onClose();
            },
          }))
        : [];

    const students: PaletteItem[] =
      user.role === 'admin'
        ? db.students.slice(0, 20).map((s) => ({
            id: `stu-${s.id}`,
            group: 'Students',
            label: s.fullName,
            hint: `${s.admissionNo} · Roll #${s.rollNo}`,
            icon: BookOpen,
            action: () => {
              onNavigate('students');
              onClose();
            },
          }))
        : [];

    return [...navItems, ...quick, ...teachers, ...devices, ...students];
  }, [user, db, providerMode, resolvedTheme, setPreference, loginAsRole, onNavigate, onClose]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items.slice(0, 16);
    return items
      .filter((it) => it.label.toLowerCase().includes(q) || (it.hint ?? '').toLowerCase().includes(q) || it.group.toLowerCase().includes(q))
      .slice(0, 20);
  }, [items, query]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  useEffect(() => {
    const el = listRef.current?.querySelector(`[data-pal-idx="${activeIdx}"]`);
    el?.scrollIntoView({ block: 'nearest' });
  }, [activeIdx]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-label="Command palette"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 95,
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'center',
            padding: 'min(12vh, 96px) 16px 16px',
          }}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            style={{
              position: 'absolute',
              inset: 0,
              background: 'var(--surface-backdrop)',
              backdropFilter: 'blur(8px)',
              WebkitBackdropFilter: 'blur(8px)',
            }}
          />

          <motion.div
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: reduce ? 0.12 : 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="ca-pop"
            style={{
              position: 'relative',
              width: 'min(580px, 100%)',
              maxHeight: 'min(72dvh, 520px)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              borderRadius: 'var(--radius-xl)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '14px 16px', borderBottom: '1px solid var(--border-subtle)' }}>
              <Search size={18} style={{ color: 'var(--action-soft-ink)', flexShrink: 0 }} aria-hidden="true" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setActiveIdx((i) => Math.min(i + 1, filtered.length - 1));
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setActiveIdx((i) => Math.max(i - 1, 0));
                  } else if (e.key === 'Enter' && filtered[activeIdx]) {
                    e.preventDefault();
                    filtered[activeIdx].action();
                  }
                }}
                placeholder="Search pages, teachers, devices, actions…"
                style={{
                  flex: 1,
                  border: 0,
                  outline: 'none',
                  background: 'transparent',
                  color: 'var(--text-primary)',
                  fontSize: 'var(--fs-md)',
                  fontFamily: 'var(--font-sans)',
                }}
              />
              <button
                type="button"
                onClick={onClose}
                aria-label="Close search"
                className="ca-raised-control"
                style={{ width: 32, height: 32, display: 'grid', placeItems: 'center', cursor: 'pointer' }}
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>

            <div ref={listRef} style={{ flex: 1, overflowY: 'auto', padding: 8, display: 'flex', flexDirection: 'column', gap: 2 }}>
              {filtered.length === 0 ? (
                <div style={{ padding: '28px 16px', textAlign: 'center', fontSize: 'var(--fs-sm)', color: 'var(--text-muted)' }}>
                  No results for "{query}".
                </div>
              ) : (
                filtered.map((it, idx) => {
                  const Icon = it.icon;
                  const active = idx === activeIdx;
                  return (
                    <button
                      key={it.id}
                      data-pal-idx={idx}
                      type="button"
                      onMouseEnter={() => setActiveIdx(idx)}
                      onClick={it.action}
                      className={`ca-menu-item${active ? ' is-active' : ''}`}
                      style={{
                        minHeight: 44,
                        background: active ? 'var(--surface-active)' : undefined,
                        color: active ? 'var(--text-primary)' : undefined,
                      }}
                    >
                      <Icon size={16} style={{ color: active ? 'var(--action-soft-ink)' : 'var(--text-muted)', flexShrink: 0 }} aria-hidden="true" />
                      <span style={{ flex: 1, minWidth: 0 }}>
                        <span style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{it.label}</span>
                        {it.hint && <span style={{ display: 'block', fontSize: '11px', color: 'var(--text-muted)', fontWeight: 400 }}>{it.hint}</span>}
                      </span>
                      <span className="ca-eyebrow" style={{ fontSize: '9.5px', flexShrink: 0 }}>{it.group}</span>
                      {active && <ArrowRight size={14} style={{ color: 'var(--action-soft-ink)', flexShrink: 0 }} aria-hidden="true" />}
                    </button>
                  );
                })
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
