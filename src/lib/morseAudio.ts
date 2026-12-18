export interface MorsePulse {
  symbol: 'dot' | 'dash' | 'gap';
  active: boolean;
  durationMs: number;
  letterIndex: number;
}

/**
 * Generates an ITU International Morse Code timeline for SOS (... --- ...).
 * Standard ratios: dot = 1u, dash = 3u, intra-char gap = 1u, inter-char gap = 3u, word gap = 7u.
 */
export function buildSosMorseTimeline(unitMs = 150): MorsePulse[] {
  const sequence: Array<{ letter: number; marks: Array<'dot' | 'dash'> }> = [
    { letter: 0, marks: ['dot', 'dot', 'dot'] },
    { letter: 1, marks: ['dash', 'dash', 'dash'] },
    { letter: 2, marks: ['dot', 'dot', 'dot'] },
  ];

  const pulses: MorsePulse[] = [];

  sequence.forEach((group, groupIndex) => {
    group.marks.forEach((mark, markIndex) => {
      pulses.push({
        symbol: mark,
        active: true,
        durationMs: mark === 'dot' ? unitMs : unitMs * 3,
        letterIndex: group.letter,
      });

      const isLastMarkInLetter = markIndex === group.marks.length - 1;
      const isLastGroup = groupIndex === sequence.length - 1;

      if (!isLastMarkInLetter) {
        pulses.push({
          symbol: 'gap',
          active: false,
          durationMs: unitMs,
          letterIndex: group.letter,
        });
      } else if (!isLastGroup) {
        pulses.push({
          symbol: 'gap',
          active: false,
          durationMs: unitMs * 3,
          letterIndex: group.letter,
        });
      } else {
        pulses.push({
          symbol: 'gap',
          active: false,
          durationMs: unitMs * 7,
          letterIndex: group.letter,
        });
      }
    });
  });

  return pulses;
}

export type BeaconAudioMode = 'sos-morse' | 'continuous-whistle';

export class SosWhistleEngine {
  private ctx: AudioContext | null = null;
  private oscPrimary: OscillatorNode | null = null;
  private oscHarmonic: OscillatorNode | null = null;
  private gainNode: GainNode | null = null;
  private timerId: number | null = null;
  private running = false;
  private volume = 0.65;
  private frequencyHz = 3000;
  private timeline: MorsePulse[] = buildSosMorseTimeline(145);
  private stepIndex = 0;

  public start(
    mode: BeaconAudioMode,
    options?: {
      volume?: number;
      frequencyHz?: number;
      onPulseChange?: (pulse: MorsePulse | null) => void;
    }
  ): boolean {
    this.stop();

    if (typeof window === 'undefined') return false;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return false;

    this.volume = options?.volume ?? this.volume;
    this.frequencyHz = options?.frequencyHz ?? this.frequencyHz;

    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const gainNode = ctx.createGain();
    gainNode.gain.setValueAtTime(0.0001, ctx.currentTime);
    gainNode.connect(ctx.destination);

    // Rescue whistles achieve piercing audibility using a dual-tone beat around 3 kHz.
    const oscPrimary = ctx.createOscillator();
    oscPrimary.type = 'sine';
    oscPrimary.frequency.setValueAtTime(this.frequencyHz, ctx.currentTime);
    oscPrimary.connect(gainNode);

    const oscHarmonic = ctx.createOscillator();
    oscHarmonic.type = 'triangle';
    oscHarmonic.frequency.setValueAtTime(this.frequencyHz + 130, ctx.currentTime);
    const harmonicGain = ctx.createGain();
    harmonicGain.gain.setValueAtTime(0.28, ctx.currentTime);
    oscHarmonic.connect(harmonicGain);
    harmonicGain.connect(gainNode);

    oscPrimary.start();
    oscHarmonic.start();

    this.ctx = ctx;
    this.oscPrimary = oscPrimary;
    this.oscHarmonic = oscHarmonic;
    this.gainNode = gainNode;
    this.running = true;
    this.stepIndex = 0;

    if (mode === 'continuous-whistle') {
      this.setToneActive(true);
      options?.onPulseChange?.({
        symbol: 'dash',
        active: true,
        durationMs: 1000,
        letterIndex: 1,
      });
      return true;
    }

    const runStep = () => {
      if (!this.running) return;
      const pulse = this.timeline[this.stepIndex];
      this.setToneActive(pulse.active);
      options?.onPulseChange?.(pulse);
      this.stepIndex = (this.stepIndex + 1) % this.timeline.length;
      this.timerId = window.setTimeout(runStep, pulse.durationMs);
    };

    runStep();
    return true;
  }

  public setVolume(nextVolume: number): void {
    this.volume = Math.max(0.05, Math.min(1, nextVolume));
    if (this.running && this.ctx && this.gainNode) {
      const currentGain = this.gainNode.gain.value;
      if (currentGain > 0.01) {
        this.gainNode.gain.setTargetAtTime(this.volume * 0.45, this.ctx.currentTime, 0.015);
      }
    }
  }

  private setToneActive(active: boolean): void {
    if (!this.ctx || !this.gainNode) return;
    const now = this.ctx.currentTime;
    const target = active ? this.volume * 0.45 : 0.0001;
    this.gainNode.gain.cancelScheduledValues(now);
    this.gainNode.gain.setTargetAtTime(target, now, 0.008);
  }

  public stop(onPulseChange?: (pulse: MorsePulse | null) => void): void {
    this.running = false;
    if (this.timerId !== null) {
      window.clearTimeout(this.timerId);
      this.timerId = null;
    }
    try {
      this.oscPrimary?.stop();
      this.oscHarmonic?.stop();
    } catch {
      // Oscillator may already be stopped
    }
    if (this.ctx) {
      void this.ctx.close();
    }
    this.ctx = null;
    this.oscPrimary = null;
    this.oscHarmonic = null;
    this.gainNode = null;
    onPulseChange?.(null);
  }
}
