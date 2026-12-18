import type {
  CityLocation,
  HourlyForecastPoint,
  WeatherTelemetry,
} from '../types/emergency';

export const PRESET_CITIES: CityLocation[] = [
  {
    id: 'minneapolis',
    name: 'Minneapolis',
    region: 'Minnesota',
    country: 'United States',
    latitude: 44.9778,
    longitude: -93.265,
    timezone: 'America/Chicago',
    isPreset: true,
  },
  {
    id: 'buffalo',
    name: 'Buffalo',
    region: 'New York',
    country: 'United States',
    latitude: 42.8864,
    longitude: -78.8784,
    timezone: 'America/New_York',
    isPreset: true,
  },
  {
    id: 'anchorage',
    name: 'Anchorage',
    region: 'Alaska',
    country: 'United States',
    latitude: 61.2181,
    longitude: -149.9003,
    timezone: 'America/Anchorage',
    isPreset: true,
  },
  {
    id: 'reykjavik',
    name: 'Reykjavik',
    region: 'Capital Region',
    country: 'Iceland',
    latitude: 64.1466,
    longitude: -21.9426,
    timezone: 'Atlantic/Reykjavik',
    isPreset: true,
  },
  {
    id: 'toronto',
    name: 'Toronto',
    region: 'Ontario',
    country: 'Canada',
    latitude: 43.6532,
    longitude: -79.3832,
    timezone: 'America/Toronto',
    isPreset: true,
  },
];

const CACHE_KEY_PREFIX = 'frostguard_weather_cache_v1_';

function buildSyntheticHourly(
  baseTempC: number,
  baseWindKmh: number,
  baseSnowCm: number,
  weatherCode: number
): HourlyForecastPoint[] {
  const now = new Date();
  now.setMinutes(0, 0, 0);
  const points: HourlyForecastPoint[] = [];

  for (let i = 0; i < 24; i++) {
    const t = new Date(now.getTime() + i * 3600 * 1000);
    const diurnalShift = Math.sin(((i - 4) / 24) * Math.PI * 2) * 2.8;
    const windWave = Math.cos((i / 24) * Math.PI * 2) * 6;
    const snowPulse = baseSnowCm > 0 ? Math.max(0, baseSnowCm + Math.sin(i * 0.5) * 0.7) : 0;
    points.push({
      time: t.toISOString(),
      tempC: Math.round((baseTempC + diurnalShift) * 10) / 10,
      windKmh: Math.max(4, Math.round((baseWindKmh + windWave) * 10) / 10),
      snowfallCm: Math.round(snowPulse * 10) / 10,
      precipProbability: baseSnowCm > 0 ? Math.min(95, 55 + (i % 5) * 8) : 20,
      weatherCode,
    });
  }
  return points;
}

interface OfflineProfile {
  tempC: number;
  windKmh: number;
  windGustsKmh: number;
  humidityPct: number;
  precipitationMm: number;
  snowfallCm: number;
  weatherCode: number;
  surfacePressureHpa: number;
  visibilityMeters: number;
}

const OFFLINE_CITY_PROFILES: Record<string, OfflineProfile> = {
  minneapolis: {
    tempC: -25.5,
    windKmh: 36.0,
    windGustsKmh: 56.0,
    humidityPct: 74,
    precipitationMm: 0.6,
    snowfallCm: 1.4,
    weatherCode: 73,
    surfacePressureHpa: 1024,
    visibilityMeters: 2100,
  },
  buffalo: {
    tempC: -7.2,
    windKmh: 46.0,
    windGustsKmh: 72.0,
    humidityPct: 88,
    precipitationMm: 2.8,
    snowfallCm: 4.5,
    weatherCode: 86,
    surfacePressureHpa: 996,
    visibilityMeters: 650,
  },
  anchorage: {
    tempC: -16.8,
    windKmh: 28.0,
    windGustsKmh: 44.0,
    humidityPct: 79,
    precipitationMm: 0.9,
    snowfallCm: 1.8,
    weatherCode: 73,
    surfacePressureHpa: 1004,
    visibilityMeters: 3100,
  },
  reykjavik: {
    tempC: -1.4,
    windKmh: 52.0,
    windGustsKmh: 78.0,
    humidityPct: 91,
    precipitationMm: 2.2,
    snowfallCm: 1.6,
    weatherCode: 66,
    surfacePressureHpa: 982,
    visibilityMeters: 1400,
  },
  toronto: {
    tempC: -3.1,
    windKmh: 32.0,
    windGustsKmh: 50.0,
    humidityPct: 86,
    precipitationMm: 1.5,
    snowfallCm: 1.1,
    weatherCode: 56,
    surfacePressureHpa: 1009,
    visibilityMeters: 2900,
  },
};

export function buildOfflineFallbackTelemetry(city: CityLocation): WeatherTelemetry {
  const profile: OfflineProfile = OFFLINE_CITY_PROFILES[city.id] ?? {
    tempC: -11.5,
    windKmh: 31.0,
    windGustsKmh: 48.0,
    humidityPct: 82,
    precipitationMm: 1.1,
    snowfallCm: 1.5,
    weatherCode: 73,
    surfacePressureHpa: 1011,
    visibilityMeters: 2200,
  };

  return {
    city,
    observedAt: new Date().toISOString(),
    source: 'offline-fallback',
    ...profile,
    hourly: buildSyntheticHourly(
      profile.tempC,
      profile.windKmh,
      profile.snowfallCm,
      profile.weatherCode
    ),
  };
}

function readCachedWeather(cityId: string): WeatherTelemetry | null {
  try {
    const raw = window.localStorage.getItem(`${CACHE_KEY_PREFIX}${cityId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WeatherTelemetry;
    if (typeof parsed.tempC !== 'number' || !Array.isArray(parsed.hourly)) {
      return null;
    }
    return { ...parsed, source: 'cached' };
  } catch {
    return null;
  }
}

function writeCachedWeather(cityId: string, data: WeatherTelemetry): void {
  try {
    window.localStorage.setItem(`${CACHE_KEY_PREFIX}${cityId}`, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors in restricted browsing modes
  }
}

interface OpenMeteoForecastResponse {
  current?: {
    time?: string;
    temperature_2m?: number;
    relative_humidity_2m?: number;
    precipitation?: number;
    snowfall?: number;
    weather_code?: number;
    surface_pressure?: number;
    wind_speed_10m?: number;
    wind_gusts_10m?: number;
  };
  hourly?: {
    time?: string[];
    temperature_2m?: number[];
    wind_speed_10m?: number[];
    snowfall?: number[];
    precipitation_probability?: number[];
    weather_code?: number[];
    visibility?: number[];
  };
}

export async function fetchWeatherTelemetry(
  city: CityLocation,
  options?: { forceOffline?: boolean; signal?: AbortSignal }
): Promise<WeatherTelemetry> {
  if (options?.forceOffline || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    const cached = readCachedWeather(city.id);
    return cached ?? buildOfflineFallbackTelemetry(city);
  }

  const params = new URLSearchParams({
    latitude: city.latitude.toFixed(4),
    longitude: city.longitude.toFixed(4),
    current: [
      'temperature_2m',
      'relative_humidity_2m',
      'precipitation',
      'snowfall',
      'weather_code',
      'surface_pressure',
      'wind_speed_10m',
      'wind_gusts_10m',
    ].join(','),
    hourly: [
      'temperature_2m',
      'wind_speed_10m',
      'snowfall',
      'precipitation_probability',
      'weather_code',
      'visibility',
    ].join(','),
    forecast_days: '2',
    timezone: 'auto',
  });

  const url = `https://api.open-meteo.com/v1/forecast?${params.toString()}`;

  try {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 7000);
    if (options?.signal) {
      options.signal.addEventListener('abort', () => controller.abort(), { once: true });
    }

    const res = await fetch(url, { signal: controller.signal });
    window.clearTimeout(timeoutId);

    if (!res.ok) {
      throw new Error(`Open-Meteo HTTP ${res.status}`);
    }

    const payload = (await res.json()) as OpenMeteoForecastResponse;
    const curr = payload.current;
    const hr = payload.hourly;

    if (!curr || typeof curr.temperature_2m !== 'number') {
      throw new Error('Incomplete Open-Meteo payload');
    }

    const times = hr?.time ?? [];
    const startIdx = Math.max(
      0,
      times.findIndex((t) => new Date(t).getTime() >= Date.now() - 3600 * 1000)
    );

    const hourlyPoints: HourlyForecastPoint[] = [];
    for (let i = startIdx; i < Math.min(times.length, startIdx + 24); i++) {
      hourlyPoints.push({
        time: times[i],
        tempC: hr?.temperature_2m?.[i] ?? curr.temperature_2m,
        windKmh: hr?.wind_speed_10m?.[i] ?? curr.wind_speed_10m ?? 10,
        snowfallCm: hr?.snowfall?.[i] ?? 0,
        precipProbability: hr?.precipitation_probability?.[i] ?? 0,
        weatherCode: hr?.weather_code?.[i] ?? curr.weather_code ?? 0,
      });
    }

    const currentVisibility =
      hr?.visibility?.[startIdx] ?? hr?.visibility?.[0] ?? 10000;

    const telemetry: WeatherTelemetry = {
      city,
      observedAt: curr.time ? new Date(curr.time).toISOString() : new Date().toISOString(),
      source: 'live',
      tempC: curr.temperature_2m,
      windKmh: curr.wind_speed_10m ?? 0,
      windGustsKmh: curr.wind_gusts_10m ?? curr.wind_speed_10m ?? 0,
      humidityPct: curr.relative_humidity_2m ?? 70,
      precipitationMm: curr.precipitation ?? 0,
      snowfallCm: curr.snowfall ?? 0,
      weatherCode: curr.weather_code ?? 0,
      surfacePressureHpa: Math.round(curr.surface_pressure ?? 1013),
      visibilityMeters: Math.round(currentVisibility),
      hourly:
        hourlyPoints.length > 0
          ? hourlyPoints
          : buildSyntheticHourly(
              curr.temperature_2m,
              curr.wind_speed_10m ?? 12,
              curr.snowfall ?? 0,
              curr.weather_code ?? 0
            ),
    };

    writeCachedWeather(city.id, telemetry);
    return telemetry;
  } catch {
    const cached = readCachedWeather(city.id);
    return cached ?? buildOfflineFallbackTelemetry(city);
  }
}

interface OpenMeteoGeoResult {
  id: number;
  name: string;
  admin1?: string;
  country?: string;
  latitude: number;
  longitude: number;
  timezone?: string;
}

export async function searchCitiesOpenMeteo(
  query: string,
  options?: { forceOffline?: boolean }
): Promise<CityLocation[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const localMatches = PRESET_CITIES.filter((c) =>
    `${c.name} ${c.region} ${c.country}`.toLowerCase().includes(trimmed.toLowerCase())
  );

  if (options?.forceOffline || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    return localMatches;
  }

  try {
    const params = new URLSearchParams({
      name: trimmed,
      count: '6',
      language: 'en',
      format: 'json',
    });
    const res = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?${params.toString()}`
    );
    if (!res.ok) return localMatches;
    const json = (await res.json()) as { results?: OpenMeteoGeoResult[] };
    if (!json.results?.length) return localMatches;

    return json.results.map((item) => ({
      id: `geo-${item.id}`,
      name: item.name,
      region: item.admin1 ?? '',
      country: item.country ?? '',
      latitude: item.latitude,
      longitude: item.longitude,
      timezone: item.timezone ?? 'UTC',
    }));
  } catch {
    return localMatches;
  }
}
