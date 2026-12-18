export type ThemeMode = 'polar' | 'glare';
export type UnitSystem = 'imperial' | 'metric';
export type AppTab = 'radar' | 'map' | 'survival' | 'dispatch';

export type HazardSeverity = 'critical' | 'high' | 'moderate';
export type RiskLevel = 'safe' | 'low' | 'moderate' | 'high' | 'critical';
export type ThreatBannerLevel = 'NORMAL' | 'ADVISORY' | 'WARNING' | 'EMERGENCY';

export type WeatherSourceMode = 'live' | 'cached' | 'offline-fallback';

export interface CityLocation {
  id: string;
  name: string;
  region: string;
  country: string;
  latitude: number;
  longitude: number;
  timezone: string;
  isPreset?: boolean;
}

export interface HourlyForecastPoint {
  time: string;
  tempC: number;
  windKmh: number;
  snowfallCm: number;
  precipProbability: number;
  weatherCode: number;
}

export interface WeatherTelemetry {
  city: CityLocation;
  observedAt: string;
  source: WeatherSourceMode;
  tempC: number;
  windKmh: number;
  windGustsKmh: number;
  humidityPct: number;
  precipitationMm: number;
  snowfallCm: number;
  weatherCode: number;
  surfacePressureHpa: number;
  visibilityMeters: number;
  hourly: HourlyForecastPoint[];
}

export interface FrostbiteAssessment {
  windowText: string;
  minutesEstimate: number | null;
  level: RiskLevel;
  label: string;
  guidance: string;
}

export interface HazardScoreAssessment {
  score: number;
  level: Exclude<RiskLevel, 'low'>;
  label: string;
  summary: string;
  advisory: string;
}

export interface WinterRiskReport {
  tempC: number;
  tempF: number;
  windKmh: number;
  windMph: number;
  windGustsKmh: number;
  windGustsMph: number;
  windChillC: number;
  windChillF: number;
  windChillApplicable: boolean;
  frostbite: FrostbiteAssessment;
  blackIce: HazardScoreAssessment;
  powerOutage: HazardScoreAssessment;
  threatLevel: ThreatBannerLevel;
  weatherDescription: string;
}

export type IncidentCategory =
  | 'black-ice'
  | 'power-outage'
  | 'stranded-vehicle'
  | 'heat-medical';

export type DispatchStatus = 'reported' | 'dispatched' | 'en_route' | 'resolved';

export interface DispatchAuditEntry {
  timestamp: string;
  note: string;
  status: DispatchStatus;
}

export interface HazardIncident {
  id: string;
  cityId: string;
  category: IncidentCategory;
  severity: HazardSeverity;
  status: DispatchStatus;
  title: string;
  locationLabel: string;
  description: string;
  latitude: number;
  longitude: number;
  affectedPeople: number;
  reportedAt: string;
  updatedAt: string;
  assignedUnitId: string | null;
  assignedShelterId: string | null;
  contactNote?: string;
  auditLog: DispatchAuditEntry[];
}

export interface WarmingCenter {
  id: string;
  cityId: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  capacity: number;
  occupied: number;
  backupPower: boolean;
  wheelchairAccessible: boolean;
  petFriendly: boolean;
  hotMeals: boolean;
  chargingStations: boolean;
  phone: string;
  status: 'open' | 'near-capacity' | 'standby';
}

export interface ResponseUnit {
  id: string;
  callsign: string;
  type: 'ems' | 'snowcat' | 'utility' | 'warming-van' | 'road-ops';
  capability: string;
  status: 'available' | 'assigned';
  assignedIncidentId: string | null;
  etaMinutes: number;
}
