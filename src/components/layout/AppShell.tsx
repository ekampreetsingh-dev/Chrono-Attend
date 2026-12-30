import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import type { RouteId } from '../../types/domain';
import { useAuth } from '../../app/AuthContext';
import { useData } from '../../app/DataContext';
import { useTheme } from '../../app/ThemeContext';
import { ChronoLogo } from './Logo';
import { PortalTopbar } from './PortalTopbar';
import { CommandPalette } from './CommandPalette';
import {
  ADMIN_CATEGORIES,
  categoryForAdminRoute,
  getMobilePrimaryTabs,
  getNavForRole,
  LogOut,
  MoreHorizontal,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Sun,
  X,
  ShieldCheck,
} from './navigation';

gsap.registerPlugin(useGSAP);

interface AppShellProps {
  activeRoute: RouteId;
  onNavigate: (route: RouteId) => void;
  children: ReactNode;
}

const RAIL_STORAGE_KEY = 'chronoattend_rail_collapsed';

export function AppShell({ activeRoute, onNavigate, children }: AppShellProps) {
  const { user, logout, loginAsRole } = useAuth();
  const { db, providerMode } = useData();
  const { resolvedTheme, setPreference } = useTheme();
  const reduce = useReducedMotion();

  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(RAIL_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [moreOpen, setMoreOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [adminCategoryId, setAdminCategoryId] = useState<'ops' | 'infra' | 'people' | 'config'>(() =>
    categoryForAdminRoute(activeRoute),
  );

  // Exact Chrono-Campus breakpoint contract:
  // < 1024px (phone + tablet): floating liquid-glass bottom pill bar + floating neon More menu
  // >= 1024px (desktop): stationary floating rounded glass rail + topbar-free main scroller
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
  );

  const mainRef = useRef<HTMLElement>(null);
  const bottomNavRef = useRef<HTMLElement>(null);
  const lensRef = useRef<HTMLSpanElement>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const lensInitRef = useRef(false);
  const moreRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const sync = () => {
      setIsDesktop(mq.matches);
      if (mq.matches) setMoreOpen(false);
    };
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  // Global Ctrl+K / Cmd+K shortcut for Command Palette
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((open) => !open);
      } else if (e.key === 'Escape' && moreOpen && !paletteOpen) {
        const openDialogs = document.querySelectorAll('[role="dialog"]');
        if (openDialogs.length <= 1) {
          setMoreOpen(false);
          tabRefs.current[4]?.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [moreOpen, paletteOpen]);

  // Move focus into Mobile More sheet when opened & trap Tab inside it
  useEffect(() => {
    if (!moreOpen || isDesktop) return;
    const sheet = moreRef.current;
    if (!sheet) return;
    const firstBtn = sheet.querySelector<HTMLElement>('button:not([disabled])');
    firstBtn?.focus();
    const onTab = (e: KeyboardEvent) => {
      if (e.key !== 'Tab' || paletteOpen) return;
      const focusables = sheet.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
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
    };
    document.addEventListener('keydown', onTab);
    return () => document.removeEventListener('keydown', onTab);
  }, [moreOpen, isDesktop, paletteOpen]);

  // Sync admin category pill to active route & scroll content to top on route change
  useEffect(() => {
    if (user?.role === 'admin') {
      setAdminCategoryId(categoryForAdminRoute(activeRoute));
    }
    setMoreOpen(false);
    mainRef.current?.scrollTo({ top: 0 });
  }, [activeRoute, user?.role]);

  const role = user?.role ?? 'teacher';
  const allNavItems = useMemo(() => getNavForRole(role), [role]);
  const mobileTabs = useMemo(() => getMobilePrimaryTabs(role), [role]);

  const activeMobileIdx = useMemo(() => {
    if (moreOpen) return 4;
    const found = mobileTabs.findIndex((t) => t.id === activeRoute);
    return found >= 0 ? found : 4;
  }, [activeRoute, mobileTabs, moreOpen]);

  // Chrono-Campus GSAP elastic convex liquid-glass lens indicator on mobile bottom bar
  const placeLens = useCallback((idx: number, instant = false) => {
    const lens = lensRef.current;
    const el = tabRefs.current[idx];
    if (!lens || !el || el.offsetWidth === 0) return;

    const nextLeft = el.offsetLeft;
    const nextWidth = el.offsetWidth;

    if (instant || !lensInitRef.current) {
      lensInitRef.current = true;
      gsap.set(lens, { x: nextLeft, width: nextWidth, autoAlpha: 1, scaleX: 1, scaleY: 1 });
      return;
    }

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) {
      gsap.to(lens, { x: nextLeft, width: nextWidth, autoAlpha: 1, duration: 0.14, ease: 'power2.out', overwrite: 'auto' });
      return;
    }

    const tl = gsap.timeline({ defaults: { overwrite: 'auto' } });
    tl.to(lens, { x: nextLeft, width: nextWidth, duration: 0.46, ease: 'elastic.out(1, 0.72)' }, 0)
      .to(lens, { scaleX: 1.2, scaleY: 0.82, duration: 0.12, ease: 'power2.out' }, 0)
      .to(lens, { scaleX: 1, scaleY: 1, duration: 0.34, ease: 'elastic.out(1.15, 0.5)' }, 0.12);
  }, []);

  useGSAP(
    () => {
      if (!isDesktop) {
        placeLens(activeMobileIdx, !lensInitRef.current);
      } else {
        lensInitRef.current = false;
      }
    },
    { scope: bottomNavRef, dependencies: [activeMobileIdx, isDesktop, placeLens] },
  );

  useEffect(() => {
    const nav = bottomNavRef.current;
    if (isDesktop || !nav || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => placeLens(activeMobileIdx, true));
    ro.observe(nav);
    return () => ro.disconnect();
  }, [isDesktop, activeMobileIdx, placeLens]);

  // GSAP stagger entrance inside floating More menu
  useGSAP(
    () => {
      if (!moreOpen || !moreRef.current) return;
      const rows = moreRef.current.querySelectorAll('.ca-more-glass-item');
      if (!rows.length) return;
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from(rows, {
          y: 10,
          autoAlpha: 0,
          duration: 0.22,
          stagger: { amount: 0.12, from: 'start' },
          ease: 'power3.out',
          clearProps: 'transform,opacity,visibility',
        });
      });
    },
    { scope: moreRef, dependencies: [moreOpen] },
  );

  if (!user) return null;

  const badgeCounts = {
    pendingLeaves: db.leaves.filter((l) => l.status === 'pending').length,
    unreadNotifications: db.notifications.filter(
      (n) => !n.read && (n.recipientRole === 'all' || n.recipientRole === user.role),
    ).length,
    deviceIssues: db.devices.filter((d) => d.connectivity === 'error' || d.connectivity === 'disconnected').length,
  };

  const activeCategory = ADMIN_CATEGORIES.find((c) => c.id === adminCategoryId) ?? ADMIN_CATEGORIES[0];

  const groupedAll = allNavItems.reduce<Array<{ group: string; hideLabel?: boolean; items: typeof allNavItems }>>((acc, item) => {
    const existing = acc.find((g) => g.group === item.group);
    if (existing) existing.items.push(item);
    else acc.push({ group: item.group, items: [item] });
    return acc;
  }, []);

  const railGroups =
    user.role === 'admin' && !collapsed
      ? [{ group: activeCategory.label, hideLabel: true, items: activeCategory.items }]
      : groupedAll;

  const toggleCollapsed = () => {
    setCollapsed((c) => {
      const next = !c;
      try {
        window.localStorage.setItem(RAIL_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage error
      }
      return next;
    });
  };

  const handleNavClick = (id: RouteId) => {
    onNavigate(id);
    setMoreOpen(false);
  };

  const toggleDarkLight = () => {
    setPreference(resolvedTheme === 'dark' ? 'light' : 'dark');
  };

  const renderDesktopRail = () => (
    <aside
      className="ca-sidebar-glass ca-no-print"
      aria-label="Primary navigation"
      style={{
        position: 'relative',
        zIndex: 'var(--z-sidebar)',
        width: collapsed ? 'var(--sidebar-w-collapsed)' : 'var(--sidebar-w)',
        flexShrink: 0,
        height: 'calc(100dvh - 20px)',
        margin: '10px 0 10px 10px',
        borderRadius: 'var(--radius-rail)',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Top School Brand Header */}
      <div
        style={{
          height: 62,
          paddingInline: collapsed ? 10 : 14,
          display: 'flex',
          alignItems: 'center',
          justifyContent: collapsed ? 'center' : 'space-between',
          gap: 8,
          borderBottom: '1px solid var(--border-subtle)',
          flexShrink: 0,
        }}
      >
        <ChronoLogo compact={collapsed} />
        {!collapsed && (
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-label="Collapse sidebar"
            className="ca-btn ca-btn-ghost ca-btn-sm"
            style={{ width: 32, minWidth: 32, paddingInline: 0, minHeight: 32 }}
          >
            <PanelLeftClose size={16} aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Expand button when collapsed */}
      {collapsed && (
        <div style={{ display: 'flex', justifyContent: 'center', paddingBlock: 8, borderBottom: '1px solid var(--border-subtle)', flexShrink: 0 }}>
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-label="Expand sidebar"
            className="ca-btn ca-btn-ghost ca-btn-sm"
            style={{ width: 36, minWidth: 36, paddingInline: 0 }}
          >
            <PanelLeftOpen size={16} aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Chrono-Campus 4-Segment Admin Category Switcher */}
      {user.role === 'admin' && !collapsed && (
        <div className="ca-admin-cat-bar" role="group" aria-label="Navigation categories">
          {ADMIN_CATEGORIES.map((cat) => {
            const active = adminCategoryId === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                aria-label={cat.label}
                aria-pressed={active}
                title={cat.label}
                onClick={() => setAdminCategoryId(cat.id)}
                className={`ca-admin-cat-seg${active ? ' is-active' : ''}`}
              >
                <span>{cat.pillLabel}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Navigation Links */}
      <nav
        aria-label={`${user.role} navigation`}
        className="ca-rail-nav-scroll"
        style={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          overflowX: 'hidden',
          padding: collapsed ? '12px 10px' : '10px 12px 12px',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
      >
        {railGroups.map(({ group, hideLabel, items }) => (
          <div key={group} style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            {!collapsed && !hideLabel && (
              <div className="ca-eyebrow" style={{ fontSize: '10px', padding: '0 12px 2px', letterSpacing: '0.12em' }}>
                {group}
              </div>
            )}
            {items.map((item) => {
              const Icon = item.icon;
              const isActive = activeRoute === item.id;
              const count = item.badgeKey ? badgeCounts[item.badgeKey] : 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  title={collapsed ? item.label : undefined}
                  style={{
                    position: 'relative',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: collapsed ? 'center' : 'flex-start',
                    gap: 11,
                    minHeight: 40,
                    paddingInline: collapsed ? 0 : 12,
                    borderRadius: 'var(--radius-pill)',
                    border: '1px solid transparent',
                    background: 'transparent',
                    color: isActive ? 'var(--action-primary-ink)' : 'var(--text-secondary)',
                    fontFamily: 'var(--font-display)',
                    fontWeight: isActive ? 700 : 600,
                    fontSize: 'var(--fs-xs)',
                    cursor: 'pointer',
                    textAlign: 'left',
                    width: '100%',
                    transition: 'color var(--dur-fast) var(--ease-glass)',
                  }}
                >
                  {isActive && (
                    <motion.span
                      layoutId="activeNavDesktop"
                      transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 430, damping: 34 }}
                      style={{
                        position: 'absolute',
                        inset: 0,
                        borderRadius: 'var(--radius-pill)',
                        background: 'var(--action-primary)',
                        boxShadow: 'var(--glow-brand)',
                        zIndex: 0,
                      }}
                    />
                  )}
                  <Icon size={17} strokeWidth={isActive ? 2.2 : 1.85} style={{ position: 'relative', zIndex: 1, flexShrink: 0 }} aria-hidden="true" />
                  {!collapsed && (
                    <>
                      <span style={{ position: 'relative', zIndex: 1, flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {item.label}
                      </span>
                      {count > 0 && (
                        <span
                          className="ca-tabular"
                          style={{
                            position: 'relative',
                            zIndex: 1,
                            minWidth: 20,
                            height: 19,
                            paddingInline: 6,
                            borderRadius: 'var(--radius-pill)',
                            background: isActive ? 'color-mix(in srgb, var(--action-primary-ink) 22%, transparent)' : 'var(--action-primary)',
                            color: 'var(--action-primary-ink)',
                            fontSize: '11px',
                            fontWeight: 800,
                            display: 'inline-grid',
                            placeItems: 'center',
                          }}
                        >
                          {count}
                        </span>
                      )}
                    </>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Chrono-Campus Footer */}
      <div
        style={{
          padding: collapsed ? '10px 8px' : '12px',
          borderTop: '1px solid var(--border-subtle)',
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
          flexShrink: 0,
        }}
      >
        {!collapsed ? (
          <button
            type="button"
            role="switch"
            aria-label="Dark mode"
            aria-checked={resolvedTheme === 'dark'}
            onClick={toggleDarkLight}
            className="ca-theme-switch"
          >
            {resolvedTheme === 'dark' ? (
              <Moon size={16} style={{ color: 'var(--action-soft-ink)' }} aria-hidden="true" />
            ) : (
              <Sun size={16} style={{ color: 'var(--action-soft-ink)' }} aria-hidden="true" />
            )}
            <span>{resolvedTheme === 'dark' ? 'Dark Mode' : 'Light Mode'}</span>
            <span className={`ca-theme-track${resolvedTheme === 'dark' ? ' is-dark' : ''}`} aria-hidden="true">
              <span className="ca-theme-knob" />
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={toggleDarkLight}
            aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} mode`}
            className="ca-raised-control"
            style={{ width: 42, height: 42, marginInline: 'auto', display: 'grid', placeItems: 'center', cursor: 'pointer' }}
          >
            {resolvedTheme === 'dark' ? <Moon size={16} aria-hidden="true" /> : <Sun size={16} aria-hidden="true" />}
          </button>
        )}

        {providerMode === 'demo' && !collapsed && (
          <span className="ca-badge ca-badge-warning" style={{ width: '100%', justifyContent: 'center' }}>
            <span className="ca-badge-dot" aria-hidden="true" />
            <span>Demo data</span>
          </span>
        )}
      </div>
    </aside>
  );

  return (
    <div style={{ position: 'relative', display: 'flex', height: '100dvh', overflow: 'hidden', background: 'var(--surface-canvas)' }}>
      <a href="#main-content" className="ca-skip-link">
        Skip to main content
      </a>

      {/* Fixed Translucent Wave Backdrop */}
      <div className="ca-aurora-stage" aria-hidden="true" />

      {/* Desktop Stationary Floating Rounded Glass Rail */}
      {isDesktop && renderDesktopRail()}

      {/* Topbar-Free Content Column — single scroller contains PortalTopbar */}
      <main
        ref={mainRef}
        id="main-content"
        tabIndex={-1}
        style={{
          position: 'relative',
          zIndex: 'var(--z-base)',
          flex: 1,
          minWidth: 0,
          minHeight: 0,
          height: '100dvh',
          overflowY: 'auto',
          overflowX: 'hidden',
          padding: 'var(--gutter)',
          paddingTop: isDesktop ? '18px' : '14px',
          paddingBottom: 'var(--space-12)',
        }}
      >
        <div style={{ maxWidth: 'var(--max-content-w)', marginInline: 'auto', width: '100%' }}>
          <PortalTopbar
            onNavigate={handleNavClick}
            onOpenPalette={() => setPaletteOpen(true)}
            unreadCount={badgeCounts.unreadNotifications}
            isMobile={!isDesktop}
          />
          {children}
        </div>
      </main>

      {/* Mobile & Tablet (< 1024px) Floating Neon-Edged MoreContextMenu */}
      <AnimatePresence>
        {!isDesktop && moreOpen && (
          <div style={{ position: 'fixed', inset: 0, zIndex: 55, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', paddingBottom: 'calc(76px + env(safe-area-inset-bottom))' }}>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={() => setMoreOpen(false)}
              style={{
                position: 'fixed',
                inset: 0,
                background: 'var(--surface-backdrop)',
                backdropFilter: 'blur(8px)',
                WebkitBackdropFilter: 'blur(8px)',
                zIndex: -1,
              }}
            />
            <motion.div
              ref={moreRef}
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.96 }}
              transition={{ duration: reduce ? 0.12 : 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="ca-more-glass-menu"
              role="dialog"
              aria-modal="true"
              aria-label="All navigation options"
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 16px 8px' }}>
                <span className="ca-eyebrow">Menu</span>
                <button
                  type="button"
                  onClick={() => setMoreOpen(false)}
                  aria-label="Close menu"
                  className="ca-raised-control"
                  style={{ width: 32, height: 32, display: 'grid', placeItems: 'center', cursor: 'pointer' }}
                >
                  <X size={15} aria-hidden="true" />
                </button>
              </div>

              <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '4px 12px 12px', display: 'flex', flexDirection: 'column', gap: 12 }}>
                {groupedAll.map((g) => (
                  <div key={g.group}>
                    <p className="ca-eyebrow" style={{ fontSize: '9.5px', padding: '0 10px 4px', letterSpacing: '0.12em' }}>
                      {g.group}
                    </p>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      {g.items.map((it) => {
                        const Icon = it.icon;
                        const active = activeRoute === it.id;
                        const count = it.badgeKey ? badgeCounts[it.badgeKey] : 0;
                        return (
                          <button
                            key={it.id}
                            type="button"
                            className={`ca-more-glass-item${active ? ' is-active' : ''}`}
                            onClick={() => handleNavClick(it.id)}
                          >
                            <Icon size={16} aria-hidden="true" />
                            <span style={{ flex: 1 }}>{it.label}</span>
                            {count > 0 && <span className="ca-badge ca-badge-accent">{count}</span>}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}

                <div style={{ paddingTop: 10, borderTop: '1px solid var(--border-subtle)', display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <p className="ca-eyebrow" style={{ fontSize: '9.5px', padding: '0 10px 4px', letterSpacing: '0.12em' }}>Quick Controls</p>
                  <button type="button" role="switch" aria-checked={resolvedTheme === 'dark'} className="ca-more-glass-item" onClick={toggleDarkLight}>
                    {resolvedTheme === 'dark' ? <Moon size={16} aria-hidden="true" /> : <Sun size={16} aria-hidden="true" />}
                    <span style={{ flex: 1 }}>{resolvedTheme === 'dark' ? 'Dark mode' : 'Light mode'}</span>
                    <span className={`ca-theme-track${resolvedTheme === 'dark' ? ' is-dark' : ''}`} aria-hidden="true">
                      <span className="ca-theme-knob" />
                    </span>
                  </button>
                  {providerMode === 'demo' && (
                    <button
                      type="button"
                      className="ca-more-glass-item"
                      onClick={() => {
                        loginAsRole(user.role === 'admin' ? 'teacher' : 'admin');
                        handleNavClick('overview');
                      }}
                    >
                      <ShieldCheck size={16} aria-hidden="true" />
                      <span style={{ flex: 1 }}>Switch to {user.role === 'admin' ? 'Teacher' : 'Admin'} view</span>
                    </button>
                  )}
                  <button
                    type="button"
                    className="ca-more-glass-item"
                    style={{ color: 'var(--status-error-text)' }}
                    onClick={() => { setMoreOpen(false); logout(); }}
                  >
                    <LogOut size={16} aria-hidden="true" />
                    <span style={{ flex: 1 }}>Sign out</span>
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Mobile & Tablet (< 1024px) Floating Liquid-Glass Bottom Navbar */}
      {!isDesktop && (
        <nav ref={bottomNavRef} className="ca-bottombar ca-no-print" aria-label="Primary mobile navigation">
          <span
            ref={lensRef}
            className="ca-bottombar-liquid-indicator"
            style={{ opacity: 0, willChange: 'transform' }}
            aria-hidden="true"
          />

          {mobileTabs.map((tab, idx) => {
            const Icon = tab.icon;
            const isActive = !moreOpen && activeRoute === tab.id;
            const count = tab.badgeKey ? badgeCounts[tab.badgeKey] : 0;
            return (
              <button
                key={tab.id}
                ref={(node) => { tabRefs.current[idx] = node; }}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => handleNavClick(tab.id)}
                className={`ca-bottombar-item${isActive ? ' is-active' : ''}`}
              >
                {count > 0 && <span className="ca-bottombar-badge">{count > 9 ? '9+' : count}</span>}
                <Icon size={18} style={{ position: 'relative', zIndex: 1 }} aria-hidden="true" />
                <span style={{ position: 'relative', zIndex: 1, maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {tab.shortLabel ?? tab.label}
                </span>
              </button>
            );
          })}

          <button
            ref={(node) => { tabRefs.current[4] = node; }}
            type="button"
            aria-haspopup="dialog"
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen((o) => !o)}
            className={`ca-bottombar-item${moreOpen ? ' is-active' : ''}`}
          >
            <MoreHorizontal size={18} style={{ position: 'relative', zIndex: 1 }} aria-hidden="true" />
            <span style={{ position: 'relative', zIndex: 1 }}>More</span>
          </button>
        </nav>
      )}

      {/* Global Command Palette (Ctrl+K / Cmd+K) */}
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} onNavigate={handleNavClick} />
    </div>
  );
}
