import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertOctagon,
  Backpack,
  Check,
  CheckSquare,
  Copy,
  Flashlight,
  MessageSquareWarning,
  Plus,
  RotateCcw,
  ShieldAlert,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  CityLocation,
  UnitSystem,
  WinterRiskReport,
} from '../types/emergency';
import {
  TRIAGE_PROTOCOLS,
  WINTER_72H_KIT,
  type EmergencyKitItem,
  type TriageProtocol,
} from '../data/triageTrees';
import {
  buildSosMorseTimeline,
  SosWhistleEngine,
  type BeaconAudioMode,
  type MorsePulse,
} from '../lib/morseAudio';
import { buildSosSmsMessage } from '../lib/sosTemplate';
import { getRiskCssVars, RiskBadge } from './RiskBadge';

interface SurvivalSosModuleProps {
  city: CityLocation;
  risk: WinterRiskReport;
  unitSystem: UnitSystem;
  autoFocusBeacon?: boolean;
}

const KIT_STORAGE_KEY = 'frostguard_72h_kit_checked_v1';
const CUSTOM_KIT_STORAGE_KEY = 'frostguard_72h_kit_custom_v1';

export function SurvivalSosModule({
  city,
  risk,
  unitSystem,
  autoFocusBeacon,
}: SurvivalSosModuleProps) {
  // Interactive Triage Decision Tree state
  const [activeProtocolId, setActiveProtocolId] =
    useState<TriageProtocol['id']>('hypothermia');
  const [history, setHistory] = useState<Array<{ nodeId: string; choiceLabel?: string }>>([
    { nodeId: TRIAGE_PROTOCOLS[0].startNodeId },
  ]);

  const activeProtocol = useMemo(
    () =>
      TRIAGE_PROTOCOLS.find((p) => p.id === activeProtocolId) ?? TRIAGE_PROTOCOLS[0],
    [activeProtocolId]
  );
  const currentStep = history[history.length - 1];
  const currentNode = activeProtocol.nodes[currentStep.nodeId];

  const selectProtocol = (id: TriageProtocol['id']) => {
    const proto = TRIAGE_PROTOCOLS.find((p) => p.id === id) ?? TRIAGE_PROTOCOLS[0];
    setActiveProtocolId(proto.id);
    setHistory([{ nodeId: proto.startNodeId }]);
  };

  const advanceTriage = (nextNodeId: string, choiceLabel: string) => {
    setHistory((prev) => [...prev, { nodeId: nextNodeId, choiceLabel }]);
  };

  const stepBackTriage = () => {
    setHistory((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev));
  };

  // Web Audio API SOS Whistle state
  const engineRef = useRef<SosWhistleEngine | null>(null);
  const [audioActive, setAudioActive] = useState(false);
  const [audioMode, setAudioMode] = useState<BeaconAudioMode>('sos-morse');
  const [volume, setVolume] = useState(0.7);
  const [activePulse, setActivePulse] = useState<MorsePulse | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);

  // Fullscreen Strobe Beacon state
  const [strobeOpen, setStrobeOpen] = useState(false);
  const [strobeStyle, setStrobeStyle] = useState<'sos-white' | 'red-white' | 'steady'>(
    'sos-white'
  );
  const [strobeFlashOn, setStrobeFlashOn] = useState(true);
  const [strobeColorAlt, setStrobeColorAlt] = useState(false);

  // SOS SMS Template Generator state
  const [emergencyType, setEmergencyType] = useState('Stranded Vehicle');
  const [peopleCount, setPeopleCount] = useState(2);
  const [batteryPct, setBatteryPct] = useState(35);
  const [extraNotes, setExtraNotes] = useState('');
  const [copiedSms, setCopiedSms] = useState(false);

  // 72-Hour Kit Checklist state (persisted)
  const [checkedIds, setCheckedIds] = useState<string[]>(() => {
    try {
      const saved = window.localStorage.getItem(KIT_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as string[]) : ['kit-water', 'kit-powerbank'];
    } catch {
      return ['kit-water', 'kit-powerbank'];
    }
  });
  const [customItems, setCustomItems] = useState<EmergencyKitItem[]>(() => {
    try {
      const saved = window.localStorage.getItem(CUSTOM_KIT_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as EmergencyKitItem[]) : [];
    } catch {
      return [];
    }
  });
  const [newKitLabel, setNewKitLabel] = useState('');
  const [kitCategoryFilter, setKitCategoryFilter] = useState<string>('all');

  const beaconSectionRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (autoFocusBeacon && beaconSectionRef.current) {
      beaconSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [autoFocusBeacon]);

  useEffect(() => {
    try {
      window.localStorage.setItem(KIT_STORAGE_KEY, JSON.stringify(checkedIds));
    } catch {
      // ignore
    }
  }, [checkedIds]);

  useEffect(() => {
    try {
      window.localStorage.setItem(CUSTOM_KIT_STORAGE_KEY, JSON.stringify(customItems));
    } catch {
      // ignore
    }
  }, [customItems]);

  // Clean up audio on unmount
  useEffect(() => {
    engineRef.current = new SosWhistleEngine();
    return () => {
      engineRef.current?.stop();
    };
  }, []);

  const startOrStopAudio = (nextMode?: BeaconAudioMode) => {
    const engine = engineRef.current;
    if (!engine) return;

    const targetMode = nextMode ?? audioMode;
    if (audioActive && !nextMode) {
      engine.stop((p) => setActivePulse(p));
      setAudioActive(false);
      return;
    }

    setAudioError(null);
    const ok = engine.start(targetMode, {
      volume,
      frequencyHz: 3000,
      onPulseChange: (pulse) => setActivePulse(pulse),
    });
    if (!ok) {
      setAudioError('Web Audio API is unavailable in this browser.');
      setAudioActive(false);
      return;
    }
    setAudioMode(targetMode);
    setAudioActive(true);
  };

  // Fullscreen SOS strobe scheduler + Escape shortcut
  useEffect(() => {
    if (!strobeOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setStrobeOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (strobeStyle === 'steady' || prefersReduced) {
      setStrobeFlashOn(true);
      return () => {
        window.removeEventListener('keydown', handleKeyDown);
      };
    }

    let timer: number | undefined;
    let cancelled = false;

    if (strobeStyle === 'red-white') {
      const tick = () => {
        if (cancelled) return;
        setStrobeColorAlt((prev) => !prev);
        setStrobeFlashOn(true);
        timer = window.setTimeout(tick, 320);
      };
      tick();
    } else {
      const timeline = buildSosMorseTimeline(160);
      let idx = 0;
      const run = () => {
        if (cancelled) return;
        const pulse = timeline[idx];
        setStrobeFlashOn(pulse.active);
        idx = (idx + 1) % timeline.length;
        timer = window.setTimeout(run, pulse.durationMs);
      };
      run();
    }

    return () => {
      cancelled = true;
      if (timer) window.clearTimeout(timer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [strobeOpen, strobeStyle]);

  const smsText = useMemo(
    () =>
      buildSosSmsMessage({
        cityLabel: [city.name, city.region].filter(Boolean).join(', '),
        latitude: city.latitude,
        longitude: city.longitude,
        risk,
        unitSystem,
        emergencyType,
        peopleCount,
        batteryPct,
        extraNotes,
      }),
    [city, risk, unitSystem, emergencyType, peopleCount, batteryPct, extraNotes]
  );

  const handleCopySms = async () => {
    try {
      await navigator.clipboard.writeText(smsText);
      setCopiedSms(true);
      window.setTimeout(() => setCopiedSms(false), 2200);
    } catch {
      setCopiedSms(false);
    }
  };

  const allKitItems = useMemo(
    () => [...WINTER_72H_KIT, ...customItems],
    [customItems]
  );
  const filteredKitItems = useMemo(
    () =>
      kitCategoryFilter === 'all'
        ? allKitItems
        : allKitItems.filter((item) => item.category === kitCategoryFilter),
    [allKitItems, kitCategoryFilter]
  );

  const packedCount = allKitItems.filter((item) => checkedIds.includes(item.id)).length;
  const packedPct = Math.round((packedCount / Math.max(1, allKitItems.length)) * 100);

  const toggleKitItem = (id: string) => {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleAddKitItem = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = newKitLabel.trim();
    if (cleaned.length < 2) return;
    const item: EmergencyKitItem = {
      id: `custom-${Date.now()}`,
      category: 'Heat & Shelter',
      label: cleaned,
      detail: 'Custom household preparedness item',
      essential: false,
    };
    setCustomItems((prev) => [...prev, item]);
    setNewKitLabel('');
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="fg-panel p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-xl">
            Offline Survival Triage & SOS Distress Toolkit
          </h1>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
            100% client-side protocols, acoustic 3 kHz rescue whistle synthesizer, optical strobe beacon, and GPS SMS distress builder.
          </p>
        </div>
        <RiskBadge level="safe" label="OFFLINE READY" />
      </section>

      {/* Main Two-Column Tactical Layout */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left 7 Cols: Interactive Survival Triage Decision Tree */}
        <div className="lg:col-span-7 min-w-0 fg-panel p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display font-bold text-lg flex items-center gap-2">
              <ShieldAlert className="w-5 h-5" style={{ color: 'var(--accent)' }} />
              <span>Interactive Winter Field Triage</span>
            </h2>
            {history.length > 1 && (
              <button
                type="button"
                onClick={() => selectProtocol(activeProtocolId)}
                className="fg-btn-secondary px-2.5 py-1 text-xs flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restart</span>
              </button>
            )}
          </div>

          {/* 4 Scenario Selector Tabs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {TRIAGE_PROTOCOLS.map((proto) => {
              const active = proto.id === activeProtocolId;
              return (
                <button
                  key={proto.id}
                  type="button"
                  onClick={() => selectProtocol(proto.id)}
                  className="p-3 rounded text-left transition-colors"
                  style={{
                    backgroundColor: active
                      ? 'var(--accent-soft)'
                      : 'var(--bg-inset)',
                    border: active
                      ? 'var(--panel-border-width) solid var(--accent)'
                      : '1px solid var(--border-subtle)',
                  }}
                >
                  <div
                    className="font-display font-bold text-sm"
                    style={{ color: active ? 'var(--accent)' : 'var(--text-primary)' }}
                  >
                    {proto.title}
                  </div>
                  <div
                    className="text-xs mt-0.5 line-clamp-1"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {proto.subtitle}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Triage Path Breadcrumbs */}
          {history.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-mono-telemetry">
              <span style={{ color: 'var(--text-muted)' }}>Path:</span>
              {history.slice(1).map((step, i) => (
                <span
                  key={`${step.nodeId}-${i}`}
                  className="px-2 py-0.5 rounded-sm"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  {i + 1}. {step.choiceLabel?.slice(0, 38)}
                  {(step.choiceLabel?.length ?? 0) > 38 ? '...' : ''}
                </span>
              ))}
            </div>
          )}

          {/* Active Question OR Clinical Outcome */}
          {currentNode.question && currentNode.options ? (
            <div className="fg-panel-inset p-4 sm:p-5 space-y-4">
              <div className="space-y-1.5">
                <div
                  className="text-xs font-mono-telemetry uppercase font-semibold"
                  style={{ color: 'var(--accent)' }}
                >
                  Assessment Step {history.length}
                </div>
                <h3 className="font-display font-bold text-lg leading-snug">
                  {currentNode.question}
                </h3>
                {currentNode.detail && (
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    {currentNode.detail}
                  </p>
                )}
              </div>

              <div className="space-y-2.5">
                {currentNode.options.map((opt) => {
                  const toneColor =
                    opt.tone === 'critical'
                      ? 'var(--sev-critical-border)'
                      : opt.tone === 'warning'
                        ? 'var(--sev-high-border)'
                        : 'var(--border-strong)';
                  return (
                    <button
                      key={opt.nextNodeId + opt.label}
                      type="button"
                      onClick={() => advanceTriage(opt.nextNodeId, opt.label)}
                      className="w-full p-3.5 rounded text-left text-sm font-medium transition-colors flex items-center justify-between gap-3"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        border: `1px solid ${toneColor}`,
                        color: 'var(--text-primary)',
                      }}
                    >
                      <span>{opt.label}</span>
                      <span
                        className="text-xs font-mono-telemetry shrink-0"
                        style={{ color: 'var(--accent)' }}
                      >
                        SELECT →
                      </span>
                    </button>
                  );
                })}
              </div>

              {history.length > 1 && (
                <button
                  type="button"
                  onClick={stepBackTriage}
                  className="text-xs font-semibold hover:underline"
                  style={{ color: 'var(--text-muted)' }}
                >
                  ← Back to previous question
                </button>
              )}
            </div>
          ) : currentNode.outcome ? (
            <div
              className="p-4 sm:p-5 rounded space-y-4"
              style={{
                backgroundColor: getRiskCssVars(currentNode.outcome.severity).bg,
                border: `1px solid ${getRiskCssVars(currentNode.outcome.severity).border}`,
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className="px-2.5 py-0.5 text-xs font-mono-telemetry font-bold rounded-sm"
                  style={{
                    backgroundColor: getRiskCssVars(currentNode.outcome.severity).solid,
                    color: '#ffffff',
                  }}
                >
                  {currentNode.outcome.urgency}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setEmergencyType(activeProtocol.title);
                    beaconSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="fg-btn-danger px-2.5 py-1 text-xs"
                >
                  Load Into SOS SMS
                </button>
              </div>

              <h3 className="font-display font-bold text-xl">
                {currentNode.outcome.headline}
              </h3>

              <div className="space-y-2">
                <div className="text-xs font-mono-telemetry uppercase font-bold">
                  Immediate Field Steps
                </div>
                <ol className="space-y-2 list-decimal list-inside text-sm leading-relaxed">
                  {currentNode.outcome.immediateSteps.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
              </div>

              <div
                className="p-3.5 rounded space-y-1.5"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  border: '1px solid var(--sev-critical-border)',
                }}
              >
                <div
                  className="text-xs font-mono-telemetry uppercase font-bold flex items-center gap-1.5"
                  style={{ color: 'var(--sev-critical-text)' }}
                >
                  <AlertOctagon className="w-4 h-4" />
                  <span>Critical Do-Not-Do Warnings</span>
                </div>
                <ul className="space-y-1 text-xs leading-relaxed">
                  {currentNode.outcome.doNotDo.map((rule, i) => (
                    <li key={i}>• {rule}</li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={stepBackTriage}
                className="fg-btn-secondary px-3 py-1.5 text-xs"
              >
                ← Re-evaluate Previous Step
              </button>
            </div>
          ) : null}
        </div>

        {/* Right 5 Cols: Web Audio SOS Whistle + Strobe Beacon + SMS Generator */}
        <div ref={beaconSectionRef} className="lg:col-span-5 min-w-0 space-y-5">
          {/* SOS Acoustic & Optical Beacon Panel */}
          <div className="fg-panel p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display font-bold text-lg flex items-center gap-2">
                <Volume2 className="w-5 h-5" style={{ color: 'var(--sev-critical)' }} />
                <span>SOS Audio & Strobe Beacon</span>
              </h2>
              <RiskBadge
                level={audioActive ? 'critical' : 'safe'}
                label={audioActive ? 'TRANSMITTING' : 'STANDBY'}
              />
            </div>

            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              Generates a piercing 3,000 Hz dual-tone rescue whistle via Web Audio API in ITU SOS Morse code (··· --- ···) without cellular or internet connectivity.
            </p>

            {/* Morse Visual Indicator */}
            <div className="fg-panel-inset p-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 font-mono-telemetry text-xs sm:text-sm font-bold">
                {['S (···)', 'O (---)', 'S (···)'].map((seg, idx) => {
                  const lit = audioActive && activePulse?.active && activePulse.letterIndex === idx;
                  return (
                    <span
                      key={seg + idx}
                      className="px-2 py-1 rounded-sm transition-colors"
                      style={{
                        backgroundColor: lit
                          ? 'var(--sev-critical)'
                          : 'var(--bg-elevated)',
                        color: lit ? '#ffffff' : 'var(--text-muted)',
                      }}
                    >
                      {seg}
                    </span>
                  );
                })}
              </div>
              <span
                className="text-[11px] font-mono-telemetry"
                style={{ color: 'var(--text-muted)' }}
              >
                3.0 kHz
              </span>
            </div>

            {/* Audio Mode Toggle & Trigger */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() =>
                  audioActive && audioMode === 'sos-morse'
                    ? startOrStopAudio()
                    : startOrStopAudio('sos-morse')
                }
                className={
                  audioActive && audioMode === 'sos-morse'
                    ? 'fg-btn-danger py-2.5 px-3 text-xs flex items-center justify-center gap-1.5'
                    : 'fg-btn-primary py-2.5 px-3 text-xs flex items-center justify-center gap-1.5'
                }
              >
                {audioActive && audioMode === 'sos-morse' ? (
                  <VolumeX className="w-4 h-4 shrink-0" />
                ) : (
                  <Volume2 className="w-4 h-4 shrink-0" />
                )}
                <span>
                  {audioActive && audioMode === 'sos-morse'
                    ? 'Stop SOS Audio'
                    : 'Play SOS Morse'}
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  audioActive && audioMode === 'continuous-whistle'
                    ? startOrStopAudio()
                    : startOrStopAudio('continuous-whistle')
                }
                className={
                  audioActive && audioMode === 'continuous-whistle'
                    ? 'fg-btn-danger py-2.5 px-3 text-xs flex items-center justify-center gap-1.5'
                    : 'fg-btn-secondary py-2.5 px-3 text-xs flex items-center justify-center gap-1.5'
                }
              >
                {audioActive && audioMode === 'continuous-whistle' ? (
                  <VolumeX className="w-4 h-4 shrink-0" />
                ) : (
                  <Volume2 className="w-4 h-4 shrink-0" />
                )}
                <span>
                  {audioActive && audioMode === 'continuous-whistle'
                    ? 'Stop Whistle'
                    : 'Steady Whistle'}
                </span>
              </button>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="sos-volume-slider" className="font-semibold">
                  Whistle Output Gain
                </label>
                <span className="font-mono-telemetry">{Math.round(volume * 100)}%</span>
              </div>
              <input
                id="sos-volume-slider"
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={volume}
                onChange={(e) => {
                  const next = parseFloat(e.target.value);
                  setVolume(next);
                  engineRef.current?.setVolume(next);
                }}
                className="w-full accent-sky-400"
              />
            </div>

            {audioError && (
              <p className="text-xs" style={{ color: 'var(--sev-critical-text)' }}>
                {audioError}
              </p>
            )}

            {/* Fullscreen Strobe Launcher */}
            <div
              className="pt-3 space-y-2.5"
              style={{ borderTop: '1px solid var(--border-subtle)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="strobe-pattern" className="text-xs font-semibold">
                  Optical Beacon Pattern
                </label>
                <select
                  id="strobe-pattern"
                  value={strobeStyle}
                  onChange={(e) =>
                    setStrobeStyle(
                      e.target.value as 'sos-white' | 'red-white' | 'steady'
                    )
                  }
                  className="fg-input px-2 py-1 text-xs"
                >
                  <option value="sos-white">SOS White Strobe</option>
                  <option value="red-white">Rescue Red / White Flash</option>
                  <option value="steady">Steady High-Luminance (No Flash)</option>
                </select>
              </div>

              <button
                type="button"
                onClick={() => setStrobeOpen(true)}
                className="fg-btn-danger w-full py-2.5 px-4 text-xs flex items-center justify-center gap-2"
              >
                <Flashlight className="w-4 h-4" />
                <span>Launch Fullscreen Visual Strobe</span>
              </button>
            </div>
          </div>

          {/* Emergency SMS Distress Template Generator */}
          <div className="fg-panel p-5 space-y-3.5">
            <h2 className="font-display font-bold text-base flex items-center gap-2">
              <MessageSquareWarning
                className="w-4 h-4"
                style={{ color: 'var(--accent)' }}
              />
              <span>GPS + Wind Chill SOS SMS Builder</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="sm:col-span-3 space-y-1">
                <label htmlFor="sms-type" className="block text-xs font-semibold">
                  Emergency Type
                </label>
                <input
                  id="sms-type"
                  type="text"
                  value={emergencyType}
                  onChange={(e) => setEmergencyType(e.target.value)}
                  className="fg-input w-full px-2.5 py-1.5 text-sm"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="sms-people" className="block text-xs font-semibold">
                  People
                </label>
                <input
                  id="sms-people"
                  type="number"
                  min={1}
                  max={50}
                  value={peopleCount}
                  onChange={(e) => setPeopleCount(Math.max(1, Number(e.target.value) || 1))}
                  className="fg-input w-full px-2.5 py-1.5 text-sm font-mono-telemetry"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="sms-battery" className="block text-xs font-semibold">
                  Battery %
                </label>
                <input
                  id="sms-battery"
                  type="number"
                  min={1}
                  max={100}
                  value={batteryPct}
                  onChange={(e) =>
                    setBatteryPct(Math.max(1, Math.min(100, Number(e.target.value) || 1)))
                  }
                  className="fg-input w-full px-2.5 py-1.5 text-sm font-mono-telemetry"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="sms-notes" className="block text-xs font-semibold">
                  Vehicle / Note
                </label>
                <input
                  id="sms-notes"
                  type="text"
                  value={extraNotes}
                  onChange={(e) => setExtraNotes(e.target.value)}
                  placeholder="Blue sedan"
                  className="fg-input w-full px-2.5 py-1.5 text-sm"
                />
              </div>
            </div>

            <pre
              className="fg-panel-inset p-3 text-xs font-mono-telemetry whitespace-pre-wrap break-all overflow-x-auto max-w-full leading-relaxed select-all"
              aria-label="Generated SOS SMS message"
            >
              {smsText}
            </pre>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleCopySms}
                className="fg-btn-primary py-2 px-3 text-xs flex items-center justify-center gap-1.5"
              >
                {copiedSms ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedSms ? 'Copied!' : 'Copy SOS Text'}</span>
              </button>

              <a
                href={`sms:?&body=${encodeURIComponent(smsText)}`}
                className="fg-btn-secondary py-2 px-3 text-xs flex items-center justify-center gap-1.5 no-underline"
              >
                <MessageSquareWarning className="w-3.5 h-3.5" />
                <span>Open SMS App</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 72-Hour Winter Preparedness Checklist */}
      <section className="fg-panel p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-lg flex items-center gap-2">
              <Backpack className="w-5 h-5" style={{ color: 'var(--accent)' }} />
              <span>72-Hour Winter Emergency Kit Checklist</span>
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
              Progress persists automatically offline in browser storage.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono-telemetry text-xs font-bold px-2.5 py-1 rounded-sm fg-panel-inset">
              Readiness: {packedCount}/{allKitItems.length} ({packedPct}%)
            </span>
            <select
              aria-label="Filter checklist by category"
              value={kitCategoryFilter}
              onChange={(e) => setKitCategoryFilter(e.target.value)}
              className="fg-input px-2.5 py-1.5 text-xs"
            >
              <option value="all">All Categories</option>
              <option value="Heat & Shelter">Heat & Shelter</option>
              <option value="Water & Food">Water & Food</option>
              <option value="Power & Comms">Power & Comms</option>
              <option value="Medical & CO">Medical & CO</option>
              <option value="Vehicle Kit">Vehicle Kit</option>
            </select>
            <button
              type="button"
              onClick={() => setCheckedIds([])}
              className="fg-btn-secondary px-2.5 py-1.5 text-xs"
            >
              Clear Checks
            </button>
          </div>
        </div>

        {/* 2-Column Card Grid for Checklist (avoids raw single bullet list) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredKitItems.map((item) => {
            const checked = checkedIds.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => toggleKitItem(item.id)}
                className="fg-panel-inset p-3 text-left flex items-start gap-3 transition-colors"
                style={
                  checked
                    ? {
                        borderColor: 'var(--sev-safe-border)',
                        backgroundColor: 'var(--sev-safe-bg)',
                      }
                    : undefined
                }
                aria-pressed={checked}
              >
                {checked ? (
                  <CheckSquare
                    className="w-5 h-5 shrink-0 mt-0.5"
                    style={{ color: 'var(--sev-safe)' }}
                  />
                ) : (
                  <Square
                    className="w-5 h-5 shrink-0 mt-0.5"
                    style={{ color: 'var(--text-muted)' }}
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`text-sm font-semibold ${checked ? 'line-through opacity-80' : ''}`}
                    >
                      {item.label}
                    </span>
                    <span
                      className="text-[10px] font-mono-telemetry px-1.5 py-0.5 rounded-sm"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        color: 'var(--text-muted)',
                      }}
                    >
                      {item.category}
                    </span>
                  </div>
                  <p
                    className="text-xs mt-1 leading-relaxed"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {item.detail}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        <form onSubmit={handleAddKitItem} className="flex flex-col sm:flex-row gap-2 pt-1">
          <label htmlFor="custom-kit-input" className="sr-only">
            Add custom emergency kit item
          </label>
          <input
            id="custom-kit-input"
            type="text"
            value={newKitLabel}
            onChange={(e) => setNewKitLabel(e.target.value)}
            placeholder="Add custom item (e.g. Insulin cold pack, infant formula, spare pet coat)..."
            className="fg-input flex-1 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="fg-btn-secondary px-4 py-2 text-xs flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Add Kit Item</span>
          </button>
        </form>
      </section>

      {/* Fullscreen High-Luminance SOS Strobe Overlay */}
      {strobeOpen && (
        <div
          className="fixed inset-0 z-[9999] flex flex-col items-center justify-between p-6 select-none"
          role="dialog"
          aria-modal="true"
          aria-label="Fullscreen SOS optical beacon"
          style={{
            backgroundColor: !strobeFlashOn
              ? '#05080f'
              : strobeStyle === 'red-white' && strobeColorAlt
                ? '#dc2626'
                : '#ffffff',
            color:
              !strobeFlashOn || (strobeStyle === 'red-white' && strobeColorAlt)
                ? '#ffffff'
                : '#05080f',
          }}
        >
          <div className="font-mono-telemetry text-xs font-bold uppercase tracking-widest px-3 py-1 rounded bg-black/80 text-white text-center">
            FROSTGUARD OPTICAL SOS BEACON · {Math.abs(city.latitude).toFixed(4)}°
            {city.latitude >= 0 ? 'N' : 'S'}, {Math.abs(city.longitude).toFixed(4)}°
            {city.longitude >= 0 ? 'E' : 'W'}
          </div>

          <div className="text-center space-y-2">
            <div className="font-display font-bold text-6xl sm:text-8xl tracking-widest">
              S · O · S
            </div>
            <div className="font-mono-telemetry text-sm font-semibold">
              {strobeStyle === 'steady'
                ? 'STEADY HIGH-LUMINANCE SIGNAL'
                : 'ACTIVE DISTRESS STROBE'}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => startOrStopAudio(audioActive ? undefined : 'sos-morse')}
              className="px-5 py-3 rounded font-semibold text-sm bg-slate-900 text-white border-2 border-white flex items-center gap-2"
            >
              {audioActive ? (
                <VolumeX className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
              <span>{audioActive ? 'Mute Audio Whistle' : 'Sync 3 kHz Whistle'}</span>
            </button>

            <button
              type="button"
              onClick={() => setStrobeOpen(false)}
              className="px-6 py-3 rounded font-bold text-sm bg-red-600 text-white border-2 border-white flex items-center gap-2"
            >
              <X className="w-4 h-4" />
              <span>EXIT BEACON (ESC)</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
