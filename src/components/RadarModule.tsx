import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CloudSnow,
  Compass,
  Droplets,
  Eye,
  Gauge,
  MapPin,
  RefreshCw,
  Search,
  ShieldCheck,
  ThermometerSnowflake,
  Wind,
  Zap,
  ArrowRight,
  X,
} from 'lucide-react';
import type {
  CityLocation,
  UnitSystem,
  WeatherTelemetry,
  WinterRiskReport,
} from '../types/emergency';
import {
  calculateNwsWindChillF,
  celsiusToFahrenheit,
  fahrenheitToCelsius,
  kmhToMph,
  round1,
} from '../lib/winterEngine';
import { PRESET_CITIES, searchCitiesOpenMeteo } from '../services/weatherApi';
import {
  getRiskCssVars,
  getThreatCssVars,
  RiskBadge,
  SegmentedScoreBar,
} from './RiskBadge';

interface RadarModuleProps {
  city: CityLocation;
  telemetry: WeatherTelemetry;
  risk: WinterRiskReport;
  unitSystem: UnitSystem;
  isLoading: boolean;
  forceOffline: boolean;
  onSelectCity: (city: CityLocation) => void;
  onRefresh: () => void;
  onOpenMap: () => void;
  onOpenSurvival: () => void;
}

export function RadarModule({
  city,
  telemetry,
  risk,
  unitSystem,
  isLoading,
  forceOffline,
  onSelectCity,
  onRefresh,
  onOpenMap,
  onOpenSurvival,
}: RadarModuleProps) {
  const [query, setQuery] = useState('');
  const [searchResults, setSearchResults] = useState<CityLocation[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchMessage, setSearchMessage] = useState<string | null>(null);
  const [geoStatus, setGeoStatus] = useState<string | null>(null);
  const [selectedHourIdx, setSelectedHourIdx] = useState<number>(0);

  const threatColors = getThreatCssVars(risk.threatLevel);
  const frostbiteColors = getRiskCssVars(risk.frostbite.level);

  const fmtTemp = (tempC: number) =>
    unitSystem === 'imperial'
      ? `${round1(celsiusToFahrenheit(tempC))}°F`
      : `${round1(tempC)}°C`;

  const fmtWind = (kmh: number) =>
    unitSystem === 'imperial'
      ? `${round1(kmhToMph(kmh))} mph`
      : `${round1(kmh)} km/h`;

  const fmtVisibility = (meters: number) =>
    unitSystem === 'imperial'
      ? `${round1(meters / 1609.34)} mi`
      : `${round1(meters / 1000)} km`;

  const handleSearchSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = query.trim();
    if (cleaned.length < 2) {
      setSearchMessage('Enter at least 2 characters to search a city.');
      return;
    }
    setSearching(true);
    setSearchMessage(null);
    const matches = await searchCitiesOpenMeteo(cleaned, { forceOffline });
    setSearching(false);
    setSearchResults(matches);
    if (matches.length === 0) {
      setSearchMessage(
        forceOffline
          ? 'Offline simulation active: only preset polar cities match locally.'
          : 'No matching locations found. Try another city name.'
      );
    }
  };

  const handleUseGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoStatus('Browser geolocation is unavailable in this environment.');
      return;
    }
    setGeoStatus('Acquiring GPS coordinates...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = round1(pos.coords.latitude * 1000) / 1000;
        const lon = round1(pos.coords.longitude * 1000) / 1000;
        setGeoStatus(null);
        onSelectCity({
          id: `gps-${lat.toFixed(2)}-${lon.toFixed(2)}`,
          name: 'Local GPS Position',
          region: `${lat.toFixed(3)}, ${lon.toFixed(3)}`,
          country: 'Current Coordinates',
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
        });
      },
      (err) => {
        setGeoStatus(
          err.code === err.PERMISSION_DENIED
            ? 'Location permission denied. Select a preset city or search by name.'
            : 'Unable to determine GPS position. Select a preset city or search.'
        );
      },
      { enableHighAccuracy: false, timeout: 6000 }
    );
  };

  // Compute hourly wind chill trend for SVG visualization
  const hourlySeries = telemetry.hourly.slice(0, 24).map((pt) => {
    const tempF = celsiusToFahrenheit(pt.tempC);
    const windMph = kmhToMph(pt.windKmh);
    const wcF = calculateNwsWindChillF(tempF, windMph).windChillF;
    const wcC = round1(fahrenheitToCelsius(wcF));
    const displayWc = unitSystem === 'imperial' ? wcF : wcC;
    const displayTemp = unitSystem === 'imperial' ? round1(tempF) : round1(pt.tempC);
    const d = new Date(pt.time);
    const hourLabel = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return {
      ...pt,
      hourLabel,
      displayWc,
      displayTemp,
    };
  });

  const safeIdx = Math.min(selectedHourIdx, Math.max(0, hourlySeries.length - 1));
  const inspectedHour = hourlySeries[safeIdx];

  const allValues = hourlySeries.flatMap((h) => [h.displayWc, h.displayTemp]);
  const minVal = allValues.length ? Math.floor(Math.min(...allValues) - 4) : -20;
  const maxVal = allValues.length ? Math.ceil(Math.max(...allValues) + 4) : 10;
  const spanVal = Math.max(1, maxVal - minVal);
  const maxSnow = Math.max(1.5, ...hourlySeries.map((h) => h.snowfallCm));

  const chartW = 760;
  const chartH = 190;
  const padX = 28;
  const padY = 20;
  const innerW = chartW - padX * 2;
  const innerH = chartH - padY * 2;

  const xFor = (i: number) =>
    hourlySeries.length <= 1
      ? padX
      : padX + (i / (hourlySeries.length - 1)) * innerW;
  const yFor = (val: number) => padY + ((maxVal - val) / spanVal) * innerH;

  const wcPolyline = hourlySeries
    .map((pt, i) => `${xFor(i).toFixed(1)},${yFor(pt.displayWc).toFixed(1)}`)
    .join(' ');
  const airPolyline = hourlySeries
    .map((pt, i) => `${xFor(i).toFixed(1)},${yFor(pt.displayTemp).toFixed(1)}`)
    .join(' ');

  const freezingRef = unitSystem === 'imperial' ? 32 : 0;
  const showFreezingLine = freezingRef >= minVal && freezingRef <= maxVal;

  const sourceBadge =
    telemetry.source === 'live'
      ? { label: 'LIVE OPEN-METEO', level: 'safe' as const }
      : telemetry.source === 'cached'
        ? { label: 'LOCAL CACHE', level: 'moderate' as const }
        : { label: 'OFFLINE SNAPSHOT', level: 'high' as const };

  return (
    <div className="space-y-5">
      {/* Location Selector & Global Search Bar */}
      <section className="fg-panel p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className="text-xs font-mono-telemetry font-semibold uppercase tracking-wider mr-1.5"
              style={{ color: 'var(--text-muted)' }}
            >
              Polar Presets:
            </span>
            {PRESET_CITIES.map((preset) => {
              const selected = city.id === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    onSelectCity(preset);
                    setSearchResults([]);
                    setSearchMessage(null);
                  }}
                  className="px-2.5 py-1.5 rounded text-xs font-semibold transition-colors whitespace-nowrap"
                  style={{
                    backgroundColor: selected ? 'var(--accent)' : 'var(--bg-elevated)',
                    color: selected ? 'var(--accent-ink)' : 'var(--text-primary)',
                    border: selected
                      ? '1px solid var(--accent)'
                      : '1px solid var(--border-subtle)',
                  }}
                >
                  {preset.name}
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full lg:w-auto">
            <form
              onSubmit={handleSearchSubmit}
              className="flex items-center gap-1.5 flex-1 sm:w-80"
            >
              <div className="relative flex-1">
                <label htmlFor="city-search-input" className="sr-only">
                  Search any global city
                </label>
                <Search
                  className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  style={{ color: 'var(--text-muted)' }}
                />
                <input
                  id="city-search-input"
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search any city (e.g. Oslo, Fargo, Sapporo)"
                  className="fg-input w-full pl-8 pr-8 py-1.5 text-sm"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('');
                      setSearchResults([]);
                      setSearchMessage(null);
                    }}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5"
                    aria-label="Clear search"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <button
                type="submit"
                disabled={searching}
                className="fg-btn-primary px-3 py-1.5 text-xs whitespace-nowrap"
              >
                {searching ? 'Finding...' : 'Search'}
              </button>
            </form>

            <button
              type="button"
              onClick={handleUseGps}
              className="fg-btn-secondary px-3 py-1.5 text-xs flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Use GPS</span>
            </button>
          </div>
        </div>

        {(searchResults.length > 0 || searchMessage || geoStatus) && (
          <div
            className="pt-2.5 space-y-2"
            style={{ borderTop: '1px solid var(--border-subtle)' }}
          >
            {geoStatus && (
              <p
                className="text-xs font-mono-telemetry"
                style={{ color: 'var(--sev-moderate-text)' }}
              >
                {geoStatus}
              </p>
            )}
            {searchMessage && (
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                {searchMessage}
              </p>
            )}
            {searchResults.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {searchResults.map((res) => (
                  <button
                    key={res.id}
                    type="button"
                    onClick={() => {
                      onSelectCity(res);
                      setSearchResults([]);
                      setQuery('');
                    }}
                    className="fg-btn-secondary px-3 py-1.5 text-xs flex items-center gap-1.5"
                  >
                    <MapPin className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                    <span className="font-semibold">{res.name}</span>
                    <span style={{ color: 'var(--text-muted)' }}>
                      {[res.region, res.country].filter(Boolean).join(', ')}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Primary Asymmetric Polar Telemetry Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left 7 Columns: NWS Wind Chill & Frostbite Instrument Panel */}
        <div className="lg:col-span-7 min-w-0 fg-panel p-5 flex flex-col justify-between gap-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                <span
                  className="px-2.5 py-0.5 text-xs font-mono-telemetry font-bold tracking-wider rounded-sm"
                  style={{
                    backgroundColor: threatColors.solid,
                    color: '#ffffff',
                  }}
                >
                  WINTER {risk.threatLevel}
                </span>
                <RiskBadge level={sourceBadge.level} label={sourceBadge.label} />
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                {city.name}
                {city.region ? `, ${city.region}` : ''}
              </h1>
              <p
                className="text-xs font-mono-telemetry mt-1"
                style={{ color: 'var(--text-muted)' }}
              >
                {Math.abs(city.latitude).toFixed(4)}°{city.latitude >= 0 ? 'N' : 'S'},{' '}
                {Math.abs(city.longitude).toFixed(4)}°{city.longitude >= 0 ? 'E' : 'W'} ·{' '}
                {risk.weatherDescription} · Updated{' '}
                {new Date(telemetry.observedAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </p>
            </div>

            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              className="fg-btn-secondary px-3 py-1.5 text-xs flex items-center gap-1.5"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`}
              />
              <span>{isLoading ? 'Syncing' : 'Refresh'}</span>
            </button>
          </div>

          {/* Wind Chill Hero Telemetry + Frostbite Window */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="fg-panel-inset p-4 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span
                  className="text-xs font-mono-telemetry uppercase tracking-wider"
                  style={{ color: 'var(--text-muted)' }}
                >
                  NWS Wind Chill
                </span>
                <ThermometerSnowflake
                  className="w-4 h-4"
                  style={{ color: 'var(--accent)' }}
                />
              </div>
              <div className="my-2 flex items-baseline gap-3">
                <span className="font-display text-5xl sm:text-6xl font-bold tracking-tighter font-mono-telemetry">
                  {unitSystem === 'imperial'
                    ? `${risk.windChillF}°F`
                    : `${risk.windChillC}°C`}
                </span>
              </div>
              <div
                className="text-xs font-mono-telemetry flex items-center justify-between pt-2"
                style={{
                  borderTop: '1px solid var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                <span>Air Temp: {fmtTemp(risk.tempC)}</span>
                <span>
                  {risk.windChillApplicable
                    ? 'NWS Formula Active'
                    : 'Above 50°F / Calm'}
                </span>
              </div>
            </div>

            <div
              className="p-4 rounded flex flex-col justify-between"
              style={{
                backgroundColor: frostbiteColors.bg,
                border: `1px solid ${frostbiteColors.border}`,
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className="text-xs font-mono-telemetry uppercase tracking-wider font-semibold"
                  style={{ color: frostbiteColors.text }}
                >
                  Frostbite Window
                </span>
                <AlertTriangle
                  className="w-4 h-4 shrink-0"
                  style={{ color: frostbiteColors.solid }}
                />
              </div>
              <div className="my-2">
                <div
                  className="font-display text-3xl sm:text-4xl font-bold tracking-tight font-mono-telemetry"
                  style={{ color: frostbiteColors.text }}
                >
                  {risk.frostbite.windowText}
                </div>
                <div
                  className="text-xs font-semibold mt-0.5"
                  style={{ color: frostbiteColors.text }}
                >
                  {risk.frostbite.label}
                </div>
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-primary)' }}>
                {risk.frostbite.guidance}
              </p>
            </div>
          </div>

          {/* Atmospheric Telemetry Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="fg-panel-inset p-3">
              <div
                className="flex items-center gap-1.5 text-[11px] font-mono-telemetry uppercase"
                style={{ color: 'var(--text-muted)' }}
              >
                <Wind className="w-3.5 h-3.5" />
                <span>Wind / Gusts</span>
              </div>
              <div className="font-mono-telemetry text-base font-bold mt-1">
                {fmtWind(risk.windKmh)}
              </div>
              <div
                className="text-[11px] font-mono-telemetry"
                style={{ color: 'var(--text-secondary)' }}
              >
                Gusts {fmtWind(risk.windGustsKmh)}
              </div>
            </div>

            <div className="fg-panel-inset p-3">
              <div
                className="flex items-center gap-1.5 text-[11px] font-mono-telemetry uppercase"
                style={{ color: 'var(--text-muted)' }}
              >
                <CloudSnow className="w-3.5 h-3.5" />
                <span>Snowfall</span>
              </div>
              <div className="font-mono-telemetry text-base font-bold mt-1">
                {telemetry.snowfallCm.toFixed(1)} cm/h
              </div>
              <div
                className="text-[11px] font-mono-telemetry"
                style={{ color: 'var(--text-secondary)' }}
              >
                Precip {telemetry.precipitationMm.toFixed(1)} mm
              </div>
            </div>

            <div className="fg-panel-inset p-3">
              <div
                className="flex items-center gap-1.5 text-[11px] font-mono-telemetry uppercase"
                style={{ color: 'var(--text-muted)' }}
              >
                <Droplets className="w-3.5 h-3.5" />
                <span>Humidity</span>
              </div>
              <div className="font-mono-telemetry text-base font-bold mt-1">
                {Math.round(telemetry.humidityPct)}%
              </div>
              <div
                className="text-[11px] font-mono-telemetry"
                style={{ color: 'var(--text-secondary)' }}
              >
                Surface moisture
              </div>
            </div>

            <div className="fg-panel-inset p-3">
              <div
                className="flex items-center gap-1.5 text-[11px] font-mono-telemetry uppercase"
                style={{ color: 'var(--text-muted)' }}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Visibility</span>
              </div>
              <div className="font-mono-telemetry text-base font-bold mt-1">
                {fmtVisibility(telemetry.visibilityMeters)}
              </div>
              <div
                className="text-[11px] font-mono-telemetry flex items-center gap-1"
                style={{ color: 'var(--text-secondary)' }}
              >
                <Gauge className="w-3 h-3" />
                <span>{telemetry.surfacePressureHpa} hPa</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right 5 Columns: Black Ice & Power Outage Scoring */}
        <div className="lg:col-span-5 min-w-0 flex flex-col gap-5">
          {/* Black Ice Assessment */}
          <div className="fg-panel p-5 space-y-3 flex-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertTriangle
                  className="w-4 h-4"
                  style={{ color: getRiskCssVars(risk.blackIce.level).solid }}
                />
                <h2 className="font-display font-bold text-base">
                  Road Black Ice Index
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono-telemetry font-bold text-lg">
                  {risk.blackIce.score}/100
                </span>
                <RiskBadge level={risk.blackIce.level} label={risk.blackIce.level} />
              </div>
            </div>

            <SegmentedScoreBar
              score={risk.blackIce.score}
              level={risk.blackIce.level}
            />

            <p className="text-sm font-medium">{risk.blackIce.summary}</p>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {risk.blackIce.advisory}
            </p>
          </div>

          {/* Power Outage Assessment */}
          <div className="fg-panel p-5 space-y-3 flex-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Zap
                  className="w-4 h-4"
                  style={{ color: getRiskCssVars(risk.powerOutage.level).solid }}
                />
                <h2 className="font-display font-bold text-base">
                  Power Outage Risk
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono-telemetry font-bold text-lg">
                  {risk.powerOutage.score}/100
                </span>
                <RiskBadge
                  level={risk.powerOutage.level}
                  label={risk.powerOutage.level}
                />
              </div>
            </div>

            <SegmentedScoreBar
              score={risk.powerOutage.score}
              level={risk.powerOutage.level}
            />

            <p className="text-sm font-medium">{risk.powerOutage.summary}</p>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {risk.powerOutage.advisory}
            </p>
          </div>

          {/* Quick Field Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onOpenMap}
              className="fg-btn-primary px-4 py-2.5 text-xs flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <MapPin className="w-4 h-4 shrink-0" />
              <span>Find Warming Center</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </button>
            <button
              type="button"
              onClick={onOpenSurvival}
              className="fg-btn-secondary px-4 py-2.5 text-xs flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>Offline Triage Guide</span>
            </button>
          </div>
        </div>
      </section>

      {/* 24-Hour Wind Chill & Snowfall Telemetry Chart */}
      <section className="fg-panel p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-display font-bold text-lg">
              24-Hour Wind Chill & Snowfall Trajectory
            </h2>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Click or inspect any hour column to read exact NWS wind chill and precipitation load.
            </p>
          </div>

          {inspectedHour && (
            <div className="fg-panel-inset px-3 py-2 flex flex-wrap items-center gap-3 text-xs font-mono-telemetry">
              <span className="font-bold" style={{ color: 'var(--accent)' }}>
                {inspectedHour.hourLabel}
              </span>
              <span>
                WC:{' '}
                <strong>
                  {inspectedHour.displayWc}
                  {unitSystem === 'imperial' ? '°F' : '°C'}
                </strong>
              </span>
              <span>
                Air:{' '}
                <strong>
                  {inspectedHour.displayTemp}
                  {unitSystem === 'imperial' ? '°F' : '°C'}
                </strong>
              </span>
              <span>Wind: {fmtWind(inspectedHour.windKmh)}</span>
              <span>Snow: {inspectedHour.snowfallCm.toFixed(1)} cm</span>
            </div>
          )}
        </div>

        <div className="w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${chartW} ${chartH}`}
            className="w-full min-w-[540px] h-auto select-none"
            role="img"
            aria-label="24-hour wind chill and snowfall forecast graph"
          >
            {/* Horizontal gridlines */}
            {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
              const y = padY + frac * innerH;
              const val = Math.round(maxVal - frac * spanVal);
              return (
                <g key={frac}>
                  <line
                    x1={padX}
                    x2={chartW - padX}
                    y1={y}
                    y2={y}
                    stroke="var(--border-subtle)"
                    strokeWidth="1"
                    strokeDasharray="3 4"
                  />
                  <text
                    x={4}
                    y={y + 3}
                    fontSize="10"
                    fill="var(--text-muted)"
                    className="font-mono-telemetry"
                  >
                    {val}°
                  </text>
                </g>
              );
            })}

            {/* Freezing point reference line */}
            {showFreezingLine && (
              <line
                x1={padX}
                x2={chartW - padX}
                y1={yFor(freezingRef)}
                y2={yFor(freezingRef)}
                stroke="var(--sev-moderate)"
                strokeWidth="1.2"
                strokeDasharray="6 3"
              />
            )}

            {/* Snowfall bars */}
            {hourlySeries.map((pt, idx) => {
              const barH = (pt.snowfallCm / maxSnow) * (innerH * 0.45);
              if (barH <= 0.5) return null;
              const cx = xFor(idx);
              return (
                <rect
                  key={`snow-${pt.time}`}
                  x={cx - 8}
                  y={chartH - padY - barH}
                  width={16}
                  height={barH}
                  rx={2}
                  fill="var(--accent-soft)"
                  stroke="var(--accent-border)"
                  strokeWidth="1"
                />
              );
            })}

            {/* Air temperature dashed line */}
            <polyline
              fill="none"
              stroke="var(--text-muted)"
              strokeWidth="1.75"
              strokeDasharray="4 4"
              points={airPolyline}
            />

            {/* Wind chill primary solid line */}
            <polyline
              fill="none"
              stroke="var(--accent)"
              strokeWidth="2.6"
              points={wcPolyline}
            />

            {/* Interactive hourly hit targets & markers */}
            {hourlySeries.map((pt, idx) => {
              const cx = xFor(idx);
              const cy = yFor(pt.displayWc);
              const active = idx === safeIdx;
              return (
                <g
                  key={pt.time}
                  onClick={() => setSelectedHourIdx(idx)}
                  onMouseEnter={() => setSelectedHourIdx(idx)}
                  className="cursor-pointer"
                >
                  <rect
                    x={cx - 14}
                    y={padY}
                    width={28}
                    height={innerH}
                    fill="transparent"
                  />
                  {active && (
                    <line
                      x1={cx}
                      x2={cx}
                      y1={padY}
                      y2={chartH - padY}
                      stroke="var(--accent)"
                      strokeWidth="1"
                      strokeDasharray="2 2"
                    />
                  )}
                  <circle
                    cx={cx}
                    cy={cy}
                    r={active ? 5 : 2.8}
                    fill={active ? 'var(--accent)' : 'var(--bg-surface)'}
                    stroke="var(--accent)"
                    strokeWidth="2"
                  />
                  {idx % 4 === 0 && (
                    <text
                      x={cx}
                      y={chartH - 4}
                      textAnchor="middle"
                      fontSize="10"
                      fill="var(--text-muted)"
                      className="font-mono-telemetry"
                    >
                      {pt.hourLabel}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        <div
          className="flex flex-wrap items-center gap-5 text-xs font-mono-telemetry"
          style={{ color: 'var(--text-muted)' }}
        >
          <span className="flex items-center gap-2">
            <span
              className="inline-block w-4 h-0.5"
              style={{ backgroundColor: 'var(--accent)' }}
            />
            NWS Wind Chill
          </span>
          <span className="flex items-center gap-2">
            <span
              className="inline-block w-4 h-0.5 border-b border-dashed"
              style={{ borderColor: 'var(--text-muted)' }}
            />
            Actual Air Temp
          </span>
          <span className="flex items-center gap-2">
            <span
              className="inline-block w-3 h-3 rounded-[2px]"
              style={{
                backgroundColor: 'var(--accent-soft)',
                border: '1px solid var(--accent-border)',
              }}
            />
            Hourly Snowfall (cm)
          </span>
        </div>
      </section>
    </div>
  );
}
