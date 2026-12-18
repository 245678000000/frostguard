import { describe, expect, it } from 'vitest';
import {
  assessBlackIceRisk,
  assessFrostbiteWindow,
  assessPowerOutageRisk,
  calculateNwsWindChillF,
  celsiusToFahrenheit,
  determineOverallThreatLevel,
  evaluateWinterRisk,
  fahrenheitToCelsius,
  kmhToMph,
} from '../winterEngine';
import { buildOfflineFallbackTelemetry, PRESET_CITIES } from '../../services/weatherApi';

describe('NWS Wind Chill & Unit Conversions', () => {
  it('converts temperature and wind units accurately', () => {
    expect(celsiusToFahrenheit(0)).toBeCloseTo(32, 4);
    expect(celsiusToFahrenheit(-40)).toBeCloseTo(-40, 4);
    expect(fahrenheitToCelsius(32)).toBeCloseTo(0, 4);
    expect(kmhToMph(16.09344)).toBeCloseTo(10, 2);
  });

  it('matches official NOAA/NWS Wind Chill chart reference points', () => {
    // 0°F at 15 mph -> -19°F on NWS chart
    const r1 = calculateNwsWindChillF(0, 15);
    expect(r1.applicable).toBe(true);
    expect(Math.round(r1.windChillF)).toBe(-19);

    // -10°F at 25 mph -> -37°F on NWS chart
    const r2 = calculateNwsWindChillF(-10, 25);
    expect(r2.applicable).toBe(true);
    expect(Math.round(r2.windChillF)).toBe(-37);

    // 20°F at 10 mph -> 9°F on NWS chart
    const r3 = calculateNwsWindChillF(20, 10);
    expect(r3.applicable).toBe(true);
    expect(Math.round(r3.windChillF)).toBe(9);
  });

  it('returns raw air temperature when outside NWS formula boundaries', () => {
    const warm = calculateNwsWindChillF(55, 20);
    expect(warm.applicable).toBe(false);
    expect(warm.windChillF).toBe(55);

    const calm = calculateNwsWindChillF(10, 2.5);
    expect(calm.applicable).toBe(false);
    expect(calm.windChillF).toBe(10);
  });
});

describe('Frostbite Window Classification', () => {
  it('categorizes extreme polar wind chills into < 5 min and 10 min windows', () => {
    const extreme = assessFrostbiteWindow(-58);
    expect(extreme.windowText).toBe('< 5 min');
    expect(extreme.level).toBe('critical');

    const severe = assessFrostbiteWindow(-40);
    expect(severe.windowText).toBe('10 min');
    expect(severe.level).toBe('critical');
  });

  it('categorizes moderate to safe wind chills accurately', () => {
    expect(assessFrostbiteWindow(-22).windowText).toBe('30 min');
    expect(assessFrostbiteWindow(-5).windowText).toBe('30-60 min');
    expect(assessFrostbiteWindow(10).windowText).toBe('60+ min');
    expect(assessFrostbiteWindow(28).level).toBe('safe');
  });
});

describe('Black Ice, Power Outage & Composite Threat Engine', () => {
  it('flags critical black ice during freezing rain near 0C', () => {
    const ice = assessBlackIceRisk({
      tempC: -0.8,
      humidityPct: 92,
      precipitationMm: 1.8,
      snowfallCm: 0.4,
      weatherCode: 66,
    });
    expect(ice.level).toBe('critical');
    expect(ice.score).toBeGreaterThanOrEqual(75);
  });

  it('caps black ice risk when well above freezing', () => {
    const warmDry = assessBlackIceRisk({
      tempC: 9,
      humidityPct: 45,
      precipitationMm: 0,
      snowfallCm: 0,
      weatherCode: 0,
    });
    expect(warmDry.level).toBe('safe');
    expect(warmDry.score).toBeLessThanOrEqual(12);
  });

  it('flags severe power outage risk during freezing rain + high gusts', () => {
    const grid = assessPowerOutageRisk({
      tempC: -2,
      windKmh: 55,
      windGustsKmh: 82,
      snowfallCm: 1.5,
      weatherCode: 67,
    });
    expect(grid.level).toBe('critical');
    expect(grid.score).toBeGreaterThanOrEqual(75);
  });

  it('evaluates full offline fallback telemetry for Minneapolis into EMERGENCY', () => {
    const minneapolis = PRESET_CITIES.find((c) => c.id === 'minneapolis')!;
    const telemetry = buildOfflineFallbackTelemetry(minneapolis);
    const report = evaluateWinterRisk(telemetry);

    expect(report.windChillApplicable).toBe(true);
    expect(report.windChillF).toBeLessThan(report.tempF);
    expect(report.threatLevel).toBe('EMERGENCY');
    expect(determineOverallThreatLevel(report)).toBe('EMERGENCY');
  });
});
