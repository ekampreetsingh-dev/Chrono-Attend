import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Bell, CalendarDays, ChevronDown, LogOut, Monitor, Moon, Search, Settings, ShieldCheck, Sun, User } from 'lucide-react';
import { useAuth } from '../../app/AuthContext';
import { useData } from '../../app/DataContext';
import { useTheme } from '../../app/ThemeContext';
import type { RouteId } from '../../types/domain';
import { ChronoLogo } from './Logo';

export function PortalTopbar({
  onNavigate,
  onOpenPalette,
  unreadCount,
  isMobile,
}: {
  onNavigate: (r: RouteId) => void;
  onOpenPalette: () => void;
  unreadCount: number;
  isMobile: boolean;
}) {
  const { user, logout, loginAsRole } = useAuth();
  const { db, providerMode } = useData();
  const { preference, setPreference } = useTheme();
  const reduce = useReducedMotion();

  const [menuOpen, setMenuOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState({ top: 0, right: 16 });

  const mac = typeof navigator !== 'undefined' && /Mac|iPod|iPhone|iPad/i.test(navigator.platform || navigator.userAgent || '');

  useEffect(() => {
    if (!menuOpen) return;
    let rafId = 0;
    const place = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      if (rect.width === 0 && rect.height === 0) {
        setMenuOpen(false);
        return;
      }
      setCoords({ top: rect.bottom + 8, right: Math.max(12, window.innerWidth - rect.right) });
    };
    const onScrollOrResize = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        place();
      });
    };
    place();
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (triggerRef.current?.contains(t) || popRef.current?.contains(t)) return;
      setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setMenuOpen(false);
        triggerRef.current?.focus();
      }
    };
    window.addEventListener('resize', onScrollOrResize, { passive: true });
    window.addEventListener('scroll', onScrollOrResize, { passive: true, capture: true });
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onScrollOrResize);
      window.removeEventListener('scroll', onScrollOrResize, { capture: true });
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  if (!user) return null;
  const firstName = user.fullName.split(/\s+/)[0] || (user.role === 'admin' ? 'Admin' : 'Teacher');

  return (
    <div className="ca-portal-topbar ca-no-print">
      {isMobile ? (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', gap: 10 }}>
          <ChronoLogo />
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button
              type="button"
              onClick={onOpenPalette}
              aria-label="Search ChronoAttend"
              className="ca-raised-control"
              style={{ width: 40, height: 40, display: 'grid', placeItems: 'center', cursor: 'pointer' }}
            >
              <Search size={17} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('notifications')}
              aria-label={`${unreadCount} unread notifications`}
              className="ca-raised-control"
              style={{ position: 'relative', width: 40, height: 40, display: 'grid', placeItems: 'center', cursor: 'pointer' }}
            >
              <Bell size={17} aria-hidden="true" />
              {unreadCount > 0 && <span className="ca-notif-count">{unreadCount > 9 ? '9+' : unreadCount}</span>}
            </button>
          </div>
        </div>
      ) : (
        <>
          <button
            type="button"
            onClick={onOpenPalette}
            className="ca-search-pill"
            aria-label="Search ChronoAttend"
            aria-haspopup="dialog"
          >
            <Search size={15} aria-hidden="true" />
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              Search pages, teachers, devices…
            </span>
            <kbd className="ca-search-kbd">{mac ? '⌘K' : 'Ctrl K'}</kbd>
          </button>

          <div className="ca-topbar-actions">
            <button
              type="button"
              onClick={() => onNavigate(user.role === 'admin' ? 'settings' : 'my-classes')}
              className="ca-session-pill"
              title="Academic year & attendance settings"
            >
              <CalendarDays size={16} style={{ color: 'var(--action-soft-ink)' }} aria-hidden="true" />
              <span style={{ textAlign: 'left', lineHeight: 1.15 }}>
                <small style={{ display: 'block', fontSize: '9.5px', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--text-muted)' }}>
                  Academic Session
                </small>
                <strong className="ca-tabular" style={{ fontSize: 'var(--fs-xs)', fontWeight: 700 }}>
                  {db.settings.academicYear}
                </strong>
              </span>
            </button>

            <span className="ca-top-divider" aria-hidden="true" />

            <button
              type="button"
              onClick={() => onNavigate('notifications')}
              aria-label={`${unreadCount} unread notifications`}
              className="ca-raised-control"
              style={{ position: 'relative', width: 42, height: 42, display: 'grid', placeItems: 'center', cursor: 'pointer' }}
            >
              <Bell size={18} aria-hidden="true" />
              {unreadCount > 0 && <span className="ca-notif-count">{unreadCount > 9 ? '9+' : unreadCount}</span>}
            </button>

            <button
              ref={triggerRef}
              type="button"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((o) => !o)}
              className="ca-session-pill"
              style={{ paddingInline: '12px 14px' }}
            >
              <User size={15} style={{ color: 'var(--action-soft-ink)' }} aria-hidden="true" />
              <span style={{ fontSize: 'var(--fs-xs)', fontWeight: 700, maxWidth: 110, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {firstName}
              </span>
              <ChevronDown
                size={14}
                style={{
                  color: 'var(--text-muted)',
                  transform: menuOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                  transition: 'transform 160ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
                aria-hidden="true"
              />
            </button>
          </div>
        </>
      )}

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {menuOpen && (
              <div
                ref={popRef}
                role="menu"
                style={{
                  position: 'fixed',
                  top: coords.top,
                  right: coords.right,
                  width: 244,
                  zIndex: 'var(--z-pop)',
                }}
              >
                <motion.div
                  initial={reduce ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={reduce ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.97 }}
                  transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                  className="ca-pop"
                  style={{ padding: 6 }}
                >
                  <div className="ca-eyebrow" style={{ padding: '6px 10px 8px', fontSize: '10px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {user.email}
                  </div>
                  <button
                    type="button"
                    role="menuitem"
                    className="ca-menu-item"
                    onClick={() => { setMenuOpen(false); onNavigate(user.role === 'admin' ? 'settings' : 'profile'); }}
                  >
                    <Settings size={15} aria-hidden="true" />
                    <span>{user.role === 'admin' ? 'School branding & settings' : 'Profile & settings'}</span>
                  </button>
                  {providerMode === 'demo' && (
                    <button
                      type="button"
                      role="menuitem"
                      className="ca-menu-item"
                      onClick={() => {
                        setMenuOpen(false);
                        loginAsRole(user.role === 'admin' ? 'teacher' : 'admin');
                        onNavigate('overview');
                      }}
                    >
                      <ShieldCheck size={15} aria-hidden="true" />
                      <span>Switch to {user.role === 'admin' ? 'Teacher' : 'Admin'} view</span>
                    </button>
                  )}
                  <div style={{ height: 1, background: 'var(--border-subtle)', margin: '5px 8px' }} />
                  <button type="button" role="menuitem" className={`ca-menu-item${preference === 'light' ? ' is-selected' : ''}`} onClick={() => { setPreference('light'); setMenuOpen(false); }}>
                    <Sun size={15} aria-hidden="true" />
                    <span>Light appearance</span>
                  </button>
                  <button type="button" role="menuitem" className={`ca-menu-item${preference === 'system' ? ' is-selected' : ''}`} onClick={() => { setPreference('system'); setMenuOpen(false); }}>
                    <Monitor size={15} aria-hidden="true" />
                    <span>Follow device appearance</span>
                  </button>
                  <button type="button" role="menuitem" className={`ca-menu-item${preference === 'dark' ? ' is-selected' : ''}`} onClick={() => { setPreference('dark'); setMenuOpen(false); }}>
                    <Moon size={15} aria-hidden="true" />
                    <span>Dark appearance</span>
                  </button>
                  <div style={{ height: 1, background: 'var(--border-subtle)', margin: '5px 8px' }} />
                  <button
                    type="button"
                    role="menuitem"
                    className="ca-menu-item"
                    style={{ color: 'var(--status-error-text)' }}
                    onClick={() => { setMenuOpen(false); logout(); }}
                  >
                    <LogOut size={15} aria-hidden="true" />
                    <span>Sign out</span>
                  </button>
                </motion.div>
              </div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </div>
  );
}
