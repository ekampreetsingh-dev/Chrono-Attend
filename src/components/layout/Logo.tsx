import { useState } from 'react';
import { useData } from '../../app/DataContext';

/**
 * Default ChronoAttend mark matching Chrono-Campus's glowing orange clock face.
 */
export function ChronoMark({ size = 34 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      role="img"
      aria-label="ChronoAttend"
      style={{ flexShrink: 0, filter: 'drop-shadow(0 6px 14px rgba(249, 115, 22, 0.30))' }}
    >
      <defs>
        <linearGradient id="ca-mark" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffb066" />
          <stop offset="52%" stopColor="#ff6a1a" />
          <stop offset="100%" stopColor="#e24a06" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="12" fill="url(#ca-mark)" />
      <rect width="40" height="40" rx="12" fill="none" stroke="rgba(255,255,255,0.42)" strokeWidth="1" />
      <circle cx="20" cy="20" r="10.2" fill="none" stroke="rgba(255,255,255,0.88)" strokeWidth="2.1" />
      <path d="M20 13.5V20l4.6 2.8" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="20" cy="20" r="1.9" fill="#fff" />
    </svg>
  );
}

/**
 * Dynamic School Brand Header — displays uploaded .png / .ico logo when set,
 * paired with customizable School Name + CHRONOATTEND subtitle.
 */
export function ChronoLogo({ compact = false }: { compact?: boolean }) {
  const { db } = useData();
  const [failedLogo, setFailedLogo] = useState('');

  const logoUrl = db.settings.schoolLogoUrl ?? '';
  const schoolName = db.settings.schoolName?.trim() || 'School';
  const showCustomLogo = Boolean(logoUrl) && failedLogo !== logoUrl;

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, overflow: 'hidden' }}>
      {showCustomLogo ? (
        <span
          style={{
            width: compact ? 32 : 36,
            height: compact ? 32 : 36,
            borderRadius: '11px',
            border: '1px solid var(--border-default)',
            background: 'var(--surface-well)',
            display: 'grid',
            placeItems: 'center',
            padding: 3,
            flexShrink: 0,
            overflow: 'hidden',
          }}
        >
          <img
            src={logoUrl}
            alt={schoolName}
            width={compact ? 26 : 30}
            height={compact ? 26 : 30}
            style={{ width: '100%', height: '100%', objectFit: 'contain' }}
            onError={() => setFailedLogo(logoUrl)}
          />
        </span>
      ) : (
        <ChronoMark size={compact ? 32 : 36} />
      )}

      {!compact && (
        <div style={{ minWidth: 0, overflow: 'hidden' }}>
          <div
            className="ca-display"
            title={schoolName}
            style={{
              fontSize: '0.94rem',
              fontWeight: 800,
              color: 'var(--text-hero)',
              letterSpacing: '-0.025em',
              lineHeight: 1.12,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {schoolName}
          </div>
          <div
            className="ca-eyebrow"
            style={{
              fontSize: '10px',
              marginTop: 2,
              letterSpacing: '0.09em',
              whiteSpace: 'nowrap',
            }}
          >
            ChronoAttend
          </div>
        </div>
      )}
    </div>
  );
}
