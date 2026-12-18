import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import type {
  AppTab,
  CityLocation,
  DispatchStatus,
  HazardIncident,
  HazardSeverity,
  IncidentCategory,
  ResponseUnit,
  ThemeMode,
  UnitSystem,
  WarmingCenter,
  WeatherTelemetry,
} from './types/emergency';
import { evaluateWinterRisk } from './lib/winterEngine';
import {
  allocateShelterBeds,
  assignUnitToIncident,
  transitionIncidentStatus,
} from './lib/dispatchLogic';
import {
  buildOfflineFallbackTelemetry,
  fetchWeatherTelemetry,
  PRESET_CITIES,
} from './services/weatherApi';
import {
  buildDynamicCityShelters,
  createInitialIncidents,
  createInitialResponseUnits,
  createInitialWarmingCenters,
} from './data/communityData';
import { TopCommandBar } from './components/TopCommandBar';
import { RadarModule } from './components/RadarModule';

const EmergencyMapModule = lazy(() =>
  import('./components/EmergencyMapModule').then((m) => ({
    default: m.EmergencyMapModule,
  }))
);
const SurvivalSosModule = lazy(() =>
  import('./components/SurvivalSosModule').then((m) => ({
    default: m.SurvivalSosModule,
  }))
);
const DispatchConsoleModule = lazy(() =>
  import('./components/DispatchConsoleModule').then((m) => ({
    default: m.DispatchConsoleModule,
  }))
);

function ModuleSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading module">
      <div className="fg-panel h-20 animate-pulse" />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 fg-panel h-96 animate-pulse" />
        <div className="lg:col-span-5 fg-panel h-96 animate-pulse" />
      </div>
    </div>
  );
}

const STORAGE_KEYS = {
  theme: 'frostguard_theme_v1',
  unit: 'frostguard_unit_v1',
  incidents: 'frostguard_incidents_v1',
  units: 'frostguard_units_v1',
  shelters: 'frostguard_shelters_v1',
};

function readStorage<T>(key: string, fallback: () => T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback();
    return JSON.parse(raw) as T;
  } catch {
    return fallback();
  }
}

export function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('radar');
  const [theme, setTheme] = useState<ThemeMode>(() =>
    readStorage<ThemeMode>(STORAGE_KEYS.theme, () => 'polar')
  );
  const [unitSystem, setUnitSystem] = useState<UnitSystem>(() =>
    readStorage<UnitSystem>(STORAGE_KEYS.unit, () => 'imperial')
  );
  const [forceOffline, setForceOffline] = useState(false);

  const [selectedCity, setSelectedCity] = useState<CityLocation>(PRESET_CITIES[0]);
  const [telemetry, setTelemetry] = useState<WeatherTelemetry>(() =>
    buildOfflineFallbackTelemetry(PRESET_CITIES[0])
  );
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [refreshNonce, setRefreshNonce] = useState(0);

  const [incidents, setIncidents] = useState<HazardIncident[]>(() =>
    readStorage(STORAGE_KEYS.incidents, createInitialIncidents)
  );
  const [units, setUnits] = useState<ResponseUnit[]>(() =>
    readStorage(STORAGE_KEYS.units, createInitialResponseUnits)
  );
  const [shelters, setShelters] = useState<WarmingCenter[]>(() =>
    readStorage(STORAGE_KEYS.shelters, createInitialWarmingCenters)
  );

  const [highlightedIncidentId, setHighlightedIncidentId] = useState<string | null>(
    null
  );
  const [focusBeaconFlag, setFocusBeaconFlag] = useState(false);

  // Sync theme attribute to document root
  useEffect(() => {
    if (theme === 'glare') {
      document.documentElement.setAttribute('data-theme', 'glare');
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
    try {
      window.localStorage.setItem(STORAGE_KEYS.theme, JSON.stringify(theme));
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.unit, JSON.stringify(unitSystem));
    } catch {
      // ignore
    }
  }, [unitSystem]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.incidents, JSON.stringify(incidents));
    } catch {
      // ignore
    }
  }, [incidents]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.units, JSON.stringify(units));
    } catch {
      // ignore
    }
  }, [units]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.shelters, JSON.stringify(shelters));
    } catch {
      // ignore
    }
  }, [shelters]);

  // Ensure any searched non-preset city has contextual local warming centers
  useEffect(() => {
    setShelters((prev) => {
      const exists = prev.some((s) => s.cityId === selectedCity.id);
      if (exists) return prev;
      return [...prev, ...buildDynamicCityShelters(selectedCity)];
    });
  }, [selectedCity]);

  // Fetch live Open-Meteo telemetry with graceful offline fallback
  useEffect(() => {
    const controller = new AbortController();
    setWeatherLoading(true);

    void fetchWeatherTelemetry(selectedCity, {
      forceOffline,
      signal: controller.signal,
    }).then((data) => {
      if (!controller.signal.aborted) {
        setTelemetry(data);
        setWeatherLoading(false);
      }
    });

    return () => {
      controller.abort();
    };
  }, [selectedCity, forceOffline, refreshNonce]);

  const riskReport = useMemo(() => evaluateWinterRisk(telemetry), [telemetry]);

  const openIncidents = useMemo(
    () => incidents.filter((i) => i.status !== 'resolved'),
    [incidents]
  );
  const criticalIncidents = useMemo(
    () => openIncidents.filter((i) => i.severity === 'critical'),
    [openIncidents]
  );

  const handleCreateIncident = (input: {
    cityId: string;
    category: IncidentCategory;
    severity: HazardSeverity;
    title: string;
    locationLabel: string;
    description: string;
    latitude: number;
    longitude: number;
    affectedPeople: number;
    contactNote?: string;
  }) => {
    const now = new Date().toISOString();
    const numericId = 500 + incidents.length + 1;
    const newIncident: HazardIncident = {
      id: `INC-${numericId}`,
      cityId: input.cityId,
      category: input.category,
      severity: input.severity,
      status: 'reported',
      title: input.title,
      locationLabel: input.locationLabel,
      description: input.description,
      latitude: input.latitude,
      longitude: input.longitude,
      affectedPeople: input.affectedPeople,
      reportedAt: now,
      updatedAt: now,
      assignedUnitId: null,
      assignedShelterId: null,
      contactNote: input.contactNote,
      auditLog: [
        {
          timestamp: now,
          status: 'reported',
          note: 'Pinned via Community Emergency Map',
        },
      ],
    };
    setIncidents((prev) => [newIncident, ...prev]);
    setHighlightedIncidentId(newIncident.id);
  };

  const handleTransitionStatus = (
    incidentId: string,
    nextStatus: DispatchStatus
  ) => {
    const updated = transitionIncidentStatus({
      incidents,
      units,
      incidentId,
      nextStatus,
    });
    setIncidents(updated.incidents);
    setUnits(updated.units);
  };

  const handleAssignUnit = (incidentId: string, unitId: string | null) => {
    const updated = assignUnitToIncident({
      incidents,
      units,
      incidentId,
      unitId,
    });
    setIncidents(updated.incidents);
    setUnits(updated.units);
  };

  const handleAllocateShelter = (
    incidentId: string,
    shelterId: string | null
  ): string | undefined => {
    const result = allocateShelterBeds({
      incidents,
      shelters,
      incidentId,
      shelterId,
    });
    if (!result.error) {
      setIncidents(result.incidents);
      setShelters(result.shelters);
    }
    return result.error;
  };

  const handleResetDemoData = () => {
    const baseShelters = createInitialWarmingCenters();
    const withCurrentCity = baseShelters.some((s) => s.cityId === selectedCity.id)
      ? baseShelters
      : [...baseShelters, ...buildDynamicCityShelters(selectedCity)];

    setIncidents(createInitialIncidents());
    setUnits(createInitialResponseUnits());
    setShelters(withCurrentCity);
    setHighlightedIncidentId(null);
  };

  return (
    <div className="min-h-[100dvh] flex flex-col fg-canvas-grid">
      <TopCommandBar
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          setFocusBeaconFlag(false);
        }}
        theme={theme}
        onToggleTheme={() =>
          setTheme((prev) => (prev === 'polar' ? 'glare' : 'polar'))
        }
        unitSystem={unitSystem}
        onToggleUnit={() =>
          setUnitSystem((prev) => (prev === 'imperial' ? 'metric' : 'imperial'))
        }
        forceOffline={forceOffline}
        onToggleOffline={() => setForceOffline((prev) => !prev)}
        openIncidentCount={openIncidents.length}
        criticalIncidentCount={criticalIncidents.length}
        cityName={selectedCity.name}
        risk={riskReport}
        onJumpToSos={() => {
          setActiveTab('survival');
          setFocusBeaconFlag(true);
        }}
      />

      <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 lg:px-6 py-5">
        {activeTab === 'radar' && (
          <RadarModule
            city={selectedCity}
            telemetry={telemetry}
            risk={riskReport}
            unitSystem={unitSystem}
            isLoading={weatherLoading}
            forceOffline={forceOffline}
            onSelectCity={setSelectedCity}
            onRefresh={() => setRefreshNonce((n) => n + 1)}
            onOpenMap={() => setActiveTab('map')}
            onOpenSurvival={() => {
              setActiveTab('survival');
              setFocusBeaconFlag(false);
            }}
          />
        )}

        {activeTab === 'map' && (
          <Suspense fallback={<ModuleSkeleton />}>
            <EmergencyMapModule
              city={selectedCity}
              shelters={shelters}
              incidents={incidents}
              onCreateIncident={handleCreateIncident}
              onOpenDispatchForIncident={(incId) => {
                setHighlightedIncidentId(incId);
                setActiveTab('dispatch');
              }}
            />
          </Suspense>
        )}

        {activeTab === 'survival' && (
          <Suspense fallback={<ModuleSkeleton />}>
            <SurvivalSosModule
              city={selectedCity}
              risk={riskReport}
              unitSystem={unitSystem}
              autoFocusBeacon={focusBeaconFlag}
            />
          </Suspense>
        )}

        {activeTab === 'dispatch' && (
          <Suspense fallback={<ModuleSkeleton />}>
            <DispatchConsoleModule
              city={selectedCity}
              incidents={incidents}
              units={units}
              shelters={shelters}
              highlightedIncidentId={highlightedIncidentId}
              onTransitionStatus={handleTransitionStatus}
              onAssignUnit={handleAssignUnit}
              onAllocateShelter={handleAllocateShelter}
              onResetDemoData={handleResetDemoData}
            />
          </Suspense>
        )}
      </main>

      <footer
        className="w-full py-4 px-4 lg:px-6 text-xs"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderTop: 'var(--panel-border-width) solid var(--border-subtle)',
          color: 'var(--text-muted)',
        }}
      >
        <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
          <div>
            <strong>Emergency Notice:</strong> In an immediate life-threatening winter emergency, always dial local emergency services (911 / 112).
          </div>
          <div className="font-mono-telemetry">
            Weather: Open-Meteo · Maps: OpenStreetMap · Zero API Keys
          </div>
        </div>
      </footer>
    </div>
  );
}

export default App;
