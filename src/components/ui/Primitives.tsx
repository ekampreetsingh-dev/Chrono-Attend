import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { X, type LucideIcon } from 'lucide-react';
import type { BadgeTone } from '../../lib/format';
import { AnimatedCounter, MaskedHeading } from '../motion/MotionPrimitives';

export function Badge({ label, tone = 'neutral' }: { label: string; tone?: BadgeTone }) {
  return (
    <span className={`ca-badge ca-badge-${tone}`}>
      <span className="ca-badge-dot" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

interface KpiCardProps {
  label: string;
  value: number;
  suffix?: string;
  decimals?: number;
  subtitle?: string;
  icon: LucideIcon;
  tone?: 'default' | 'accent' | 'success' | 'warning' | 'error' | 'info';
  onClick?: () => void;
}

const KPI_ICON_STYLES: Record<NonNullable<KpiCardProps['tone']>, { bg: string; fg: string; border: string }> = {
  default: { bg: 'var(--surface-sunken)', fg: 'var(--text-primary)', border: 'var(--border-default)' },
  accent: { bg: 'var(--action-soft-bg)', fg: 'var(--action-soft-ink)', border: 'var(--action-soft-border)' },
  success: { bg: 'var(--status-success-bg)', fg: 'var(--status-success-text)', border: 'var(--status-success-border)' },
  warning: { bg: 'var(--status-warning-bg)', fg: 'var(--status-warning-text)', border: 'var(--status-warning-border)' },
  error: { bg: 'var(--status-error-bg)', fg: 'var(--status-error-text)', border: 'var(--status-error-border)' },
  info: { bg: 'var(--status-info-bg)', fg: 'var(--status-info-text)', border: 'var(--status-info-border)' },
};

export function KpiCard({
  label,
  value,
  suffix = '',
  decimals = 0,
  subtitle,
  icon: Icon,
  tone = 'default',
  onClick,
}: KpiCardProps) {
  const iconStyle = KPI_ICON_STYLES[tone];
  const interactive = Boolean(onClick);
  const content = (
    <>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 'var(--space-3)' }}>
        <span style={{ fontSize: 'var(--fs-sm)', fontWeight: 500, color: 'var(--text-secondary)' }}>{label}</span>
        <span
          aria-hidden="true"
          style={{
            width: 36,
            height: 36,
            borderRadius: 'var(--radius-md)',
            display: 'grid',
            placeItems: 'center',
            background: iconStyle.bg,
            color: iconStyle.fg,
            border: `1px solid ${iconStyle.border}`,
            flexShrink: 0,
          }}
        >
          <Icon size={18} strokeWidth={1.85} />
        </span>
      </div>
      <div style={{ marginTop: 'var(--space-3)', display: 'flex', alignItems: 'baseline', gap: 'var(--space-2)' }}>
        <AnimatedCounter
          value={value}
          suffix={suffix}
          decimals={decimals}
          className="ca-display"
          style={{ fontSize: 'var(--fs-kpi)', fontWeight: 600, color: 'var(--text-hero)', lineHeight: 1.05 }}
        />
      </div>
      {subtitle && (
        <p style={{ marginTop: 'var(--space-2)', fontSize: 'var(--fs-xs)', color: 'var(--text-muted)' }}>
          {subtitle}
        </p>
      )}
    </>
  );

  if (interactive) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="ca-card ca-card-interactive"
        style={{
          padding: 'var(--space-5)',
          textAlign: 'left',
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}
      >
        {content}
      </button>
    );
  }

  return (
    <div
      className="ca-card"
      style={{
        padding: 'var(--space-5)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
    >
      {content}
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
  badge,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  badge?: ReactNode;
}) {
  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'flex-end',
        justifyContent: 'space-between',
        gap: 'var(--space-4)',
        marginBottom: 'var(--space-6)',
      }}
    >
      <div style={{ minWidth: 0, flex: '1 1 280px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
          <MaskedHeading
            text={title}
            as="h1"
            style={{ fontSize: 'var(--fs-2xl)', fontWeight: 600, color: 'var(--text-hero)' }}
          />
          {badge}
        </div>
        {subtitle && (
          <p
            style={{
              marginTop: 'var(--space-2)',
              fontSize: 'var(--fs-base)',
              color: 'var(--text-secondary)',
              maxWidth: '68ch',
            }}
          >
            {subtitle}
          </p>
        )}
      </div>
      {actions && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
          {actions}
        </div>
      )}
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  body,
  action,
}: {
  icon: LucideIcon;
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div
      className="ca-well"
      style={{
        padding: 'var(--space-10) var(--space-6)',
        textAlign: 'center',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 'var(--space-3)',
      }}
    >
      <div
        style={{
          width: 48,
          height: 48,
          borderRadius: 'var(--radius-lg)',
          display: 'grid',
          placeItems: 'center',
          background: 'var(--surface-raised)',
          border: '1px solid var(--border-default)',
          color: 'var(--text-muted)',
        }}
      >
        <Icon size={22} aria-hidden="true" />
      </div>
      <h3 style={{ fontSize: 'var(--fs-lg)', fontWeight: 600 }}>{title}</h3>
      <p style={{ fontSize: 'var(--fs-sm)', color: 'var(--text-secondary)', maxWidth: '46ch' }}>{body}</p>
      {action && <div style={{ marginTop: 'var(--space-2)' }}>{action}</div>}
    </div>
  );
}

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  width?: number;
}

export function Modal({ open, onClose, title, subtitle, children, footer, width = 540 }: ModalProps) {
  const reduce = useReducedMotion();
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const prevActive = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeBtnRef.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseRef.current();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement as HTMLElement | null;
        if (e.shiftKey) {
          if (active === first || !dialogRef.current.contains(active)) {
            e.preventDefault();
            last.focus();
          }
        } else if (active === last || !dialogRef.current.contains(active)) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      prevActive?.focus?.();
    };
  }, [open]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-label={title}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 'var(--z-modal)',
            display: 'grid',
            placeItems: 'center',
            padding: 'var(--space-4)',
          }}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            style={{
              position: 'absolute',
              inset: 0,
              background: 'var(--surface-backdrop)',
              backdropFilter: 'blur(4px)',
              WebkitBackdropFilter: 'blur(4px)',
            }}
          />
          <motion.div
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.97 }}
            transition={{ duration: reduce ? 0.14 : 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="ca-pop"
            style={{
              position: 'relative',
              width: `min(${width}px, 100%)`,
              maxHeight: 'min(90dvh, 760px)',
              display: 'flex',
              flexDirection: 'column',
              borderRadius: 'var(--radius-xl)',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                gap: 'var(--space-3)',
                padding: 'var(--space-5) var(--space-6)',
                borderBottom: '1px solid var(--border-subtle)',
              }}
            >
              <div>
                <h2 style={{ fontSize: 'var(--fs-lg)', fontWeight: 600 }}>{title}</h2>
                {subtitle && (
                  <p style={{ marginTop: 4, fontSize: 'var(--fs-sm)', color: 'var(--text-secondary)' }}>
                    {subtitle}
                  </p>
                )}
              </div>
              <button
                ref={closeBtnRef}
                type="button"
                onClick={onClose}
                aria-label="Close dialog"
                className="ca-raised-control"
                style={{ width: 34, height: 34, display: 'grid', placeItems: 'center', cursor: 'pointer', flexShrink: 0 }}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
            <div style={{ padding: 'var(--space-5) var(--space-6)', overflowY: 'auto', flex: 1 }}>
              {children}
            </div>
            {footer && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'flex-end',
                  gap: 'var(--space-2)',
                  padding: 'var(--space-4) var(--space-6)',
                  borderTop: '1px solid var(--border-subtle)',
                  background: 'var(--surface-sunken)',
                }}
              >
                {footer}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

export function DataTableWrap({ children }: { children: ReactNode }) {
  return <div className="ca-table-wrap">{children}</div>;
}
