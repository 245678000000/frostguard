import {
  Map as MapIcon,
  Radio,
  ShieldAlert,
  Snowflake,
  Sun,
  Moon,
  Wifi,
  WifiOff,
  Siren,
  Activity,
} from 'lucide-react';
import type {
  AppTab,
  ThemeMode,
  UnitSystem,
  WinterRiskReport,
} from '../types/emergency';
import { getThreatCssVars } from './RiskBadge';

interface TopCommandBarProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  unitSystem: UnitSystem;
  onToggleUnit: () => void;
  forceOffline: boolean;
  onToggleOffline: () => void;
  openIncidentCount: number;
  criticalIncidentCount: number;
  cityName: string;
  risk: WinterRiskReport;
  onJumpToSos: () => void;
}

const NAV_ITEMS: Array<{
  id: AppTab;
  label: string;
  shortLabel: string;
  icon: typeof Activity;
}> = [
  { id: 'radar', label: 'Hazard Radar', shortLabel: 'Radar', icon: Activity },
  { id: 'map', label: 'Community Map', shortLabel: 'Map', icon: MapIcon },
  { id: 'survival', label: 'Survival & SOS', shortLabel: 'SOS', icon: ShieldAlert },
  { id: 'dispatch', label: 'Dispatch Console', shortLabel: 'Dispatch', icon: Radio },
];

export function TopCommandBar({
  activeTab,
  onSelectTab,
  theme,
  onToggleTheme,
  unitSystem,
  onToggleUnit,
  forceOffline,
  onToggleOffline,
  openIncidentCount,
  criticalIncidentCount,
  cityName,
  risk,
  onJumpToSos,
}: TopCommandBarProps) {
  const threatColors = getThreatCssVars(risk.threatLevel);
  const windChillDisplay =
    unitSystem === 'imperial' ? `${risk.windChillF}°F` : `${risk.windChillC}°C`;

  return (
    <header
      className="sticky top-0 z-40"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderBottom: 'var(--panel-border-width) solid var(--border-subtle)',
      }}
    >
      <div className="max-w-[1440px] mx-auto px-3 sm:px-4 lg:px-6 h-16 flex items-center justify-between gap-2 sm:gap-3">
        {/* Brand + Live City Telemetry */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onSelectTab('radar')}
            className="flex items-center gap-2 text-left shrink-0"
            aria-label="FrostGuard Home"
          >
            <span
              className="w-8 h-8 sm:w-9 sm:h-9 rounded flex items-center justify-center shrink-0"
              style={{
                backgroundColor: 'var(--accent-soft)',
                border: '1px solid var(--accent-border)',
                color: 'var(--accent)',
              }}
            >
              <Snowflake className="w-4 h-4 sm:w-5 sm:h-5" strokeWidth={2} />
            </span>
            <div className="leading-tight">
              <div className="font-display font-bold text-sm sm:text-base tracking-tight whitespace-nowrap">
                FrostGuard
              </div>
              <div
                className="text-[11px] font-mono-telemetry hidden sm:block whitespace-nowrap"
                style={{ color: 'var(--text-muted)' }}
              >
                WINTER OPS
              </div>
            </div>
          </button>

          <div
            className="hidden 2xl:flex items-center gap-2 pl-3 ml-1 shrink-0"
            style={{ borderLeft: '1px solid var(--border-subtle)' }}
          >
            <span
              className="text-xs font-mono-telemetry font-semibold px-1.5 py-0.5 rounded-sm shrink-0"
              style={{
                backgroundColor: threatColors.bg,
                color: threatColors.text,
                border: `1px solid ${threatColors.border}`,
              }}
            >
              {risk.threatLevel}
            </span>
            <span
              className="text-xs font-mono-telemetry truncate max-w-[160px]"
              style={{ color: 'var(--text-secondary)' }}
            >
              {cityName} · WC {windChillDisplay}
            </span>
          </div>
        </div>

        {/* Desktop Single-Line Primary Navigation */}
        <nav
          className="hidden lg:flex items-center gap-1 shrink-0"
          aria-label="Primary modules"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const showBadge = item.id === 'dispatch' && openIncidentCount > 0;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className="px-2.5 xl:px-3 py-2 rounded text-sm font-medium flex items-center gap-1.5 xl:gap-2 whitespace-nowrap transition-colors"
                style={{
                  backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                  color: active ? 'var(--accent)' : 'var(--text-secondary)',
                  border: active
                    ? '1px solid var(--accent-border)'
                    : '1px solid transparent',
                }}
              >
                <Icon className="w-4 h-4 shrink-0" strokeWidth={2} />
                <span>{item.label}</span>
                {showBadge && (
                  <span
                    className="px-1.5 py-0.2 text-[11px] font-mono-telemetry font-bold rounded-sm"
                    style={{
                      backgroundColor:
                        criticalIncidentCount > 0
                          ? 'var(--sev-critical)'
                          : 'var(--bg-elevated)',
                      color:
                        criticalIncidentCount > 0
                          ? '#ffffff'
                          : 'var(--text-primary)',
                    }}
                  >
                    {openIncidentCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Quick Controls */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleUnit}
            className="fg-btn-secondary px-2 sm:px-2.5 py-1.5 text-xs font-mono-telemetry whitespace-nowrap"
            title="Switch temperature and wind units"
            aria-label={`Switch to ${unitSystem === 'imperial' ? 'Metric' : 'Imperial'} units`}
          >
            <span>{unitSystem === 'imperial' ? '°F' : '°C'}</span>
            <span className="hidden sm:inline">
              {unitSystem === 'imperial' ? ' / mph' : ' / km/h'}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleOffline}
            className="fg-btn-secondary px-2 sm:px-2.5 py-1.5 text-xs font-mono-telemetry flex items-center gap-1.5 whitespace-nowrap"
            title="Toggle Offline Fallback simulation to test resilience"
            style={
              forceOffline
                ? {
                    backgroundColor: 'var(--sev-moderate-bg)',
                    color: 'var(--sev-moderate-text)',
                    borderColor: 'var(--sev-moderate-border)',
                  }
                : undefined
            }
          >
            {forceOffline ? (
              <WifiOff className="w-3.5 h-3.5" strokeWidth={2} />
            ) : (
              <Wifi className="w-3.5 h-3.5" strokeWidth={2} />
            )}
            <span className="hidden md:inline">
              {forceOffline ? 'Offline Sim' : 'Live Sync'}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            className="fg-btn-secondary px-2 sm:px-2.5 py-1.5 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
            title="Toggle High-Contrast Snow Glare Outdoor Mode"
            aria-pressed={theme === 'glare'}
          >
            {theme === 'glare' ? (
              <Moon className="w-3.5 h-3.5" strokeWidth={2} />
            ) : (
              <Sun className="w-3.5 h-3.5" strokeWidth={2} />
            )}
            <span className="hidden sm:inline">
              {theme === 'glare' ? 'Polar Dark' : 'Snow Glare'}
            </span>
          </button>

          <button
            type="button"
            onClick={onJumpToSos}
            className="fg-btn-danger px-2 sm:px-3 py-1.5 text-xs flex items-center gap-1 sm:gap-1.5 whitespace-nowrap"
          >
            <Siren className="w-3.5 h-3.5" strokeWidth={2.2} />
            <span>SOS</span>
          </button>
        </div>
      </div>

      {/* Explicit Mobile / Tablet Navigation Bar (< 1024px) */}
      <nav
        className="lg:hidden grid grid-cols-4 gap-1 px-3 py-2"
        style={{ borderTop: '1px solid var(--border-subtle)' }}
        aria-label="Mobile module navigation"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className="py-1.5 px-1 rounded text-xs font-medium flex flex-col items-center gap-1"
              style={{
                backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                color: active ? 'var(--accent)' : 'var(--text-secondary)',
                border: active
                  ? '1px solid var(--accent-border)'
                  : '1px solid transparent',
              }}
            >
              <Icon className="w-4 h-4" strokeWidth={2} />
              <span>{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </header>
  );
}
