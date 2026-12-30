import { useEffect, useRef, useState, type FormEvent } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ShieldCheck, GraduationCap, Sun, Moon, Monitor, ArrowRight, AlertCircle, Lock } from 'lucide-react';
import { useAuth } from '../../app/AuthContext';
import { useTheme } from '../../app/ThemeContext';
import { useData } from '../../app/DataContext';
import { LoginSchema } from '../../lib/validation';
import { ChronoLogo } from '../../components/layout/Logo';
import { MaskedHeading } from '../../components/motion/MotionPrimitives';
import { Badge } from '../../components/ui/Primitives';

export function LoginScreen({ onAuthenticated }: { onAuthenticated: () => void }) {
  const { loginAsRole, loginWithEmail, loginWithGoogleDemo } = useAuth();
  const { preference, setPreference } = useTheme();
  const { providerMode, db } = useData();
  const reduce = useReducedMotion();

  const [email, setEmail] = useState('principal@meridian.edu');
  const [password, setPassword] = useState('demo1234');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const submitTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (submitTimerRef.current !== null) window.clearTimeout(submitTimerRef.current);
    };
  }, []);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsed = LoginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Enter valid credentials.');
      return;
    }
    setSubmitting(true);
    if (submitTimerRef.current !== null) window.clearTimeout(submitTimerRef.current);
    submitTimerRef.current = window.setTimeout(() => {
      submitTimerRef.current = null;
      const res = loginWithEmail(parsed.data.email, parsed.data.password);
      setSubmitting(false);
      if (!res.ok) {
        setError(res.message ?? 'Sign-in failed.');
        return;
      }
      onAuthenticated();
    }, 180);
  };

  const quickEnter = (role: 'admin' | 'teacher') => {
    loginAsRole(role);
    onAuthenticated();
  };

  return (
    <div
      style={{
        position: 'relative',
        minHeight: '100dvh',
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1fr)',
        background: 'var(--surface-canvas)',
        overflowX: 'clip',
      }}
    >
      <div className="ca-aurora-stage" aria-hidden="true" />

      {/* Top minimal chrome */}
      <div
        style={{
          position: 'relative',
          zIndex: 2,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 'var(--space-3)',
          padding: 'var(--space-5) var(--gutter)',
          maxWidth: 1280,
          width: '100%',
          marginInline: 'auto',
        }}
      >
        <ChronoLogo />
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
          {providerMode === 'demo' && <Badge label="Demo Mode Ready" tone="accent" />}
          <div className="ca-theme-group" role="group" aria-label="Theme preference">
            {([
              { id: 'light' as const, label: 'Light theme', icon: Sun },
              { id: 'dark' as const, label: 'Dark theme', icon: Moon },
              { id: 'system' as const, label: 'System theme', icon: Monitor },
            ]).map((t) => {
              const Icon = t.icon;
              const active = preference === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setPreference(t.id)}
                  aria-label={t.label}
                  aria-pressed={active}
                  className={`ca-theme-btn${active ? ' is-active' : ''}`}
                >
                  <Icon size={14} aria-hidden="true" />
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Centered Two-Column Responsive Layout */}
      <main
        style={{
          position: 'relative',
          zIndex: 2,
          flex: 1,
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(340px, 100%), 1fr))',
          alignItems: 'center',
          gap: 'var(--space-10)',
          maxWidth: 1120,
          width: '100%',
          marginInline: 'auto',
          padding: 'var(--space-6) var(--gutter) var(--space-12)',
        }}
      >
        {/* Left: Product Positioning */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
          <MaskedHeading
            text="Attendance operations, built for daily precision."
            as="h1"
            style={{
              fontSize: 'var(--fs-3xl)',
              fontWeight: 600,
              lineHeight: 1.08,
              color: 'var(--text-hero)',
              maxWidth: '18ch',
            }}
          />
          <p style={{ fontSize: 'var(--fs-md)', color: 'var(--text-secondary)', maxWidth: '48ch', lineHeight: 1.6 }}>
            Manage teacher punches, classroom roll calls, leave approvals, and biometric device sync from one calm workspace designed for every staff member at {db.settings.schoolName}.
          </p>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(108px, 100%), 1fr))',
              gap: 'var(--space-3)',
              marginTop: 'var(--space-2)',
            }}
          >
            <div className="ca-card" style={{ padding: 'var(--space-4)' }}>
              <div className="ca-display ca-tabular" style={{ fontSize: 'var(--fs-xl)', fontWeight: 600, color: 'var(--text-hero)' }}>
                {db.teachers.filter((t) => t.approvalStatus === 'approved').length}
              </div>
              <div style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)', marginTop: 2 }}>Approved teachers</div>
            </div>
            <div className="ca-card" style={{ padding: 'var(--space-4)' }}>
              <div className="ca-display ca-tabular" style={{ fontSize: 'var(--fs-xl)', fontWeight: 600, color: 'var(--text-hero)' }}>
                {db.students.length}
              </div>
              <div style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)', marginTop: 2 }}>Enrolled students</div>
            </div>
            <div className="ca-card" style={{ padding: 'var(--space-4)' }}>
              <div className="ca-display ca-tabular" style={{ fontSize: 'var(--fs-xl)', fontWeight: 600, color: 'var(--text-hero)' }}>
                {db.devices.length}
              </div>
              <div style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)', marginTop: 2 }}>Biometric terminals</div>
            </div>
          </div>
        </div>

        {/* Right: Frosted Glass Sign-In Panel (Chrono-Campus .login-shell) */}
        <motion.div
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduce ? 0.16 : 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="ca-pop"
          style={{
            padding: 'var(--space-6)',
            borderRadius: 'var(--radius-xl)',
          }}
        >
          <div style={{ marginBottom: 'var(--space-5)' }}>
            <h2 style={{ fontSize: 'var(--fs-xl)', fontWeight: 600 }}>Sign in to ChronoAttend</h2>
            <p style={{ marginTop: 6, fontSize: 'var(--fs-sm)', color: 'var(--text-secondary)' }}>
              No self-assigned admin access. Accounts require administrator approval.
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
            <div>
              <label htmlFor="login-email" className="ca-label">Email address</label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="ca-input"
                placeholder="name@school.edu"
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'login-error' : undefined}
              />
            </div>

            <div>
              <label htmlFor="login-password" className="ca-label">Password</label>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="ca-input"
                placeholder="Enter your password"
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'login-error' : undefined}
              />
            </div>

            {error && (
              <div
                id="login-error"
                role="alert"
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 8,
                  padding: 'var(--space-3)',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--status-error-bg)',
                  border: '1px solid var(--status-error-border)',
                  color: 'var(--status-error-text)',
                  fontSize: 'var(--fs-xs)',
                }}
              >
                <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <button type="submit" disabled={submitting} className="ca-btn ca-btn-primary ca-btn-lg" style={{ width: '100%' }}>
              <span>{submitting ? 'Signing in…' : 'Sign in'}</span>
              <ArrowRight size={17} aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => {
                loginWithGoogleDemo('admin');
                onAuthenticated();
              }}
              className="ca-btn ca-btn-secondary ca-btn-md"
              style={{ width: '100%', minHeight: 44 }}
            >
              <Lock size={15} aria-hidden="true" />
              <span>Continue with Google (Demo Admin)</span>
            </button>
          </form>

          {/* Instant Demo Role Selection */}
          <div style={{ marginTop: 'var(--space-6)', paddingTop: 'var(--space-5)', borderTop: '1px solid var(--border-subtle)' }}>
            <p style={{ fontSize: 'var(--fs-xs)', fontWeight: 600, color: 'var(--text-muted)', marginBottom: 'var(--space-3)' }}>
              Explore interactive demo workspace
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 'var(--space-2)' }}>
              <button
                type="button"
                onClick={() => quickEnter('admin')}
                className="ca-raised-control"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: 'var(--space-3)',
                  cursor: 'pointer',
                  fontSize: 'var(--fs-sm)',
                  fontWeight: 600,
                }}
              >
                <ShieldCheck size={17} style={{ color: 'var(--action-soft-ink)' }} aria-hidden="true" />
                <span>Administrator</span>
              </button>
              <button
                type="button"
                onClick={() => quickEnter('teacher')}
                className="ca-raised-control"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: 'var(--space-3)',
                  cursor: 'pointer',
                  fontSize: 'var(--fs-sm)',
                  fontWeight: 600,
                }}
              >
                <GraduationCap size={17} style={{ color: 'var(--status-info-text)' }} aria-hidden="true" />
                <span>Teacher</span>
              </button>
            </div>
          </div>
        </motion.div>
      </main>
    </div>
  );
}
