import type {
  DispatchStatus,
  HazardIncident,
  HazardSeverity,
  ResponseUnit,
  WarmingCenter,
} from '../types/emergency';

export const STATUS_ORDER: DispatchStatus[] = [
  'reported',
  'dispatched',
  'en_route',
  'resolved',
];

export const SEVERITY_WEIGHT: Record<HazardSeverity, number> = {
  critical: 3,
  high: 2,
  moderate: 1,
};

export function getNextDispatchStatus(current: DispatchStatus): DispatchStatus | null {
  const index = STATUS_ORDER.indexOf(current);
  if (index === -1 || index >= STATUS_ORDER.length - 1) {
    return null;
  }
  return STATUS_ORDER[index + 1];
}

export function isValidTransition(from: DispatchStatus, to: DispatchStatus): boolean {
  if (from === to) return false;
  if (from === 'resolved' && to === 'reported') return true;
  const fromIdx = STATUS_ORDER.indexOf(from);
  const toIdx = STATUS_ORDER.indexOf(to);
  return toIdx === fromIdx + 1 || toIdx === fromIdx - 1;
}

export function sortIncidentsForDispatch(incidents: HazardIncident[]): HazardIncident[] {
  return [...incidents].sort((a, b) => {
    const aResolved = a.status === 'resolved' ? 1 : 0;
    const bResolved = b.status === 'resolved' ? 1 : 0;
    if (aResolved !== bResolved) return aResolved - bResolved;

    const sevDiff = SEVERITY_WEIGHT[b.severity] - SEVERITY_WEIGHT[a.severity];
    if (sevDiff !== 0) return sevDiff;

    return new Date(b.reportedAt).getTime() - new Date(a.reportedAt).getTime();
  });
}

export function transitionIncidentStatus(params: {
  incidents: HazardIncident[];
  units: ResponseUnit[];
  incidentId: string;
  nextStatus: DispatchStatus;
  timestamp?: string;
}): { incidents: HazardIncident[]; units: ResponseUnit[] } {
  const { incidents, units, incidentId, nextStatus } = params;
  const now = params.timestamp ?? new Date().toISOString();

  const target = incidents.find((item) => item.id === incidentId);
  if (!target || !isValidTransition(target.status, nextStatus)) {
    return { incidents, units };
  }

  let nextUnits = units;
  let assignedUnitId = target.assignedUnitId;

  if (nextStatus === 'resolved' && assignedUnitId) {
    nextUnits = units.map((unit) =>
      unit.id === assignedUnitId
        ? { ...unit, status: 'available', assignedIncidentId: null }
        : unit
    );
    assignedUnitId = null;
  }

  const labelMap: Record<DispatchStatus, string> = {
    reported: 'Reopened and queued for triage',
    dispatched: 'Dispatched response team',
    en_route: 'Unit confirmed en route to coordinates',
    resolved: 'Incident stabilized and closed',
  };

  const nextIncidents = incidents.map((item) =>
    item.id === incidentId
      ? {
          ...item,
          status: nextStatus,
          assignedUnitId,
          updatedAt: now,
          auditLog: [
            ...item.auditLog,
            { timestamp: now, status: nextStatus, note: labelMap[nextStatus] },
          ],
        }
      : item
  );

  return { incidents: nextIncidents, units: nextUnits };
}

export function assignUnitToIncident(params: {
  incidents: HazardIncident[];
  units: ResponseUnit[];
  incidentId: string;
  unitId: string | null;
  timestamp?: string;
}): { incidents: HazardIncident[]; units: ResponseUnit[] } {
  const { incidents, units, incidentId, unitId } = params;
  const now = params.timestamp ?? new Date().toISOString();

  const incident = incidents.find((i) => i.id === incidentId);
  if (!incident) return { incidents, units };

  const previousUnitId = incident.assignedUnitId;
  if (previousUnitId === unitId) return { incidents, units };

  const incomingUnit = unitId ? units.find((u) => u.id === unitId) : null;
  if (
    incomingUnit &&
    incomingUnit.status === 'assigned' &&
    incomingUnit.assignedIncidentId !== incidentId
  ) {
    return { incidents, units };
  }

  const nextUnits = units.map((unit) => {
    if (unit.id === previousUnitId) {
      return { ...unit, status: 'available' as const, assignedIncidentId: null };
    }
    if (unitId && unit.id === unitId) {
      return { ...unit, status: 'assigned' as const, assignedIncidentId: incidentId };
    }
    return unit;
  });

  const shouldAutoDispatch = Boolean(unitId) && incident.status === 'reported';
  const nextStatus: DispatchStatus = shouldAutoDispatch ? 'dispatched' : incident.status;

  const note = incomingUnit
    ? `Assigned ${incomingUnit.callsign} (${incomingUnit.capability})`
    : 'Released assigned response unit';

  const nextIncidents = incidents.map((item) =>
    item.id === incidentId
      ? {
          ...item,
          assignedUnitId: unitId,
          status: nextStatus,
          updatedAt: now,
          auditLog: [...item.auditLog, { timestamp: now, status: nextStatus, note }],
        }
      : item
  );

  return { incidents: nextIncidents, units: nextUnits };
}

export function deriveShelterStatus(occupied: number, capacity: number): WarmingCenter['status'] {
  if (capacity <= 0) return 'standby';
  const ratio = occupied / capacity;
  if (ratio >= 0.85) return 'near-capacity';
  return 'open';
}

export function allocateShelterBeds(params: {
  incidents: HazardIncident[];
  shelters: WarmingCenter[];
  incidentId: string;
  shelterId: string | null;
  timestamp?: string;
}): { incidents: HazardIncident[]; shelters: WarmingCenter[]; error?: string } {
  const { incidents, shelters, incidentId, shelterId } = params;
  const now = params.timestamp ?? new Date().toISOString();

  const incident = incidents.find((i) => i.id === incidentId);
  if (!incident) return { incidents, shelters, error: 'Incident not found' };

  const bedCount = Math.max(1, incident.affectedPeople);
  const prevShelterId = incident.assignedShelterId;
  if (prevShelterId === shelterId) return { incidents, shelters };

  if (shelterId) {
    const targetShelter = shelters.find((s) => s.id === shelterId);
    if (!targetShelter) {
      return { incidents, shelters, error: 'Warming center not found' };
    }
    const availableBeds = targetShelter.capacity - targetShelter.occupied;
    if (availableBeds < bedCount) {
      return {
        incidents,
        shelters,
        error: `Insufficient beds at ${targetShelter.name} (${availableBeds} open, ${bedCount} needed)`,
      };
    }
  }

  const nextShelters = shelters.map((shelter) => {
    let nextOccupied = shelter.occupied;
    if (shelter.id === prevShelterId) {
      nextOccupied = Math.max(0, shelter.occupied - bedCount);
    }
    if (shelterId && shelter.id === shelterId) {
      nextOccupied = Math.min(shelter.capacity, shelter.occupied + bedCount);
    }
    return {
      ...shelter,
      occupied: nextOccupied,
      status: deriveShelterStatus(nextOccupied, shelter.capacity),
    };
  });

  const targetName = shelterId
    ? shelters.find((s) => s.id === shelterId)?.name ?? 'Warming Center'
    : null;

  const note = targetName
    ? `Reserved ${bedCount} bed(s) at ${targetName}`
    : `Released ${bedCount} reserved warming bed(s)`;

  const nextIncidents = incidents.map((item) =>
    item.id === incidentId
      ? {
          ...item,
          assignedShelterId: shelterId,
          updatedAt: now,
          auditLog: [...item.auditLog, { timestamp: now, status: item.status, note }],
        }
      : item
  );

  return { incidents: nextIncidents, shelters: nextShelters };
}

export interface DispatchMetrics {
  activeCritical: number;
  openIncidents: number;
  resolvedIncidents: number;
  unitsDeployed: number;
  totalUnits: number;
  availableBeds: number;
  totalBeds: number;
  avgEtaMinutes: number;
}

export function computeDispatchMetrics(
  incidents: HazardIncident[],
  units: ResponseUnit[],
  shelters: WarmingCenter[]
): DispatchMetrics {
  const open = incidents.filter((i) => i.status !== 'resolved');
  const activeCritical = open.filter((i) => i.severity === 'critical').length;
  const resolvedIncidents = incidents.length - open.length;

  const deployedUnits = units.filter((u) => u.status === 'assigned');
  const avgEtaMinutes =
    deployedUnits.length > 0
      ? Math.round(
          deployedUnits.reduce((sum, u) => sum + u.etaMinutes, 0) / deployedUnits.length
        )
      : 0;

  const totalBeds = shelters.reduce((sum, s) => sum + s.capacity, 0);
  const occupiedBeds = shelters.reduce((sum, s) => sum + s.occupied, 0);

  return {
    activeCritical,
    openIncidents: open.length,
    resolvedIncidents,
    unitsDeployed: deployedUnits.length,
    totalUnits: units.length,
    availableBeds: Math.max(0, totalBeds - occupiedBeds),
    totalBeds,
    avgEtaMinutes,
  };
}
