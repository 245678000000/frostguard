import { describe, expect, it } from 'vitest';
import {
  allocateShelterBeds,
  assignUnitToIncident,
  computeDispatchMetrics,
  getNextDispatchStatus,
  isValidTransition,
  sortIncidentsForDispatch,
  transitionIncidentStatus,
} from '../dispatchLogic';
import {
  createInitialIncidents,
  createInitialResponseUnits,
  createInitialWarmingCenters,
} from '../../data/communityData';

describe('First Responder Dispatch State Machine', () => {
  it('enforces ordered status transitions and supports reopen from resolved', () => {
    expect(getNextDispatchStatus('reported')).toBe('dispatched');
    expect(getNextDispatchStatus('dispatched')).toBe('en_route');
    expect(getNextDispatchStatus('en_route')).toBe('resolved');
    expect(getNextDispatchStatus('resolved')).toBeNull();

    expect(isValidTransition('reported', 'dispatched')).toBe(true);
    expect(isValidTransition('reported', 'resolved')).toBe(false);
    expect(isValidTransition('resolved', 'reported')).toBe(true);
  });

  it('sorts active critical incidents ahead of moderate and resolved items', () => {
    const incidents = createInitialIncidents();
    const resolvedFirst = incidents.map((inc, idx) =>
      idx === 0 ? { ...inc, status: 'resolved' as const } : inc
    );
    const sorted = sortIncidentsForDispatch(resolvedFirst);

    expect(sorted[0].status).not.toBe('resolved');
    expect(sorted[0].severity).toBe('critical');
    expect(sorted[sorted.length - 1].status).toBe('resolved');
  });

  it('assigns an available unit, auto-advances reported -> dispatched, and releases unit on resolve', () => {
    const incidents = createInitialIncidents();
    const units = createInitialResponseUnits();

    // INC-402 starts reported with no unit; unit-snowcat-2 is available
    const assigned = assignUnitToIncident({
      incidents,
      units,
      incidentId: 'INC-402',
      unitId: 'unit-snowcat-2',
      timestamp: '2026-01-15T12:00:00.000Z',
    });

    const incAfterAssign = assigned.incidents.find((i) => i.id === 'INC-402')!;
    const snowcatAfterAssign = assigned.units.find((u) => u.id === 'unit-snowcat-2')!;
    expect(incAfterAssign.status).toBe('dispatched');
    expect(incAfterAssign.assignedUnitId).toBe('unit-snowcat-2');
    expect(snowcatAfterAssign.status).toBe('assigned');

    const enRoute = transitionIncidentStatus({
      incidents: assigned.incidents,
      units: assigned.units,
      incidentId: 'INC-402',
      nextStatus: 'en_route',
      timestamp: '2026-01-15T12:05:00.000Z',
    });
    const resolved = transitionIncidentStatus({
      incidents: enRoute.incidents,
      units: enRoute.units,
      incidentId: 'INC-402',
      nextStatus: 'resolved',
      timestamp: '2026-01-15T12:25:00.000Z',
    });

    const incResolved = resolved.incidents.find((i) => i.id === 'INC-402')!;
    const snowcatReleased = resolved.units.find((u) => u.id === 'unit-snowcat-2')!;
    expect(incResolved.status).toBe('resolved');
    expect(incResolved.assignedUnitId).toBeNull();
    expect(snowcatReleased.status).toBe('available');
  });

  it('allocates and releases warming center beds with capacity validation', () => {
    const incidents = createInitialIncidents();
    const shelters = createInitialWarmingCenters();

    // INC-402 has 4 affected people, wc-msp-3 has 110 capacity / 49 occupied
    const allocated = allocateShelterBeds({
      incidents,
      shelters,
      incidentId: 'INC-402',
      shelterId: 'wc-msp-3',
    });
    expect(allocated.error).toBeUndefined();
    const updatedShelter = allocated.shelters.find((s) => s.id === 'wc-msp-3')!;
    expect(updatedShelter.occupied).toBe(53);

    // Reject over-capacity reservation
    const fullShelters = allocated.shelters.map((s) =>
      s.id === 'wc-msp-2' ? { ...s, occupied: s.capacity - 1 } : s
    );
    const rejected = allocateShelterBeds({
      incidents: allocated.incidents,
      shelters: fullShelters,
      incidentId: 'INC-402',
      shelterId: 'wc-msp-2',
    });
    expect(rejected.error).toContain('Insufficient beds');
  });

  it('computes live operational metrics accurately', () => {
    const incidents = createInitialIncidents();
    const units = createInitialResponseUnits();
    const shelters = createInitialWarmingCenters();

    const metrics = computeDispatchMetrics(incidents, units, shelters);
    expect(metrics.openIncidents).toBe(incidents.length);
    expect(metrics.activeCritical).toBeGreaterThanOrEqual(2);
    expect(metrics.unitsDeployed).toBe(2);
    expect(metrics.availableBeds).toBeGreaterThan(0);
    expect(metrics.avgEtaMinutes).toBeGreaterThan(0);
  });
});
