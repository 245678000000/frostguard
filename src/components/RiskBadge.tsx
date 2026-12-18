import type {
  DispatchStatus,
  HazardSeverity,
  RiskLevel,
  ThreatBannerLevel,
} from '../types/emergency';

export function getRiskCssVars(level: RiskLevel | HazardSeverity): {
  bg: string;
  text: string;
  border: string;
  solid: string;
} {
  switch (level) {
    case 'critical':
      return {
        bg: 'var(--sev-critical-bg)',
        text: 'var(--sev-critical-text)',
        border: 'var(--sev-critical-border)',
        solid: 'var(--sev-critical)',
      };
    case 'high':
      return {
        bg: 'var(--sev-high-bg)',
        text: 'var(--sev-high-text)',
        border: 'var(--sev-high-border)',
        solid: 'var(--sev-high)',
      };
    case 'moderate':
      return {
        bg: 'var(--sev-moderate-bg)',
        text: 'var(--sev-moderate-text)',
        border: 'var(--sev-moderate-border)',
        solid: 'var(--sev-moderate)',
      };
    case 'low':
      return {
        bg: 'var(--accent-soft)',
        text: 'var(--accent)',
        border: 'var(--accent-border)',
        solid: 'var(--accent)',
      };
    case 'safe':
    default:
      return {
        bg: 'var(--sev-safe-bg)',
        text: 'var(--sev-safe-text)',
        border: 'var(--sev-safe-border)',
        solid: 'var(--sev-safe)',
      };
  }
}

export function getThreatCssVars(threat: ThreatBannerLevel) {
  switch (threat) {
    case 'EMERGENCY':
      return getRiskCssVars('critical');
    case 'WARNING':
      return getRiskCssVars('high');
    case 'ADVISORY':
      return getRiskCssVars('moderate');
    default:
      return getRiskCssVars('safe');
  }
}

export function RiskBadge({
  level,
  label,
}: {
  level: RiskLevel | HazardSeverity;
  label: string;
}) {
  const colors = getRiskCssVars(level);
  return (
    <span
      className="inline-flex items-center px-2 py-0.5 text-xs font-mono-telemetry font-semibold uppercase tracking-wide rounded-sm whitespace-nowrap"
      style={{
        backgroundColor: colors.bg,
        color: colors.text,
        border: `1px solid ${colors.border}`,
      }}
    >
      {label}
    </span>
  );
}

export function StatusBadge({ status }: { status: DispatchStatus }) {
  const map: Record<DispatchStatus, { label: string; level: RiskLevel }> = {
    reported: { label: 'Reported', level: 'high' },
    dispatched: { label: 'Dispatched', level: 'moderate' },
    en_route: { label: 'En Route', level: 'low' },
    resolved: { label: 'Resolved', level: 'safe' },
  };
  const cfg = map[status];
  return <RiskBadge level={cfg.level} label={cfg.label} />;
}

export function SegmentedScoreBar({
  score,
  level,
}: {
  score: number;
  level: Exclude<RiskLevel, 'low'>;
}) {
  const colors = getRiskCssVars(level);
  const totalSegments = 10;
  const filledCount = Math.round((score / 100) * totalSegments);

  return (
    <div
      className="grid grid-cols-10 gap-1"
      role="meter"
      aria-valuenow={score}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={`Risk score ${score} out of 100`}
    >
      {Array.from({ length: totalSegments }).map((_, idx) => {
        const active = idx < filledCount;
        return (
          <div
            key={idx}
            className="h-2 rounded-[2px] transition-colors"
            style={{
              backgroundColor: active ? colors.solid : 'var(--bg-elevated)',
              border: active ? 'none' : '1px solid var(--border-subtle)',
            }}
          />
        );
      })}
    </div>
  );
}
