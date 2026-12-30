import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Cpu, Plus, RefreshCw, Upload, Zap, AlertTriangle, Shield } from 'lucide-react';
import { useAuth } from '../../app/AuthContext';
import { useData } from '../../app/DataContext';
import { useToast } from '../../app/ToastContext';
import { classifyEvent } from '../../data/biometricAdapters';
import { DeviceRegistrationSchema } from '../../lib/validation';
import { DEVICE_STATUS_META, formatTimeAgo, todayIso } from '../../lib/format';
import type { BiometricDevice, PunchDirection } from '../../types/domain';
import { Badge, DataTableWrap, Modal, PageHeader } from '../../components/ui/Primitives';
import { SelectDropdown } from '../../components/ui/SelectDropdown';

function buildSampleCsv(): string {
  const day = todayIso();
  return `device_user_id,event_time_utc,direction,method
BIO-1001,${day}T02:25:00Z,in,fingerprint
BIO-1001,${day}T02:25:45Z,in,fingerprint
BIO-1003,${day}T02:32:00Z,in,rfid
BIO-7788,${day}T02:40:00Z,in,face`;
}

export function BiometricDevicesPage() {
  const { user } = useAuth();
  const { db, registerDevice, updateDeviceStatus, ingestPunch, importBiometricCsv, mapDeviceUserToTeacher } = useData();
  const { pushToast } = useToast();

  const [regOpen, setRegOpen] = useState(false);
  const [simOpen, setSimOpen] = useState(false);
  const [csvOpen, setCsvOpen] = useState(false);

  // Registration state
  const [name, setName] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [location, setLocation] = useState('');
  const [hardwareType, setHardwareType] = useState<BiometricDevice['hardwareType']>('fingerprint_terminal');
  const [protocol, setProtocol] = useState<BiometricDevice['protocol']>('demo_simulation');
  const [endpointUrl, setEndpointUrl] = useState('');
  const [regError, setRegError] = useState<string | null>(null);

  // Simulator state
  const [simDeviceId, setSimDeviceId] = useState(db.devices[0]?.id ?? '');
  const [simUserId, setSimUserId] = useState('BIO-1001');
  const [simDirection, setSimDirection] = useState<PunchDirection>('auto');
  const [simSkew, setSimSkew] = useState(0);

  // CSV Import state
  const [csvText, setCsvText] = useState(buildSampleCsv);
  const [csvDeviceId, setCsvDeviceId] = useState(db.devices[0]?.id ?? '');

  // Mapping unmatched IDs
  const [mapTeacherId, setMapTeacherId] = useState(db.teachers.find((t) => !t.deviceUserId)?.id ?? db.teachers[0]?.id ?? '');
  const syncTimersRef = useRef<number[]>([]);

  useEffect(() => {
    const timers = syncTimersRef.current;
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      timers.length = 0;
    };
  }, []);

  // Keep selected device IDs valid after registration or demo reset
  useEffect(() => {
    const fallback = db.devices[0]?.id ?? '';
    if (!db.devices.some((d) => d.id === simDeviceId)) setSimDeviceId(fallback);
    if (!db.devices.some((d) => d.id === csvDeviceId)) setCsvDeviceId(fallback);
  }, [db.devices, simDeviceId, csvDeviceId]);

  const actor = { name: user?.fullName ?? 'Admin', role: user?.role ?? 'admin' };

  const handleRegister = (e: FormEvent) => {
    e.preventDefault();
    setRegError(null);
    const parsed = DeviceRegistrationSchema.safeParse({
      name,
      serialNumber,
      location,
      hardwareType,
      protocol,
      endpointUrl,
      timezone: db.settings.timezone,
    });
    if (!parsed.success) {
      setRegError(parsed.error.issues[0]?.message ?? 'Invalid device details.');
      return;
    }
    const normalizedSerial = parsed.data.serialNumber.trim().toLowerCase();
    if (db.devices.some((d) => d.serialNumber.trim().toLowerCase() === normalizedSerial)) {
      setRegError(`A device with serial number "${parsed.data.serialNumber}" is already registered.`);
      return;
    }
    registerDevice(
      {
        name: parsed.data.name,
        serialNumber: parsed.data.serialNumber,
        location: parsed.data.location,
        hardwareType: parsed.data.hardwareType,
        protocol: parsed.data.protocol,
        endpointUrl: parsed.data.endpointUrl || undefined,
        timezone: parsed.data.timezone,
      },
      actor,
    );
    setRegOpen(false);
    setName('');
    setSerialNumber('');
    setLocation('');
    setEndpointUrl('');
    pushToast({ title: 'Device registered', description: 'Ready for adapter handshake or simulation.', tone: 'success' });
  };

  const handleSimulatePunch = () => {
    const targetDeviceId = simDeviceId || db.devices[0]?.id;
    if (!targetDeviceId) {
      pushToast({ title: 'No biometric devices registered', description: 'Register a device before simulating punches.', tone: 'error' });
      return;
    }
    const ev = ingestPunch(
      {
        deviceId: targetDeviceId,
        deviceUserId: simUserId,
        eventTimeUtc: new Date().toISOString(),
        direction: simDirection,
        verificationMethod: 'simulated',
        clockSkewSeconds: Number.isFinite(simSkew) ? simSkew : 0,
      },
      actor,
    );
    pushToast({
      title: ev.isDuplicate
        ? 'Duplicate punch ignored'
        : ev.isUnmatched
          ? 'Unmatched device ID flagged'
          : 'Biometric punch processed',
      description: ev.processingNote,
      tone: ev.isDuplicate ? 'warning' : ev.isUnmatched ? 'error' : 'success',
    });
    setSimOpen(false);
  };

  const handleCsvImport = () => {
    const targetDeviceId = csvDeviceId || db.devices[0]?.id;
    if (!targetDeviceId) {
      pushToast({ title: 'No biometric devices registered', description: 'Register a device before importing CSV logs.', tone: 'error' });
      return;
    }
    const result = importBiometricCsv(targetDeviceId, csvText, actor);
    pushToast({
      title: 'CSV attendance log imported',
      description: `Matched: ${result.imported} · Duplicates ignored: ${result.duplicates} · Unmatched: ${result.unmatched}`,
      tone: 'success',
    });
    setCsvOpen(false);
  };

  return (
    <div>
      <PageHeader
        title="Biometric Devices"
        subtitle="Extensible hardware adapter console for fingerprint, RFID, and face-recognition terminals. Raw biometric templates are never stored."
        badge={<Badge label="Demo Simulation Mode" tone="accent" />}
        actions={
          <>
            <button type="button" onClick={() => { setCsvText(buildSampleCsv()); setCsvOpen(true); }} className="ca-btn ca-btn-secondary">
              <Upload size={16} aria-hidden="true" />
              <span>Import CSV Log</span>
            </button>
            <button type="button" onClick={() => setSimOpen(true)} className="ca-btn ca-btn-secondary">
              <Zap size={16} aria-hidden="true" />
              <span>Simulate Punch</span>
            </button>
            <button type="button" onClick={() => setRegOpen(true)} className="ca-btn ca-btn-primary">
              <Plus size={16} aria-hidden="true" />
              <span>Register Device</span>
            </button>
          </>
        }
      />

      {/* Privacy Notice */}
      <div
        className="ca-card"
        style={{
          padding: 'var(--space-4)',
          marginBottom: 'var(--space-5)',
          display: 'flex',
          alignItems: 'center',
          gap: 'var(--space-3)',
          background: 'var(--surface-sunken)',
        }}
      >
        <Shield size={18} style={{ color: 'var(--status-success-text)', flexShrink: 0 }} aria-hidden="true" />
        <p style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-secondary)' }}>
          <strong>Privacy-by-design:</strong> Hardware performs identity matching on-device. ChronoAttend ingests only device user IDs, timestamps, direction hints, and verification method enums — never fingerprint or facial templates.
        </p>
      </div>

      {/* Device Cards Grid */}
      <section
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(290px, 100%), 1fr))',
          gap: 'var(--space-4)',
          marginBottom: 'var(--space-6)',
        }}
      >
        {db.devices.map((dev) => {
          const meta = DEVICE_STATUS_META[dev.connectivity];
          return (
            <div key={dev.id} className="ca-card" style={{ padding: 'var(--space-5)', display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                  <span
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 'var(--radius-md)',
                      display: 'grid',
                      placeItems: 'center',
                      background: 'var(--action-soft-bg)',
                      border: '1px solid var(--action-soft-border)',
                      color: 'var(--action-soft-ink)',
                      flexShrink: 0,
                    }}
                  >
                    <Cpu size={18} aria-hidden="true" />
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <h2 style={{ fontSize: 'var(--fs-md)', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{dev.name}</h2>
                    <p className="ca-tabular" style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)' }}>{dev.serialNumber}</p>
                  </div>
                </div>
                <Badge label={meta.label} tone={meta.tone} />
              </div>

              <div className="ca-well" style={{ padding: 'var(--space-3)', fontSize: 'var(--fs-xs)', color: 'var(--text-secondary)', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(115px, 100%), 1fr))', gap: 8 }}>
                <div><span style={{ color: 'var(--text-muted)' }}>Location</span><br /><strong>{dev.location}</strong></div>
                <div><span style={{ color: 'var(--text-muted)' }}>Protocol</span><br /><strong style={{ textTransform: 'capitalize' }}>{dev.protocol.replace('_', ' ')}</strong></div>
                <div className="ca-tabular"><span style={{ color: 'var(--text-muted)' }}>Events</span><br /><strong>{dev.totalEventsReceived.toLocaleString('en-IN')}</strong></div>
                <div className="ca-tabular"><span style={{ color: 'var(--text-muted)' }}>Clock Offset</span><br /><strong>{dev.clockOffsetSeconds}s</strong></div>
              </div>

              {dev.errorMessage && (
                <div style={{ display: 'flex', gap: 6, fontSize: 'var(--fs-xs)', color: 'var(--status-error-text)', background: 'var(--status-error-bg)', padding: 'var(--space-2) var(--space-3)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--status-error-border)' }}>
                  <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
                  <span>{dev.errorMessage}</span>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto', paddingTop: 4 }}>
                <span style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)' }}>
                  Last sync: {dev.lastSyncAt ? formatTimeAgo(dev.lastSyncAt) : 'never'}
                </span>
                <button
                  type="button"
                  disabled={dev.connectivity === 'synchronising'}
                  onClick={() => {
                    updateDeviceStatus(dev.id, 'synchronising', undefined, actor);
                    const timerId = window.setTimeout(() => {
                      updateDeviceStatus(dev.id, dev.protocol === 'demo_simulation' ? 'demo_simulation' : 'connected', undefined, actor);
                      pushToast({ title: `${dev.name} synced`, tone: 'success' });
                    }, 550);
                    syncTimersRef.current.push(timerId);
                  }}
                  className="ca-btn ca-btn-secondary ca-btn-sm"
                >
                  <RefreshCw size={14} aria-hidden="true" />
                  <span>{dev.connectivity === 'synchronising' ? 'Syncing…' : 'Sync now'}</span>
                </button>
              </div>
            </div>
          );
        })}
      </section>

      {/* Immutable Raw Event Stream */}
      <div className="ca-card" style={{ overflow: 'hidden' }}>
        <div style={{ padding: 'var(--space-4) var(--space-5)', borderBottom: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <div>
            <h2 style={{ fontSize: 'var(--fs-lg)', fontWeight: 600 }}>Immutable Attendance Events Log</h2>
            <p style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)' }}>Original hardware events cannot be overwritten or deleted.</p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 230 }}>
            <SelectDropdown
              ariaLabel="Teacher for unmatched ID mapping"
              value={mapTeacherId}
              onChange={setMapTeacherId}
              searchable
              searchPlaceholder="Find teacher…"
              options={db.teachers.map((t) => ({
                value: t.id,
                label: t.fullName,
                hint: t.deviceUserId ? `Currently ${t.deviceUserId}` : 'Unmapped device ID',
              }))}
            />
          </div>
        </div>
        <DataTableWrap>
          <table className="ca-table" style={{ minWidth: 780 }}>
            <thead>
              <tr>
                <th>Local Time</th>
                <th>Device ID</th>
                <th>Method</th>
                <th>Classification</th>
                <th>Processing Note</th>
                <th style={{ textAlign: 'right' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {db.attendanceEvents.slice(0, 30).map((ev) => {
                const cls = classifyEvent(ev);
                const badgeMap = {
                  valid: { label: 'Matched', tone: 'success' as const },
                  duplicate: { label: 'Duplicate ignored', tone: 'warning' as const },
                  unmatched: { label: 'Unmatched ID', tone: 'error' as const },
                  clock_skew: { label: `Clock skew (${ev.clockSkewSeconds}s)`, tone: 'info' as const },
                };
                return (
                  <tr key={ev.id} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td className="ca-tabular" style={{ padding: '11px 16px', fontWeight: 500 }}>
                      {ev.localDate} <span style={{ color: 'var(--text-muted)' }}>{ev.localTime}</span>
                    </td>
                    <td className="ca-tabular" style={{ padding: '11px 16px', fontWeight: 600 }}>{ev.deviceUserId}</td>
                    <td style={{ padding: '11px 16px', textTransform: 'capitalize', color: 'var(--text-secondary)' }}>{ev.verificationMethod.replace('_', ' ')}</td>
                    <td style={{ padding: '11px 16px' }}>
                      <Badge label={badgeMap[cls].label} tone={badgeMap[cls].tone} />
                    </td>
                    <td style={{ padding: '11px 16px', fontSize: 'var(--fs-xs)', color: 'var(--text-secondary)' }}>{ev.processingNote}</td>
                    <td style={{ padding: '11px 16px', textAlign: 'right' }}>
                      {ev.isUnmatched && mapTeacherId ? (
                        <button
                          type="button"
                          onClick={() => {
                            const normalized = ev.deviceUserId.trim().toUpperCase();
                            const existingOwner = db.teachers.find(
                              (t) => t.id !== mapTeacherId && t.deviceUserId?.trim().toUpperCase() === normalized,
                            );
                            if (existingOwner) {
                              pushToast({
                                title: 'Device ID already assigned',
                                description: `${ev.deviceUserId} is already mapped to ${existingOwner.fullName}.`,
                                tone: 'error',
                              });
                              return;
                            }
                            mapDeviceUserToTeacher(mapTeacherId, ev.deviceUserId, actor);
                            pushToast({ title: `Mapped ${ev.deviceUserId}`, description: 'Future punches will match automatically.', tone: 'success' });
                          }}
                          className="ca-btn ca-btn-secondary ca-btn-sm"
                        >
                          Map to selected
                        </button>
                      ) : (
                        <span style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)' }}>Immutable</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </DataTableWrap>
      </div>

      {/* Simulate Punch Modal */}
      <Modal
        open={simOpen}
        onClose={() => setSimOpen(false)}
        title="Simulate biometric punch"
        subtitle="Test valid matching, duplicate suppression (send twice quickly), unmatched IDs, and clock skew correction."
        footer={
          <>
            <button type="button" onClick={() => setSimOpen(false)} className="ca-btn ca-btn-ghost">Cancel</button>
            <button type="button" onClick={handleSimulatePunch} className="ca-btn ca-btn-primary">Send Simulated Punch</button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <div>
            <label htmlFor="sim-dev" className="ca-label">Terminal</label>
            <SelectDropdown
              id="sim-dev"
              value={simDeviceId}
              onChange={setSimDeviceId}
              options={db.devices.map((d) => ({ value: d.id, label: d.name, hint: `${d.serialNumber} · ${d.location}` }))}
            />
          </div>
          <div>
            <label htmlFor="sim-user" className="ca-label">Device user ID (try BIO-1001 or unknown BIO-9999)</label>
            <input id="sim-user" type="text" value={simUserId} onChange={(e) => setSimUserId(e.target.value)} className="ca-input ca-tabular" />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(180px, 100%), 1fr))', gap: 'var(--space-3)' }}>
            <div>
              <label htmlFor="sim-dir" className="ca-label">Direction hint</label>
              <SelectDropdown
                id="sim-dir"
                value={simDirection}
                onChange={(v) => setSimDirection(v as PunchDirection)}
                options={[
                  { value: 'auto', label: 'Auto detect' },
                  { value: 'in', label: 'Check-in' },
                  { value: 'out', label: 'Check-out' },
                ]}
              />
            </div>
            <div>
              <label htmlFor="sim-skew" className="ca-label">Clock skew (seconds)</label>
              <input id="sim-skew" type="number" value={simSkew} onChange={(e) => setSimSkew(Number(e.target.value))} className="ca-input ca-tabular" />
            </div>
          </div>
        </div>
      </Modal>

      {/* Register Device Modal */}
      <Modal
        open={regOpen}
        onClose={() => setRegOpen(false)}
        title="Register biometric device"
        subtitle="Connect via vendor API, webhook push, local gateway, or CSV import."
        footer={
          <>
            <button type="button" onClick={() => setRegOpen(false)} className="ca-btn ca-btn-ghost">Cancel</button>
            <button type="submit" form="reg-dev-form" className="ca-btn ca-btn-primary">Register Device</button>
          </>
        }
      >
        <form id="reg-dev-form" onSubmit={handleRegister} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          <div>
            <label htmlFor="dev-name" className="ca-label">Device name</label>
            <input id="dev-name" type="text" value={name} onChange={(e) => setName(e.target.value)} className="ca-input" placeholder="e.g. Library Staff Terminal" />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(180px, 100%), 1fr))', gap: 'var(--space-3)' }}>
            <div>
              <label htmlFor="dev-sn" className="ca-label">Serial number</label>
              <input id="dev-sn" type="text" value={serialNumber} onChange={(e) => setSerialNumber(e.target.value)} className="ca-input ca-tabular" placeholder="ZK-FP900-3100" />
            </div>
            <div>
              <label htmlFor="dev-loc" className="ca-label">Location</label>
              <input id="dev-loc" type="text" value={location} onChange={(e) => setLocation(e.target.value)} className="ca-input" placeholder="Block C Lobby" />
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(180px, 100%), 1fr))', gap: 'var(--space-3)' }}>
            <div>
              <label htmlFor="dev-type" className="ca-label">Hardware type</label>
              <SelectDropdown
                id="dev-type"
                value={hardwareType}
                onChange={(v) => setHardwareType(v as BiometricDevice['hardwareType'])}
                options={[
                  { value: 'fingerprint_terminal', label: 'Fingerprint terminal' },
                  { value: 'rfid_reader', label: 'RFID reader' },
                  { value: 'face_recognition', label: 'Face recognition' },
                  { value: 'hybrid_biometric', label: 'Hybrid biometric' },
                  { value: 'gateway_bridge', label: 'Local gateway bridge' },
                ]}
              />
            </div>
            <div>
              <label htmlFor="dev-proto" className="ca-label">Protocol adapter</label>
              <SelectDropdown
                id="dev-proto"
                value={protocol}
                onChange={(v) => setProtocol(v as BiometricDevice['protocol'])}
                options={[
                  { value: 'demo_simulation', label: 'Demo simulation' },
                  { value: 'http_webhook', label: 'HTTP webhook push' },
                  { value: 'vendor_api', label: 'Vendor REST API' },
                  { value: 'local_gateway', label: 'Local network gateway' },
                  { value: 'vendor_sdk', label: 'Vendor SDK bridge' },
                  { value: 'csv_import', label: 'CSV log import' },
                ]}
              />
            </div>
          </div>
          <div>
            <label htmlFor="dev-url" className="ca-label">Endpoint URL (optional)</label>
            <input id="dev-url" type="url" value={endpointUrl} onChange={(e) => setEndpointUrl(e.target.value)} className="ca-input" placeholder="https://..." />
          </div>
          {regError && <p role="alert" style={{ fontSize: 'var(--fs-xs)', color: 'var(--status-error-text)' }}>{regError}</p>}
        </form>
      </Modal>

      {/* CSV Import Modal */}
      <Modal
        open={csvOpen}
        onClose={() => setCsvOpen(false)}
        title="Import biometric CSV log"
        subtitle="Paste vendor CSV rows (device_user_id, event_time_utc, direction, method). Duplicate punches and unmatched IDs are automatically flagged."
        footer={
          <>
            <button type="button" onClick={() => setCsvOpen(false)} className="ca-btn ca-btn-ghost">Cancel</button>
            <button type="button" onClick={handleCsvImport} className="ca-btn ca-btn-primary">Import & Process</button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          <div>
            <label htmlFor="csv-dev" className="ca-label">Target terminal</label>
            <SelectDropdown
              id="csv-dev"
              value={csvDeviceId}
              onChange={setCsvDeviceId}
              options={db.devices.map((d) => ({ value: d.id, label: d.name, hint: d.location }))}
            />
          </div>
          <div>
            <label htmlFor="csv-data" className="ca-label">CSV payload</label>
            <textarea
              id="csv-data"
              rows={6}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              className="ca-input ca-tabular"
              style={{ fontFamily: 'ui-monospace, monospace', fontSize: '12px', paddingTop: 10, paddingBottom: 10, minHeight: 140 }}
            />
          </div>
        </div>
      </Modal>
    </div>
  );
}
