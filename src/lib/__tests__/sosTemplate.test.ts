import { describe, expect, it } from 'vitest';
import { buildSosMorseTimeline } from '../morseAudio';
import { buildSosSmsMessage } from '../sosTemplate';
import { evaluateWinterRisk } from '../winterEngine';
import { buildOfflineFallbackTelemetry, PRESET_CITIES } from '../../services/weatherApi';

describe('SOS Morse Audio Timeline & SMS Generator', () => {
  it('builds exact ITU SOS (... --- ...) pulse sequence and durations', () => {
    const unit = 100;
    const timeline = buildSosMorseTimeline(unit);

    const activeMarks = timeline.filter((p) => p.active).map((p) => p.symbol);
    expect(activeMarks).toEqual([
      'dot',
      'dot',
      'dot',
      'dash',
      'dash',
      'dash',
      'dot',
      'dot',
      'dot',
    ]);

    const firstDash = timeline.find((p) => p.symbol === 'dash')!;
    expect(firstDash.durationMs).toBe(300);

    const trailingWordGap = timeline[timeline.length - 1];
    expect(trailingWordGap.active).toBe(false);
    expect(trailingWordGap.durationMs).toBe(700);
  });

  it('generates structured SOS SMS template with GPS, wind chill, and OSM link', () => {
    const buffalo = PRESET_CITIES.find((c) => c.id === 'buffalo')!;
    const risk = evaluateWinterRisk(buildOfflineFallbackTelemetry(buffalo));

    const sms = buildSosSmsMessage({
      cityLabel: 'Buffalo, NY',
      latitude: 42.8864,
      longitude: -78.8784,
      risk,
      unitSystem: 'imperial',
      emergencyType: 'Stranded Vehicle',
      peopleCount: 3,
      batteryPct: 24,
      extraNotes: 'White SUV near Exit 5, exhaust cleared',
    });

    expect(sms).toContain('SOS WINTER EMERGENCY [Stranded Vehicle]');
    expect(sms).toContain('42.88640, -78.87840');
    expect(sms).toContain('Wind Chill');
    expect(sms).toContain('PEOPLE: 3 | PHONE BATT: 24%');
    expect(sms).toContain('White SUV near Exit 5');
    expect(sms).toContain('openstreetmap.org/?mlat=42.88640&mlon=-78.87840');
  });
});
