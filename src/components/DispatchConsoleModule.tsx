import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BedDouble,
  CheckCircle2,
  Clock,
  Flame,
  Radio,
  RotateCcw,
  ShieldAlert,
  Truck,
  Users,
} from 'lucide-react';
import type {
  CityLocation,
  DispatchStatus,
  HazardIncident,
  HazardSeverity,
  ResponseUnit,
  WarmingCenter,
} from '../types/emergency';
import {
  computeDispatchMetrics,
  getNextDispatchStatus,
  sortIncidentsForDispatch,
  STATUS_ORDER,
} from '../lib/dispatchLogic';
import { RiskBadge, StatusBadge } from './RiskBadge';

interface DispatchConsoleModuleProps {
  city: CityLocation;
  incidents: HazardIncident[];
  units: ResponseUnit[];
  shelters: WarmingCenter[];
  highlightedIncidentId: string | null;
  onTransitionStatus: (incidentId: string, nextStatus: DispatchStatus) => void;
  onAssignUnit: (incidentId: string, unitId: string | null) => void;
  onAllocateShelter: (incidentId: string, shelterId: string | null) => string | undefined;
  onResetDemoData: () => void;
}

const STATUS_LABELS: Record<DispatchStatus, string> = {
  reported: 'Reported',
  dispatched: 'Dispatched',
  en_route: 'En Route',
  resolved: 'Resolved',
};

export function DispatchConsoleModule({
  city,
  incidents,
  units,
  shelters,
  highlightedIncidentId,
  onTransitionStatus,
  onAssignUnit,
  onAllocateShelter,
  onResetDemoData,
}: DispatchConsoleModuleProps) {
  const [scope, setScope] = useState<'city' | 'all'>('city');
  const [severityFilter, setSeverityFilter] = useState<HazardSeverity | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<DispatchStatus | 'all'>('all');
  const [shelterErrorByIncident, setShelterErrorByIncident] = useState<
    Record<string, string | null>
  >({});
  const [expandedAuditId, setExpandedAuditId] = useState<string | null>(
    highlightedIncidentId
  );

  const scopedIncidents = useMemo(
    () =>
      scope === 'city'
        ? incidents.filter((i) => i.cityId === city.id)
        : incidents,
    [incidents, scope, city.id]
  );

  const scopedShelters = useMemo(
    () =>
      scope === 'city'
        ? shelters.filter((s) => s.cityId === city.id)
        : shelters,
    [shelters, scope, city.id]
  );

  const metrics = useMemo(
    () => computeDispatchMetrics(scopedIncidents, units, scopedShelters),
    [scopedIncidents, units, scopedShelters]
  );

  const filteredQueue = useMemo(() => {
    const filtered = scopedIncidents.filter((inc) => {
      if (severityFilter !== 'all' && inc.severity !== severityFilter) return false;
      if (statusFilter !== 'all' && inc.status !== statusFilter) return false;
      return true;
    });
    return sortIncidentsForDispatch(filtered);
  }, [scopedIncidents, severityFilter, statusFilter]);

  const handleShelterChange = (incidentId: string, value: string) => {
    const nextShelterId = value === '' ? null : value;
    const err = onAllocateShelter(incidentId, nextShelterId);
    setShelterErrorByIncident((prev) => ({
      ...prev,
      [incidentId]: err ?? null,
    }));
  };

  return (
    <div className="space-y-5">
      {/* Command Header */}
      <section className="fg-panel p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-xl flex items-center gap-2">
            <Radio className="w-5 h-5" style={{ color: 'var(--accent)' }} />
            <span>First Responder Dispatch Console</span>
          </h1>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
            Live triage queue synchronized with the Community Emergency Map. Assign rescue units, reserve ADA warming beds, and advance response lifecycle.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded overflow-hidden border border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => setScope('city')}
              className="px-3 py-1.5 text-xs font-semibold"
              style={{
                backgroundColor:
                  scope === 'city' ? 'var(--accent)' : 'var(--bg-elevated)',
                color: scope === 'city' ? 'var(--accent-ink)' : 'var(--text-primary)',
              }}
            >
              {city.name}
            </button>
            <button
              type="button"
              onClick={() => setScope('all')}
              className="px-3 py-1.5 text-xs font-semibold"
              style={{
                backgroundColor:
                  scope === 'all' ? 'var(--accent)' : 'var(--bg-elevated)',
                color: scope === 'all' ? 'var(--accent-ink)' : 'var(--text-primary)',
              }}
            >
              All Regions ({incidents.length})
            </button>
          </div>

          <button
            type="button"
            onClick={onResetDemoData}
            className="fg-btn-secondary px-3 py-1.5 text-xs flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Exercise</span>
          </button>
        </div>
      </section>

      {/* Operational KPI Bar */}
      <section className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div className="fg-panel p-3.5">
          <div
            className="text-[11px] font-mono-telemetry uppercase flex items-center gap-1.5"
            style={{ color: 'var(--sev-critical-text)' }}
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Critical Active</span>
          </div>
          <div className="font-display font-bold text-3xl font-mono-telemetry mt-1">
            {metrics.activeCritical}
          </div>
        </div>

        <div className="fg-panel p-3.5">
          <div
            className="text-[11px] font-mono-telemetry uppercase flex items-center gap-1.5"
            style={{ color: 'var(--text-muted)' }}
          >
            <Radio className="w-3.5 h-3.5" />
            <span>Open Queue</span>
          </div>
          <div className="font-display font-bold text-3xl font-mono-telemetry mt-1">
            {metrics.openIncidents}
            <span className="text-xs font-normal ml-1.5" style={{ color: 'var(--sev-safe-text)' }}>
              ({metrics.resolvedIncidents} resolved)
            </span>
          </div>
        </div>

        <div className="fg-panel p-3.5">
          <div
            className="text-[11px] font-mono-telemetry uppercase flex items-center gap-1.5"
            style={{ color: 'var(--text-muted)' }}
          >
            <Truck className="w-3.5 h-3.5" />
            <span>Units Deployed</span>
          </div>
          <div className="font-display font-bold text-3xl font-mono-telemetry mt-1">
            {metrics.unitsDeployed}/{metrics.totalUnits}
          </div>
        </div>

        <div className="fg-panel p-3.5">
          <div
            className="text-[11px] font-mono-telemetry uppercase flex items-center gap-1.5"
            style={{ color: 'var(--text-muted)' }}
          >
            <BedDouble className="w-3.5 h-3.5" />
            <span>Open Beds</span>
          </div>
          <div className="font-display font-bold text-3xl font-mono-telemetry mt-1">
            {metrics.availableBeds}
            <span className="text-xs font-normal ml-1" style={{ color: 'var(--text-muted)' }}>
              /{metrics.totalBeds}
            </span>
          </div>
        </div>

        <div className="fg-panel p-3.5 col-span-2 md:col-span-1">
          <div
            className="text-[11px] font-mono-telemetry uppercase flex items-center gap-1.5"
            style={{ color: 'var(--text-muted)' }}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Avg Active ETA</span>
          </div>
          <div className="font-display font-bold text-3xl font-mono-telemetry mt-1">
            {metrics.avgEtaMinutes > 0 ? `${metrics.avgEtaMinutes}m` : 'Idle'}
          </div>
        </div>
      </section>

      {/* Main Dispatch Split: 8 Cols Incident Queue + 4 Cols Fleet & Shelter Inventory */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left 8 Cols: Priority Filtered Queue */}
        <div className="lg:col-span-8 min-w-0 space-y-3.5">
          {/* Filter Strip */}
          <div className="fg-panel p-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['all', 'critical', 'high', 'moderate'] as const).map((sev) => (
                <button
                  key={sev}
                  type="button"
                  onClick={() => setSeverityFilter(sev)}
                  className="px-2.5 py-1 rounded text-xs font-semibold uppercase"
                  style={{
                    backgroundColor:
                      severityFilter === sev
                        ? 'var(--accent)'
                        : 'var(--bg-elevated)',
                    color:
                      severityFilter === sev
                        ? 'var(--accent-ink)'
                        : 'var(--text-secondary)',
                  }}
                >
                  {sev === 'all' ? 'All Priority' : sev}
                </button>
              ))}
            </div>

            <select
              aria-label="Filter incidents by dispatch status"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as DispatchStatus | 'all')
              }
              className="fg-input px-2.5 py-1 text-xs font-medium"
            >
              <option value="all">All Statuses</option>
              <option value="reported">Reported</option>
              <option value="dispatched">Dispatched</option>
              <option value="en_route">En Route</option>
              <option value="resolved">Resolved</option>
            </select>
          </div>

          {filteredQueue.length === 0 ? (
            <div className="fg-panel p-8 text-center space-y-2">
              <CheckCircle2
                className="w-8 h-8 mx-auto"
                style={{ color: 'var(--sev-safe)' }}
              />
              <div className="font-display font-bold text-base">
                Queue Clear for Selected Filters
              </div>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Switch to All Regions or report a new hazard on the Community Map to test live dispatch routing.
              </p>
            </div>
          ) : (
            filteredQueue.map((inc) => {
              const nextStatus = getNextDispatchStatus(inc.status);
              const stepIdx = STATUS_ORDER.indexOf(inc.status);
              const isHighlighted = highlightedIncidentId === inc.id;
              const eligibleShelters = shelters.filter((s) => s.cityId === inc.cityId);
              const assignedUnit = units.find((u) => u.id === inc.assignedUnitId);
              const shelterError = shelterErrorByIncident[inc.id];
              const auditOpen = expandedAuditId === inc.id;

              return (
                <article
                  key={inc.id}
                  className="fg-panel p-4 space-y-3.5"
                  style={
                    isHighlighted
                      ? { borderColor: 'var(--accent)', borderWidth: '2px' }
                      : undefined
                  }
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-mono-telemetry">
                        <span className="font-bold" style={{ color: 'var(--accent)' }}>
                          {inc.id}
                        </span>
                        <RiskBadge level={inc.severity} label={inc.severity} />
                        <StatusBadge status={inc.status} />
                        <span style={{ color: 'var(--text-muted)' }}>
                          {inc.category.replace('-', ' ').toUpperCase()}
                        </span>
                      </div>
                      <h2 className="font-display font-bold text-base">
                        {inc.title}
                      </h2>
                      <div
                        className="text-xs flex flex-wrap items-center gap-3"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        <span>{inc.locationLabel}</span>
                        <span className="flex items-center gap-1 font-mono-telemetry">
                          <Users className="w-3.5 h-3.5" />
                          {inc.affectedPeople} affected
                        </span>
                      </div>
                    </div>

                    {/* Lifecycle Advance Action */}
                    <div className="flex items-center gap-2 shrink-0">
                      {nextStatus ? (
                        <button
                          type="button"
                          onClick={() => onTransitionStatus(inc.id, nextStatus)}
                          className="fg-btn-primary px-3 py-1.5 text-xs flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <span>Advance to {STATUS_LABELS[nextStatus]}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onTransitionStatus(inc.id, 'reported')}
                          className="fg-btn-secondary px-3 py-1.5 text-xs whitespace-nowrap"
                        >
                          Reopen Incident
                        </button>
                      )}
                    </div>
                  </div>

                  <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    {inc.description}
                    {inc.contactNote ? ` | Note: ${inc.contactNote}` : ''}
                  </p>

                  {/* 4-Stage Visual Pipeline */}
                  <div className="grid grid-cols-4 gap-1.5">
                    {STATUS_ORDER.map((stage, idx) => {
                      const reached = idx <= stepIdx;
                      return (
                        <div
                          key={stage}
                          className="px-2 py-1 rounded-sm text-center text-[11px] font-mono-telemetry font-semibold"
                          style={{
                            backgroundColor: reached
                              ? stage === 'resolved'
                                ? 'var(--sev-safe-bg)'
                                : 'var(--accent-soft)'
                              : 'var(--bg-inset)',
                            color: reached
                              ? stage === 'resolved'
                                ? 'var(--sev-safe-text)'
                                : 'var(--accent)'
                              : 'var(--text-muted)',
                            border: reached
                              ? stage === 'resolved'
                                ? '1px solid var(--sev-safe-border)'
                                : '1px solid var(--accent-border)'
                              : '1px solid var(--border-subtle)',
                          }}
                        >
                          {STATUS_LABELS[stage]}
                        </div>
                      );
                    })}
                  </div>

                  {/* Resource Assignment Controls */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div className="space-y-1">
                      <label
                        htmlFor={`unit-select-${inc.id}`}
                        className="block text-[11px] font-mono-telemetry uppercase font-semibold"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        Assigned Response Unit
                      </label>
                      <select
                        id={`unit-select-${inc.id}`}
                        disabled={inc.status === 'resolved'}
                        value={inc.assignedUnitId ?? ''}
                        onChange={(e) =>
                          onAssignUnit(
                            inc.id,
                            e.target.value === '' ? null : e.target.value
                          )
                        }
                        className="fg-input w-full px-2.5 py-1.5 text-xs"
                      >
                        <option value="">Unassigned</option>
                        {units
                          .filter(
                            (u) =>
                              u.status === 'available' || u.id === inc.assignedUnitId
                          )
                          .map((u) => (
                            <option key={u.id} value={u.id}>
                              {u.callsign} · {u.capability} (ETA {u.etaMinutes}m)
                            </option>
                          ))}
                      </select>
                      {assignedUnit && (
                        <div
                          className="text-[11px] font-mono-telemetry"
                          style={{ color: 'var(--accent)' }}
                        >
                          Active ETA: {assignedUnit.etaMinutes} min
                        </div>
                      )}
                    </div>

                    <div className="space-y-1">
                      <label
                        htmlFor={`shelter-select-${inc.id}`}
                        className="block text-[11px] font-mono-telemetry uppercase font-semibold"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        Warming Center Bed Allocation ({inc.affectedPeople} bed
                        {inc.affectedPeople > 1 ? 's' : ''})
                      </label>
                      <select
                        id={`shelter-select-${inc.id}`}
                        value={inc.assignedShelterId ?? ''}
                        onChange={(e) => handleShelterChange(inc.id, e.target.value)}
                        className="fg-input w-full px-2.5 py-1.5 text-xs"
                      >
                        <option value="">No shelter beds reserved</option>
                        {eligibleShelters.map((s) => {
                          const openBeds = Math.max(0, s.capacity - s.occupied);
                          return (
                            <option key={s.id} value={s.id}>
                              {s.name} ({openBeds} open / {s.capacity})
                            </option>
                          );
                        })}
                      </select>
                      {shelterError && (
                        <div
                          className="text-[11px] font-semibold"
                          style={{ color: 'var(--sev-critical-text)' }}
                        >
                          {shelterError}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Audit Trail Disclosure */}
                  <div
                    className="pt-2 flex items-center justify-between text-xs"
                    style={{ borderTop: '1px solid var(--border-subtle)' }}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedAuditId(auditOpen ? null : inc.id)
                      }
                      className="font-mono-telemetry hover:underline"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {auditOpen
                        ? 'Hide Dispatch Log'
                        : `View Dispatch Log (${inc.auditLog.length} entries)`}
                    </button>
                    <span
                      className="font-mono-telemetry text-[11px]"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      Updated{' '}
                      {new Date(inc.updatedAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>

                  {auditOpen && (
                    <div className="fg-panel-inset p-3 space-y-1.5 text-xs font-mono-telemetry">
                      {inc.auditLog.map((entry, idx) => (
                        <div
                          key={`${entry.timestamp}-${idx}`}
                          className="flex flex-wrap items-baseline justify-between gap-2"
                        >
                          <span>
                            <strong>[{entry.status.toUpperCase()}]</strong> {entry.note}
                          </span>
                          <span style={{ color: 'var(--text-muted)' }}>
                            {new Date(entry.timestamp).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>

        {/* Right 4 Cols: Fleet Readiness & Live Warming Bed Inventory */}
        <aside className="lg:col-span-4 min-w-0 space-y-5">
          {/* Emergency Fleet Status */}
          <div className="fg-panel p-4 space-y-3">
            <h2 className="font-display font-bold text-sm uppercase tracking-wide flex items-center gap-2">
              <Truck className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              <span>Winter Response Fleet</span>
            </h2>

            <div className="space-y-2">
              {units.map((unit) => (
                <div
                  key={unit.id}
                  className="fg-panel-inset p-3 flex items-start justify-between gap-2"
                >
                  <div>
                    <div className="font-mono-telemetry text-xs font-bold">
                      {unit.callsign}
                    </div>
                    <div className="text-xs mt-0.5">{unit.capability}</div>
                    {unit.assignedIncidentId && (
                      <div
                        className="text-[11px] font-mono-telemetry mt-1"
                        style={{ color: 'var(--accent)' }}
                      >
                        Assigned: {unit.assignedIncidentId} · ETA {unit.etaMinutes}m
                      </div>
                    )}
                  </div>
                  <RiskBadge
                    level={unit.status === 'available' ? 'safe' : 'moderate'}
                    label={unit.status}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Warming Center Live Capacity */}
          <div className="fg-panel p-4 space-y-3">
            <h2 className="font-display font-bold text-sm uppercase tracking-wide flex items-center gap-2">
              <Flame className="w-4 h-4" style={{ color: 'var(--sev-safe)' }} />
              <span>Warming Center Capacity</span>
            </h2>

            <div className="space-y-2.5">
              {scopedShelters.map((shelter) => {
                const openBeds = Math.max(0, shelter.capacity - shelter.occupied);
                const pct = Math.min(
                  100,
                  Math.round((shelter.occupied / shelter.capacity) * 100)
                );
                return (
                  <div key={shelter.id} className="fg-panel-inset p-3 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-semibold">{shelter.name}</span>
                      <RiskBadge
                        level={shelter.status === 'near-capacity' ? 'high' : 'safe'}
                        label={`${openBeds} free`}
                      />
                    </div>
                    <div
                      className="text-[11px] font-mono-telemetry flex items-center justify-between"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      <span>
                        {shelter.occupied}/{shelter.capacity} beds ({pct}%)
                      </span>
                      <span>
                        {shelter.backupPower ? 'Gen OK' : 'Grid Only'} ·{' '}
                        {shelter.wheelchairAccessible ? 'ADA' : 'Std'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </aside>
      </section>
    </div>
  );
}
