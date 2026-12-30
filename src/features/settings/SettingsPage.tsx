import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Sun, Moon, Monitor, RotateCcw, Save, Database, Upload, Trash2, Zap, Sparkles, Gauge } from 'lucide-react';
import { useAuth } from '../../app/AuthContext';
import { useData } from '../../app/DataContext';
import { useTheme } from '../../app/ThemeContext';
import { useToast } from '../../app/ToastContext';
import type { EffectsMode, ThemePreference } from '../../types/domain';
import { Badge, PageHeader } from '../../components/ui/Primitives';
import { ChronoMark } from '../../components/layout/Logo';

const MAX_LOGO_BYTES = 512 * 1024; // 512 KB cap for crisp icons & safe localStorage persistence

export function SettingsPage({ profileOnly = false }: { profileOnly?: boolean }) {
  const { user } = useAuth();
  const { db, providerMode, storageWarning, updateSettings, updateProfileLocal, resetDemo } = useData();
  const { preference, setPreference, effectsMode, resolvedEffects, setEffectsMode } = useTheme();
  const { pushToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');

  const [schoolName, setSchoolName] = useState(db.settings.schoolName);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [graceMinutes, setGraceMinutes] = useState(db.settings.graceMinutes);
  const [duplicateWindow, setDuplicateWindow] = useState(db.settings.duplicatePunchWindowMinutes);
  const [workStart, setWorkStart] = useState(db.settings.workStartTime);
  const [workEnd, setWorkEnd] = useState(db.settings.workEndTime);
  const [allowHalfDay, setAllowHalfDay] = useState(db.settings.allowHalfDayStudentAttendance);

  const actor = { name: user?.fullName ?? 'Admin', role: user?.role ?? 'admin' };

  const handleSaveProfile = (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    updateProfileLocal(user.id, { fullName: fullName.trim() || user.fullName, phone: phone.trim() });
    pushToast({ title: 'Profile updated', tone: 'success' });
  };

  const handleSaveBranding = (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const trimmed = schoolName.trim();
    if (trimmed.length < 2) {
      pushToast({ title: 'Enter a valid school name', tone: 'error' });
      return;
    }
    updateSettings({ schoolName: trimmed }, actor);
    pushToast({ title: 'School branding saved', description: `Display name updated to "${trimmed}".`, tone: 'success' });
  };

  const handleLogoUpload = (e: ChangeEvent<HTMLInputElement>) => {
    setLogoError(null);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const nameLower = file.name.toLowerCase();
    const isPngOrIco =
      nameLower.endsWith('.png') ||
      nameLower.endsWith('.ico') ||
      file.type === 'image/png' ||
      file.type === 'image/x-icon' ||
      file.type === 'image/vnd.microsoft.icon';

    if (!isPngOrIco) {
      setLogoError('Only .png or .ico logo files are supported.');
      return;
    }

    if (file.size > MAX_LOGO_BYTES) {
      setLogoError('Logo file must be 512 KB or smaller so it loads instantly on every device.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result.startsWith('data:image/')) {
        setLogoError('Could not read image data from this file.');
        return;
      }
      updateSettings({ schoolLogoUrl: result }, actor);
      pushToast({ title: 'School logo updated', description: 'Applied to navigation bar, login screen, and browser tab icon.', tone: 'success' });
    };
    reader.onerror = () => setLogoError('Failed to read logo file.');
    reader.readAsDataURL(file);
  };

  const handleRemoveLogo = () => {
    updateSettings({ schoolLogoUrl: undefined }, actor);
    setLogoError(null);
    pushToast({ title: 'Restored default logo', tone: 'info' });
  };

  const handleSaveSchool = (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    updateSettings(
      {
        graceMinutes: Math.max(0, Number(graceMinutes)),
        duplicatePunchWindowMinutes: Math.max(1, Number(duplicateWindow)),
        workStartTime: workStart,
        workEndTime: workEnd,
        allowHalfDayStudentAttendance: allowHalfDay,
      },
      actor,
    );
    pushToast({ title: 'Attendance rules saved', description: 'Changes logged in Audit Logs.', tone: 'success' });
  };

  const themeOptions: Array<{ id: ThemePreference; label: string; desc: string; icon: typeof Sun }> = [
    { id: 'light', label: 'Light Theme', desc: 'Crisp slate canvas with soft warm wave backdrop', icon: Sun },
    { id: 'dark', label: 'Dark Theme', desc: 'Layered obsidian surfaces with tactile controls', icon: Moon },
    { id: 'system', label: 'Match System', desc: 'Follow OS appearance automatically', icon: Monitor },
  ];

  const effectsOptions: Array<{ id: EffectsMode; label: string; desc: string; icon: typeof Gauge }> = [
    { id: 'auto', label: 'Auto (Recommended)', desc: `Detects hardware automatically (active: ${resolvedEffects})`, icon: Gauge },
    { id: 'full', label: 'Full Glass', desc: 'Translucent blur chrome & neomorphic depth', icon: Sparkles },
    { id: 'lite', label: 'Lite Fast', desc: 'Zero blur filters for low-end laptops & budget phones', icon: Zap },
  ];

  return (
    <div>
      <PageHeader
        title={profileOnly ? 'Profile & Settings' : 'Settings'}
        subtitle={
          profileOnly
            ? 'Manage your contact details, theme appearance, and visual performance mode.'
            : 'Customize school name & logo (.png / .ico), attendance policies, appearance, and device performance.'
        }
        badge={<Badge label={providerMode === 'demo' ? 'Local Demo Store' : 'Supabase Live'} tone={providerMode === 'demo' ? 'accent' : 'success'} />}
      />

      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
        {storageWarning && (
          <div
            role="alert"
            className="ca-card"
            style={{
              padding: 'var(--space-3) var(--space-4)',
              borderColor: 'var(--status-warning-border)',
              background: 'var(--status-warning-bg)',
              color: 'var(--status-warning-text)',
              fontSize: 'var(--fs-xs)',
              fontWeight: 600,
            }}
          >
            Browser storage quota is full. Recent changes (such as a large logo) may not persist after refreshing — try a smaller .png/.ico file or reset demo data.
          </div>
        )}
        {/* School Branding: Name + .png / .ico Logo Upload */}
        {!profileOnly && user?.role === 'admin' && (
          <form onSubmit={handleSaveBranding} className="ca-card" style={{ padding: 'var(--space-5)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, marginBottom: 'var(--space-4)' }}>
              <div>
                <h2 style={{ fontSize: 'var(--fs-lg)', fontWeight: 700 }}>School Branding</h2>
                <p style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-secondary)', marginTop: 4 }}>
                  Updates the navigation rail, mobile bar, sign-in screen, browser tab title, and favicon immediately.
                </p>
              </div>
              <Badge label="PNG / ICO · max 512 KB" tone="info" />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(260px, 100%), 1fr))', gap: 'var(--space-5)', alignItems: 'start' }}>
              {/* Logo Upload & Live Preview */}
              <div className="ca-well" style={{ padding: 'var(--space-4)', display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
                <div
                  style={{
                    width: 64,
                    height: 64,
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border-default)',
                    background: 'var(--surface-raised)',
                    display: 'grid',
                    placeItems: 'center',
                    padding: 6,
                    flexShrink: 0,
                  }}
                >
                  {db.settings.schoolLogoUrl ? (
                    <img
                      src={db.settings.schoolLogoUrl}
                      alt={db.settings.schoolName}
                      style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                    />
                  ) : (
                    <ChronoMark size={48} />
                  )}
                </div>

                <div style={{ flex: 1, minWidth: 160 }}>
                  <p style={{ fontSize: 'var(--fs-sm)', fontWeight: 700, color: 'var(--text-primary)' }}>
                    School Logo
                  </p>
                  <p style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)', marginTop: 2 }}>
                    Upload a square <code>.png</code> or <code>.ico</code> file.
                  </p>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".png,.ico,image/png,image/x-icon,image/vnd.microsoft.icon"
                      onChange={handleLogoUpload}
                      style={{ display: 'none' }}
                      aria-label="Upload school logo (.png or .ico)"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="ca-btn ca-btn-secondary ca-btn-sm"
                    >
                      <Upload size={14} aria-hidden="true" />
                      <span>Upload Logo</span>
                    </button>
                    {db.settings.schoolLogoUrl && (
                      <button type="button" onClick={handleRemoveLogo} className="ca-btn ca-btn-ghost ca-btn-sm" style={{ color: 'var(--status-error-text)' }}>
                        <Trash2 size={14} aria-hidden="true" />
                        <span>Reset</span>
                      </button>
                    )}
                  </div>
                  {logoError && (
                    <p role="alert" style={{ fontSize: 'var(--fs-2xs)', color: 'var(--status-error-text)', marginTop: 8, fontWeight: 600 }}>
                      {logoError}
                    </p>
                  )}
                </div>
              </div>

              {/* School Name Input */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div>
                  <label htmlFor="set-school-brand" className="ca-label">School name</label>
                  <input
                    id="set-school-brand"
                    className="ca-input"
                    value={schoolName}
                    onChange={(e) => setSchoolName(e.target.value)}
                    placeholder="Enter your school name…"
                    maxLength={80}
                  />
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button type="submit" className="ca-btn ca-btn-primary">
                    <Save size={15} aria-hidden="true" />
                    <span>Save School Name</span>
                  </button>
                </div>
              </div>
            </div>
          </form>
        )}

        {/* Appearance Theme Switcher */}
        <section className="ca-card" style={{ padding: 'var(--space-5)' }}>
          <h2 style={{ fontSize: 'var(--fs-lg)', fontWeight: 700, marginBottom: 'var(--space-1)' }}>Appearance</h2>
          <p style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-secondary)', marginBottom: 'var(--space-4)' }}>
            Both themes share identical layout, pill geometry, typography, and WCAG contrast standards.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(210px, 100%), 1fr))', gap: 'var(--space-3)' }}>
            {themeOptions.map((opt) => {
              const Icon = opt.icon;
              const active = preference === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPreference(opt.id)}
                  aria-pressed={active}
                  className="ca-raised-control"
                  style={{
                    padding: 'var(--space-4)',
                    borderRadius: 'var(--radius-md)',
                    textAlign: 'left',
                    cursor: 'pointer',
                    borderColor: active ? 'var(--action-primary)' : 'var(--border-default)',
                    background: active ? 'var(--action-soft-bg)' : 'var(--surface-card)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <Icon size={17} style={{ color: active ? 'var(--action-soft-ink)' : 'var(--text-secondary)' }} aria-hidden="true" />
                    <span style={{ fontSize: 'var(--fs-sm)', fontWeight: 700 }}>{opt.label}</span>
                  </div>
                  <p style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)', marginTop: 6 }}>{opt.desc}</p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Device Performance / Effects Mode */}
        <section className="ca-card" style={{ padding: 'var(--space-5)' }}>
          <h2 style={{ fontSize: 'var(--fs-lg)', fontWeight: 700, marginBottom: 'var(--space-1)' }}>Performance & Visual Effects</h2>
          <p style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-secondary)', marginBottom: 'var(--space-4)' }}>
            Switch to <strong>Lite Fast</strong> on older laptops or budget phones to disable backdrop blur passes for smooth 60 FPS scrolling.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(210px, 100%), 1fr))', gap: 'var(--space-3)' }}>
            {effectsOptions.map((opt) => {
              const Icon = opt.icon;
              const active = effectsMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setEffectsMode(opt.id)}
                  aria-pressed={active}
                  className="ca-raised-control"
                  style={{
                    padding: 'var(--space-4)',
                    borderRadius: 'var(--radius-md)',
                    textAlign: 'left',
                    cursor: 'pointer',
                    borderColor: active ? 'var(--action-primary)' : 'var(--border-default)',
                    background: active ? 'var(--action-soft-bg)' : 'var(--surface-card)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <Icon size={17} style={{ color: active ? 'var(--action-soft-ink)' : 'var(--text-secondary)' }} aria-hidden="true" />
                    <span style={{ fontSize: 'var(--fs-sm)', fontWeight: 700 }}>{opt.label}</span>
                  </div>
                  <p style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)', marginTop: 6 }}>{opt.desc}</p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Profile Form */}
        <form onSubmit={handleSaveProfile} className="ca-card" style={{ padding: 'var(--space-5)' }}>
          <h2 style={{ fontSize: 'var(--fs-lg)', fontWeight: 700, marginBottom: 'var(--space-4)' }}>Account Profile</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(240px, 100%), 1fr))', gap: 'var(--space-4)' }}>
            <div>
              <label htmlFor="prof-name" className="ca-label">Full name</label>
              <input id="prof-name" className="ca-input" value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </div>
            <div>
              <label htmlFor="prof-phone" className="ca-label">Phone number</label>
              <input id="prof-phone" className="ca-input" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
          </div>
          <div style={{ marginTop: 'var(--space-4)', display: 'flex', justifyContent: 'flex-end' }}>
            <button type="submit" className="ca-btn ca-btn-secondary">
              <Save size={15} aria-hidden="true" />
              <span>Save Profile</span>
            </button>
          </div>
        </form>

        {/* School Policy Settings (Admin only) */}
        {!profileOnly && user?.role === 'admin' && (
          <form onSubmit={handleSaveSchool} className="ca-card" style={{ padding: 'var(--space-5)' }}>
            <h2 style={{ fontSize: 'var(--fs-lg)', fontWeight: 700, marginBottom: 'var(--space-4)' }}>Attendance & Punch Rules</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(200px, 100%), 1fr))', gap: 'var(--space-4)' }}>
              <div>
                <label htmlFor="set-start" className="ca-label">Default shift start</label>
                <input id="set-start" type="time" className="ca-input ca-tabular" value={workStart} onChange={(e) => setWorkStart(e.target.value)} />
              </div>
              <div>
                <label htmlFor="set-end" className="ca-label">Default shift end</label>
                <input id="set-end" type="time" className="ca-input ca-tabular" value={workEnd} onChange={(e) => setWorkEnd(e.target.value)} />
              </div>
              <div>
                <label htmlFor="set-grace" className="ca-label">Late grace (minutes)</label>
                <input id="set-grace" type="number" min={0} max={60} className="ca-input ca-tabular" value={graceMinutes} onChange={(e) => setGraceMinutes(Number(e.target.value))} />
              </div>
              <div>
                <label htmlFor="set-dup" className="ca-label">Duplicate punch window (min)</label>
                <input id="set-dup" type="number" min={1} max={30} className="ca-input ca-tabular" value={duplicateWindow} onChange={(e) => setDuplicateWindow(Number(e.target.value))} />
              </div>
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 'var(--space-4)', fontSize: 'var(--fs-sm)', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={allowHalfDay}
                onChange={(e) => setAllowHalfDay(e.target.checked)}
                style={{ width: 17, height: 17, accentColor: 'var(--action-primary)' }}
              />
              <span>Allow teachers to mark Half-day status for students</span>
            </label>
            <div style={{ marginTop: 'var(--space-5)', display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" className="ca-btn ca-btn-primary">
                <Save size={15} aria-hidden="true" />
                <span>Save Attendance Rules</span>
              </button>
            </div>
          </form>
        )}

        {/* Demo Mode & Reset */}
        {!profileOnly && user?.role === 'admin' && (
          <section className="ca-card" style={{ padding: 'var(--space-5)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 'var(--space-4)' }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, maxWidth: '58ch' }}>
              <Database size={20} style={{ color: 'var(--action-soft-ink)', flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
              <div>
                <h2 style={{ fontSize: 'var(--fs-md)', fontWeight: 700 }}>Demo Persistence & Supabase Migration</h2>
                <p style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-secondary)', marginTop: 4 }}>
                  All changes including your school name & logo persist locally in browser storage. Apply <code>supabase/migrations/001_init.sql</code> when connecting live Supabase.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                resetDemo();
                setSchoolName('Meridian Senior Secondary School');
                setGraceMinutes(10);
                setDuplicateWindow(2);
                setWorkStart('08:00');
                setWorkEnd('14:30');
                setAllowHalfDay(true);
                setFullName(user?.fullName ?? '');
                setPhone(user?.phone ?? '');
                setLogoError(null);
                pushToast({ title: 'Demo data reset', description: 'Restored original seed dataset.', tone: 'info' });
              }}
              className="ca-btn ca-btn-danger"
            >
              <RotateCcw size={15} aria-hidden="true" />
              <span>Reset Demo Data</span>
            </button>
          </section>
        )}
      </div>
    </div>
  );
}
