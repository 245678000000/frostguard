import type {
  FrostbiteAssessment,
  HazardScoreAssessment,
  ThreatBannerLevel,
  WeatherTelemetry,
  WinterRiskReport,
} from '../types/emergency';

export function celsiusToFahrenheit(c: number): number {
  return (c * 9) / 5 + 32;
}

export function fahrenheitToCelsius(f: number): number {
  return ((f - 32) * 5) / 9;
}

export function kmhToMph(kmh: number): number {
  return kmh * 0.621371;
}

export function mphToKmh(mph: number): number {
  return mph / 0.621371;
}

export function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * Official U.S. National Weather Service (NWS) Wind Chill formula.
 * Valid when air temperature <= 50°F (10°C) and wind speed >= 3 mph (4.8 km/h).
 */
export function calculateNwsWindChillF(tempF: number, windMph: number): {
  windChillF: number;
  applicable: boolean;
} {
  if (tempF > 50 || windMph < 3) {
    return { windChillF: round1(tempF), applicable: false };
  }

  const windFactor = Math.pow(windMph, 0.16);
  const raw =
    35.74 +
    0.6215 * tempF -
    35.75 * windFactor +
    0.4275 * tempF * windFactor;

  return { windChillF: round1(raw), applicable: true };
}

export function assessFrostbiteWindow(windChillF: number): FrostbiteAssessment {
  if (windChillF <= -55) {
    return {
      windowText: '< 5 min',
      minutesEstimate: 5,
      level: 'critical',
      label: 'Life-Threatening Frostbite',
      guidance:
        'Exposed skin freezes in under 5 minutes. Suspend non-essential outdoor exposure immediately.',
    };
  }
  if (windChillF <= -35) {
    return {
      windowText: '10 min',
      minutesEstimate: 10,
      level: 'critical',
      label: 'Extreme Frostbite Hazard',
      guidance:
        'Exposed cheeks, nose, and fingers freeze within 10 minutes. Full face shielding and insulated mitts mandatory.',
    };
  }
  if (windChillF <= -18) {
    return {
      windowText: '30 min',
      minutesEstimate: 30,
      level: 'high',
      label: 'Severe Frostbite Warning',
      guidance:
        'Frostbite develops on exposed skin in 30 minutes or less. Limit outdoor work shifts and check extremities.',
    };
  }
  if (windChillF <= 0) {
    return {
      windowText: '30-60 min',
      minutesEstimate: 45,
      level: 'moderate',
      label: 'Elevated Cold Injury Risk',
      guidance:
        'Prolonged exposure causes numbness and superficial frostnip. Layer windproof outer shells and stay dry.',
    };
  }
  if (windChillF <= 15) {
    return {
      windowText: '60+ min',
      minutesEstimate: 60,
      level: 'low',
      label: 'Extended Exposure Caution',
      guidance:
        'Hypothermia risk rises with wet clothing or inactivity. Carry dry thermal layers and warm hydration.',
    };
  }
  return {
    windowText: 'Minimal',
    minutesEstimate: null,
    level: 'safe',
    label: 'Low Cold-Injury Risk',
    guidance:
      'Standard winter outerwear is sufficient for brief outdoor activity; monitor overnight temperature drops.',
  };
}

const FREEZING_PRECIP_CODES = new Set([56, 57, 66, 67]);
const RAIN_CODES = new Set([51, 53, 55, 61, 63, 65, 80, 81, 82]);
const SNOW_CODES = new Set([71, 73, 75, 77, 85, 86]);
const FOG_CODES = new Set([45, 48]);

export function describeWmoWeatherCode(code: number): string {
  const map: Record<number, string> = {
    0: 'Clear Arctic Sky',
    1: 'Mainly Clear',
    2: 'Partly Cloudy',
    3: 'Overcast',
    45: 'Dense Fog',
    48: 'Freezing Rime Fog',
    51: 'Light Drizzle',
    53: 'Moderate Drizzle',
    55: 'Heavy Drizzle',
    56: 'Light Freezing Drizzle',
    57: 'Dense Freezing Drizzle',
    61: 'Light Rain',
    63: 'Moderate Rain',
    65: 'Heavy Rain',
    66: 'Light Freezing Rain',
    67: 'Heavy Freezing Rain',
    71: 'Light Snowfall',
    73: 'Moderate Snowfall',
    75: 'Heavy Snowstorm',
    77: 'Blowing Snow Grains',
    80: 'Light Rain Showers',
    81: 'Moderate Rain Showers',
    82: 'Violent Rain Showers',
    85: 'Snow Squalls',
    86: 'Heavy Blizzard Squalls',
    95: 'Winter Thunderstorm',
  };
  return map[code] ?? 'Winter Precipitation';
}

export function assessBlackIceRisk(params: {
  tempC: number;
  humidityPct: number;
  precipitationMm: number;
  snowfallCm: number;
  weatherCode: number;
}): HazardScoreAssessment {
  const { tempC, humidityPct, precipitationMm, snowfallCm, weatherCode } = params;
  let score = 0;

  if (tempC >= -4 && tempC <= 1.5) {
    score += 36;
  } else if (tempC >= -10 && tempC < -4) {
    score += 24;
  } else if (tempC > 1.5 && tempC <= 3.5) {
    score += 18;
  } else if (tempC < -10) {
    score += 14;
  }

  if (FREEZING_PRECIP_CODES.has(weatherCode)) {
    score += 45;
  } else if (RAIN_CODES.has(weatherCode) && tempC <= 2.5) {
    score += 28;
  } else if (SNOW_CODES.has(weatherCode)) {
    score += 22;
  } else if (FOG_CODES.has(weatherCode) && tempC <= 1) {
    score += 22;
  }

  if (precipitationMm > 0.2) {
    score += 14;
  }
  if (snowfallCm > 0.2) {
    score += 10;
  }
  if (humidityPct >= 85 && tempC <= 2) {
    score += 12;
  } else if (humidityPct >= 70 && tempC <= 1) {
    score += 6;
  }

  if (tempC > 5) {
    score = Math.min(score, 12);
  }

  const clamped = Math.max(0, Math.min(100, Math.round(score)));

  if (clamped >= 75) {
    return {
      score: clamped,
      level: 'critical',
      label: 'Critical Black Ice',
      summary: 'Glaze ice forming rapidly on bridges, ramps, and shaded arterial roads.',
      advisory: 'Avoid non-emergency driving. Maintain 10-second following gaps and carry traction aid.',
    };
  }
  if (clamped >= 50) {
    return {
      score: clamped,
      level: 'high',
      label: 'High Slick-Road Risk',
      summary: 'Refreezing meltwater and compacted snow create hidden low-friction patches.',
      advisory: 'Reduce highway speeds by 35%. Brake early before intersections and overpasses.',
    };
  }
  if (clamped >= 25) {
    return {
      score: clamped,
      level: 'moderate',
      label: 'Patchy Ice Caution',
      summary: 'Isolated frost slicks possible on untreated side streets and bridge decks.',
      advisory: 'Watch for glossy dark asphalt and test braking gently at low speed.',
    };
  }
  return {
    score: clamped,
    level: 'safe',
    label: 'Low Surface Ice Risk',
    summary: 'Road surface temperatures currently limit widespread black ice formation.',
    advisory: 'Continue monitoring shaded valleys and overnight radiative cooling.',
  };
}

export function assessPowerOutageRisk(params: {
  tempC: number;
  windKmh: number;
  windGustsKmh: number;
  snowfallCm: number;
  weatherCode: number;
}): HazardScoreAssessment {
  const { tempC, windKmh, windGustsKmh, snowfallCm, weatherCode } = params;
  let score = 0;

  const peakWind = Math.max(windKmh, windGustsKmh);
  if (peakWind >= 75) {
    score += 42;
  } else if (peakWind >= 55) {
    score += 30;
  } else if (peakWind >= 40) {
    score += 18;
  } else if (peakWind >= 28) {
    score += 9;
  }

  if (FREEZING_PRECIP_CODES.has(weatherCode)) {
    score += 42;
  } else if (snowfallCm >= 2.0 && tempC >= -4) {
    score += 28;
  } else if (snowfallCm >= 3.0) {
    score += 18;
  } else if (snowfallCm >= 0.5) {
    score += 10;
  }

  if (tempC <= -25) {
    score += 24;
  } else if (tempC <= -15) {
    score += 15;
  } else if (tempC <= -8) {
    score += 7;
  }

  const clamped = Math.max(0, Math.min(100, Math.round(score)));

  if (clamped >= 75) {
    return {
      score: clamped,
      level: 'critical',
      label: 'Severe Grid Disruption Risk',
      summary: 'High winds, ice/heavy snow loading, or extreme heating demand threaten distribution lines.',
      advisory: 'Charge backup banks to 100%, stage flashlights, and verify safe outdoor generator placement.',
    };
  }
  if (clamped >= 50) {
    return {
      score: clamped,
      level: 'high',
      label: 'Elevated Outage Risk',
      summary: 'Gusty winter weather and line strain may trigger localized feeder outages.',
      advisory: 'Keep devices topped off, locate warming centers, and drip vulnerable exterior pipes.',
    };
  }
  if (clamped >= 25) {
    return {
      score: clamped,
      level: 'moderate',
      label: 'Watch Grid Stability',
      summary: 'Moderate winter load with minor risk of brief flicker or branch contact.',
      advisory: 'Verify battery backups and keep portable radio / offline survival kit accessible.',
    };
  }
  return {
    score: clamped,
    level: 'safe',
    label: 'Nominal Grid Load',
    summary: 'Current wind and precipitation loads remain within standard winter tolerances.',
    advisory: 'Standard preparedness posture.',
  };
}

export function determineOverallThreatLevel(params: {
  frostbite: FrostbiteAssessment;
  blackIce: HazardScoreAssessment;
  powerOutage: HazardScoreAssessment;
}): ThreatBannerLevel {
  const { frostbite, blackIce, powerOutage } = params;

  if (
    frostbite.level === 'critical' ||
    blackIce.level === 'critical' ||
    powerOutage.level === 'critical'
  ) {
    return 'EMERGENCY';
  }
  if (
    frostbite.level === 'high' ||
    blackIce.level === 'high' ||
    powerOutage.level === 'high'
  ) {
    return 'WARNING';
  }
  if (
    frostbite.level === 'moderate' ||
    blackIce.level === 'moderate' ||
    powerOutage.level === 'moderate'
  ) {
    return 'ADVISORY';
  }
  return 'NORMAL';
}

export function evaluateWinterRisk(telemetry: WeatherTelemetry): WinterRiskReport {
  const tempF = round1(celsiusToFahrenheit(telemetry.tempC));
  const windMph = round1(kmhToMph(telemetry.windKmh));
  const windGustsMph = round1(kmhToMph(telemetry.windGustsKmh));

  const { windChillF, applicable } = calculateNwsWindChillF(tempF, windMph);
  const windChillC = round1(fahrenheitToCelsius(windChillF));

  const frostbite = assessFrostbiteWindow(windChillF);
  const blackIce = assessBlackIceRisk({
    tempC: telemetry.tempC,
    humidityPct: telemetry.humidityPct,
    precipitationMm: telemetry.precipitationMm,
    snowfallCm: telemetry.snowfallCm,
    weatherCode: telemetry.weatherCode,
  });
  const powerOutage = assessPowerOutageRisk({
    tempC: telemetry.tempC,
    windKmh: telemetry.windKmh,
    windGustsKmh: telemetry.windGustsKmh,
    snowfallCm: telemetry.snowfallCm,
    weatherCode: telemetry.weatherCode,
  });

  const threatLevel = determineOverallThreatLevel({
    frostbite,
    blackIce,
    powerOutage,
  });

  return {
    tempC: round1(telemetry.tempC),
    tempF,
    windKmh: round1(telemetry.windKmh),
    windMph,
    windGustsKmh: round1(telemetry.windGustsKmh),
    windGustsMph,
    windChillC,
    windChillF,
    windChillApplicable: applicable,
    frostbite,
    blackIce,
    powerOutage,
    threatLevel,
    weatherDescription: describeWmoWeatherCode(telemetry.weatherCode),
  };
}
