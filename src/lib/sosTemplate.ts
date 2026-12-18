import type { UnitSystem, WinterRiskReport } from '../types/emergency';

export interface SosMessageInput {
  cityLabel: string;
  latitude: number;
  longitude: number;
  risk: WinterRiskReport;
  unitSystem: UnitSystem;
  emergencyType: string;
  peopleCount: number;
  batteryPct: number;
  extraNotes?: string;
}

export function buildSosSmsMessage(input: SosMessageInput): string {
  const lat = input.latitude.toFixed(5);
  const lon = input.longitude.toFixed(5);

  const tempStr =
    input.unitSystem === 'imperial'
      ? `${input.risk.tempF}F (Wind Chill ${input.risk.windChillF}F)`
      : `${input.risk.tempC}C (Wind Chill ${input.risk.windChillC}C)`;

  const safePeople = Math.max(1, Math.round(input.peopleCount));
  const safeBattery = Math.max(1, Math.min(100, Math.round(input.batteryPct)));
  const notes = input.extraNotes?.trim();

  const segments = [
    `SOS WINTER EMERGENCY [${input.emergencyType}]`,
    `LOC: ${input.cityLabel} (${lat}, ${lon})`,
    `CONDITIONS: ${tempStr}, Frostbite window: ${input.risk.frostbite.windowText}`,
    `PEOPLE: ${safePeople} | PHONE BATT: ${safeBattery}%`,
  ];

  if (notes) {
    segments.push(`NOTES: ${notes}`);
  }

  segments.push(`MAP: https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=15/${lat}/${lon}`);
  return segments.join('\n');
}
