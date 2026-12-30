import type {
  AttendanceEvent,
  BiometricDevice,
  PunchDirection,
  PunchVerificationMethod,
} from '../types/domain';

export interface NormalizedPunchPayload {
  deviceUserId: string;
  eventTimeUtc: string;
  direction: PunchDirection;
  verificationMethod: PunchVerificationMethod;
  clockSkewSeconds?: number;
}

export interface AdapterHealthResult {
  ok: boolean;
  latencyMs: number;
  message: string;
  clockOffsetSeconds: number;
}

/**
 * Extensible hardware adapter contract.
 * Never stores raw fingerprint or face templates — only minimum attendance event fields.
 */
export interface BiometricAdapter {
  readonly protocol: BiometricDevice['protocol'];
  verifyConnection(device: BiometricDevice): Promise<AdapterHealthResult>;
  pullEvents(device: BiometricDevice, sinceIso?: string): Promise<NormalizedPunchPayload[]>;
  parseCsvLog(csvText: string): NormalizedPunchPayload[];
}

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

export function parseBiometricCsvLog(csvText: string): NormalizedPunchPayload[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];

  const firstLower = lines[0].toLowerCase();
  const hasHeader = firstLower.includes('user') || firstLower.includes('time') || firstLower.includes('device');
  const startIdx = hasHeader ? 1 : 0;

  const payloads: NormalizedPunchPayload[] = [];
  for (let i = startIdx; i < lines.length; i += 1) {
    const cols = splitCsvLine(lines[i]);
    if (cols.length < 2) continue;
    const deviceUserId = cols[0];
    const rawTime = cols[1];
    const parsedTime = Date.parse(rawTime);
    if (!deviceUserId || Number.isNaN(parsedTime)) continue;
    const dirRaw = (cols[2] ?? 'auto').toLowerCase();
    const direction: PunchDirection =
      dirRaw === 'in' || dirRaw === 'out' ? dirRaw : 'auto';
    const methodRaw = (cols[3] ?? 'manual_import').toLowerCase();
    const validMethods: PunchVerificationMethod[] = [
      'fingerprint',
      'rfid',
      'face',
      'pin',
      'manual_import',
      'simulated',
    ];
    const verificationMethod: PunchVerificationMethod = validMethods.includes(
      methodRaw as PunchVerificationMethod,
    )
      ? (methodRaw as PunchVerificationMethod)
      : 'manual_import';

    payloads.push({
      deviceUserId,
      eventTimeUtc: new Date(parsedTime).toISOString(),
      direction,
      verificationMethod,
    });
  }
  return payloads;
}

export class DemoSimulatorAdapter implements BiometricAdapter {
  readonly protocol = 'demo_simulation' as const;

  async verifyConnection(device: BiometricDevice): Promise<AdapterHealthResult> {
    return {
      ok: device.connectivity !== 'error' && device.connectivity !== 'disconnected',
      latencyMs: 18,
      message:
        device.connectivity === 'error'
          ? device.errorMessage ?? 'Simulated handshake failure.'
          : 'Demo simulator active — ready for synthetic punches.',
      clockOffsetSeconds: device.clockOffsetSeconds,
    };
  }

  async pullEvents(): Promise<NormalizedPunchPayload[]> {
    return [];
  }

  parseCsvLog(csvText: string): NormalizedPunchPayload[] {
    return parseBiometricCsvLog(csvText);
  }
}

export class WebhookPushAdapter implements BiometricAdapter {
  readonly protocol = 'http_webhook' as const;

  async verifyConnection(device: BiometricDevice): Promise<AdapterHealthResult> {
    return {
      ok: Boolean(device.endpointUrl),
      latencyMs: 42,
      message: device.endpointUrl
        ? `Webhook ingress configured at ${device.endpointUrl} (signature verified server-side).`
        : 'Missing HTTPS webhook endpoint URL.',
      clockOffsetSeconds: device.clockOffsetSeconds,
    };
  }

  async pullEvents(): Promise<NormalizedPunchPayload[]> {
    // Push-based protocol: events arrive at Supabase Edge Function /functions/v1/biometric-ingest
    return [];
  }

  parseCsvLog(csvText: string): NormalizedPunchPayload[] {
    return parseBiometricCsvLog(csvText);
  }
}

export class VendorRestAdapter implements BiometricAdapter {
  readonly protocol = 'vendor_api' as const;

  async verifyConnection(device: BiometricDevice): Promise<AdapterHealthResult> {
    return {
      ok: Boolean(device.endpointUrl),
      latencyMs: 95,
      message: 'Ready to connect via server-side Supabase Edge Function proxy (vendor keys stay server-only).',
      clockOffsetSeconds: device.clockOffsetSeconds,
    };
  }

  async pullEvents(): Promise<NormalizedPunchPayload[]> {
    return [];
  }

  parseCsvLog(csvText: string): NormalizedPunchPayload[] {
    return parseBiometricCsvLog(csvText);
  }
}

export class CsvImportAdapter implements BiometricAdapter {
  readonly protocol = 'csv_import' as const;

  async verifyConnection(): Promise<AdapterHealthResult> {
    return {
      ok: true,
      latencyMs: 0,
      message: 'Offline CSV log import adapter ready.',
      clockOffsetSeconds: 0,
    };
  }

  async pullEvents(): Promise<NormalizedPunchPayload[]> {
    return [];
  }

  parseCsvLog(csvText: string): NormalizedPunchPayload[] {
    return parseBiometricCsvLog(csvText);
  }
}

export function getAdapterForProtocol(protocol: BiometricDevice['protocol']): BiometricAdapter {
  switch (protocol) {
    case 'http_webhook':
      return new WebhookPushAdapter();
    case 'vendor_api':
    case 'local_gateway':
    case 'vendor_sdk':
      return new VendorRestAdapter();
    case 'csv_import':
      return new CsvImportAdapter();
    default:
      return new DemoSimulatorAdapter();
  }
}

export type EventClassification = 'valid' | 'duplicate' | 'unmatched' | 'clock_skew';

export function classifyEvent(ev: AttendanceEvent): EventClassification {
  if (ev.isDuplicate) return 'duplicate';
  if (ev.isUnmatched) return 'unmatched';
  if (Math.abs(ev.clockSkewSeconds) >= 30) return 'clock_skew';
  return 'valid';
}
