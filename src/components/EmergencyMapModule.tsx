import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import L from 'leaflet';
import {
  Accessibility,
  BatteryCharging,
  Building2,
  CarFront,
  CheckCircle2,
  Crosshair,
  Flame,
  HeartPulse,
  MapPin,
  Phone,
  Plus,
  Radio,
  Snowflake,
  Utensils,
  ZapOff,
} from 'lucide-react';
import type {
  CityLocation,
  HazardIncident,
  HazardSeverity,
  IncidentCategory,
  WarmingCenter,
} from '../types/emergency';
import { RiskBadge, StatusBadge } from './RiskBadge';

interface EmergencyMapModuleProps {
  city: CityLocation;
  shelters: WarmingCenter[];
  incidents: HazardIncident[];
  onCreateIncident: (input: {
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
  }) => void;
  onOpenDispatchForIncident: (incidentId: string) => void;
}

const CATEGORY_META: Record<
  IncidentCategory,
  { label: string; short: string; icon: typeof Snowflake }
> = {
  'black-ice': { label: 'Black Ice', short: 'ICE', icon: Snowflake },
  'power-outage': { label: 'Power Outage', short: 'PWR', icon: ZapOff },
  'stranded-vehicle': { label: 'Stranded Vehicle', short: 'VEH', icon: CarFront },
  'heat-medical': { label: 'Heat / Medical Need', short: 'MED', icon: HeartPulse },
};

function escapeHtml(raw: string): string {
  return raw
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function buildShelterIcon(status: WarmingCenter['status']): L.DivIcon {
  const fill = status === 'near-capacity' ? '#f59e0b' : '#10b981';
  const html = `
    <div style="
      width:30px;height:30px;border-radius:6px;
      background:${fill};color:#04131f;
      border:2px solid #ffffff;
      box-shadow:0 3px 10px rgba(0,0,0,0.45);
      display:flex;align-items:center;justify-content:center;
      font-family:'IBM Plex Mono',monospace;font-weight:700;font-size:11px;
    ">WC</div>
  `;
  return L.divIcon({
    className: 'fg-leaflet-pin',
    html,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    popupAnchor: [0, -16],
  });
}

function buildIncidentIcon(incident: HazardIncident): L.DivIcon {
  const color =
    incident.status === 'resolved'
      ? '#10b981'
      : incident.severity === 'critical'
        ? '#ef4444'
        : incident.severity === 'high'
          ? '#f97316'
          : '#eab308';
  const code = CATEGORY_META[incident.category].short;
  const html = `
    <div style="
      width:32px;height:32px;border-radius:999px;
      background:${color};color:#ffffff;
      border:2px solid #ffffff;
      box-shadow:0 3px 12px rgba(0,0,0,0.5);
      display:flex;align-items:center;justify-content:center;
      font-family:'IBM Plex Mono',monospace;font-weight:700;font-size:9px;
      letter-spacing:0.03em;
    ">${code}</div>
  `;
  return L.divIcon({
    className: 'fg-leaflet-pin',
    html,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    popupAnchor: [0, -16],
  });
}

function buildDraftPinIcon(): L.DivIcon {
  const html = `
    <div style="
      width:28px;height:28px;border-radius:999px;
      background:#38bdf8;color:#04131f;
      border:3px solid #ffffff;
      box-shadow:0 0 0 3px rgba(56,189,248,0.45);
      display:flex;align-items:center;justify-content:center;
      font-family:'IBM Plex Mono',monospace;font-weight:700;font-size:14px;
    ">+</div>
  `;
  return L.divIcon({
    className: 'fg-leaflet-pin',
    html,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

export function EmergencyMapModule({
  city,
  shelters,
  incidents,
  onCreateIncident,
  onOpenDispatchForIncident,
}: EmergencyMapModuleProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const sheltersLayerRef = useRef<L.LayerGroup | null>(null);
  const incidentsLayerRef = useRef<L.LayerGroup | null>(null);
  const pinLayerRef = useRef<L.LayerGroup | null>(null);
  const markerByIdRef = useRef<Map<string, L.Marker>>(new Map());

  const [showShelters, setShowShelters] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState<IncidentCategory | 'all'>('all');
  const [pinMode, setPinMode] = useState(false);
  const [sidebarTab, setSidebarTab] = useState<'feed' | 'report'>('feed');
  const [submitBanner, setSubmitBanner] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // Report form fields
  const [category, setCategory] = useState<IncidentCategory>('black-ice');
  const [severity, setSeverity] = useState<HazardSeverity>('high');
  const [title, setTitle] = useState('');
  const [locationLabel, setLocationLabel] = useState('');
  const [description, setDescription] = useState('');
  const [affectedPeople, setAffectedPeople] = useState('2');
  const [contactNote, setContactNote] = useState('');
  const [pinCoords, setPinCoords] = useState<{ lat: number; lng: number }>({
    lat: city.latitude,
    lng: city.longitude,
  });

  // Keep pinMode accessible inside Leaflet click handler
  const pinModeRef = useRef(pinMode);
  useEffect(() => {
    pinModeRef.current = pinMode;
  }, [pinMode]);

  // Reset default pin coordinates when switching city
  useEffect(() => {
    setPinCoords({ lat: city.latitude, lng: city.longitude });
  }, [city.id, city.latitude, city.longitude]);

  const cityShelters = useMemo(
    () => shelters.filter((s) => s.cityId === city.id),
    [shelters, city.id]
  );

  const cityIncidents = useMemo(
    () =>
      incidents.filter(
        (i) =>
          i.cityId === city.id &&
          (categoryFilter === 'all' || i.category === categoryFilter)
      ),
    [incidents, city.id, categoryFilter]
  );

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [city.latitude, city.longitude],
      zoom: 12,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    sheltersLayerRef.current = L.layerGroup().addTo(map);
    incidentsLayerRef.current = L.layerGroup().addTo(map);
    pinLayerRef.current = L.layerGroup().addTo(map);

    map.on('click', (evt: L.LeafletMouseEvent) => {
      const lat = Math.round(evt.latlng.lat * 100000) / 100000;
      const lng = Math.round(evt.latlng.lng * 100000) / 100000;
      if (pinModeRef.current) {
        setPinCoords({ lat, lng });
        setSidebarTab('report');
        setPinMode(false);
        setSubmitBanner(null);
      }
    });

    mapInstanceRef.current = map;

    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      window.clearTimeout(resizeTimer);
      map.remove();
      mapInstanceRef.current = null;
      sheltersLayerRef.current = null;
      incidentsLayerRef.current = null;
      pinLayerRef.current = null;
      markerByIdRef.current.clear();
    };
  }, []);

  // Recenter map smoothly on city switch
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    map.setView([city.latitude, city.longitude], 12, { animate: true });
  }, [city.id, city.latitude, city.longitude]);

  // Sync shelter & incident markers
  useEffect(() => {
    const sheltersLayer = sheltersLayerRef.current;
    const incidentsLayer = incidentsLayerRef.current;
    if (!sheltersLayer || !incidentsLayer) return;

    sheltersLayer.clearLayers();
    incidentsLayer.clearLayers();
    markerByIdRef.current.clear();

    if (showShelters) {
      cityShelters.forEach((shelter) => {
        const openBeds = Math.max(0, shelter.capacity - shelter.occupied);
        const marker = L.marker([shelter.latitude, shelter.longitude], {
          icon: buildShelterIcon(shelter.status),
        }).bindPopup(`
          <div style="min-width:210px;font-size:12px;line-height:1.45;">
            <div style="font-weight:700;font-size:13px;margin-bottom:3px;">${escapeHtml(shelter.name)}</div>
            <div style="opacity:0.8;margin-bottom:6px;">${escapeHtml(shelter.address)}</div>
            <div style="font-family:'IBM Plex Mono',monospace;margin-bottom:6px;">
              <strong>${openBeds} open beds</strong> (${shelter.occupied}/${shelter.capacity} occupied)
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:4px;font-size:11px;">
              ${shelter.backupPower ? '<span>[Backup Power]</span>' : ''}
              ${shelter.wheelchairAccessible ? '<span>[ADA Wheelchair]</span>' : ''}
              ${shelter.hotMeals ? '<span>[Hot Meals]</span>' : ''}
              ${shelter.chargingStations ? '<span>[Charging]</span>' : ''}
            </div>
            <div style="margin-top:6px;font-family:'IBM Plex Mono',monospace;font-size:11px;">Tel: ${escapeHtml(shelter.phone)}</div>
          </div>
        `);
        marker.addTo(sheltersLayer);
        markerByIdRef.current.set(shelter.id, marker);
      });
    }

    cityIncidents.forEach((inc) => {
      const catLabel = CATEGORY_META[inc.category].label;
      const marker = L.marker([inc.latitude, inc.longitude], {
        icon: buildIncidentIcon(inc),
      }).bindPopup(`
        <div style="min-width:215px;font-size:12px;line-height:1.45;">
          <div style="font-family:'IBM Plex Mono',monospace;font-size:10px;text-transform:uppercase;opacity:0.8;">
            ${escapeHtml(inc.id)} · ${escapeHtml(catLabel)} · ${escapeHtml(inc.severity)}
          </div>
          <div style="font-weight:700;font-size:13px;margin:2px 0 4px;">${escapeHtml(inc.title)}</div>
          <div style="margin-bottom:6px;">${escapeHtml(inc.description)}</div>
          <div style="font-family:'IBM Plex Mono',monospace;font-size:11px;">
            Status: <strong>${escapeHtml(inc.status.replace('_', ' ').toUpperCase())}</strong> · People: ${inc.affectedPeople}
          </div>
        </div>
      `);
      marker.addTo(incidentsLayer);
      markerByIdRef.current.set(inc.id, marker);
    });
  }, [cityShelters, cityIncidents, showShelters]);

  // Show draft pin marker when reporting
  useEffect(() => {
    const pinLayer = pinLayerRef.current;
    if (!pinLayer) return;
    pinLayer.clearLayers();
    if (sidebarTab === 'report' || pinMode) {
      L.marker([pinCoords.lat, pinCoords.lng], {
        icon: buildDraftPinIcon(),
      })
        .bindPopup(
          `<div style="font-size:12px;font-family:'IBM Plex Mono',monospace;"><strong>Draft Incident Pin</strong><br/>${pinCoords.lat.toFixed(5)}, ${pinCoords.lng.toFixed(5)}</div>`
        )
        .addTo(pinLayer);
    }
  }, [pinCoords, sidebarTab, pinMode]);

  const focusMarker = (id: string, lat: number, lng: number) => {
    const map = mapInstanceRef.current;
    if (!map) return;
    map.flyTo([lat, lng], 14, { duration: 0.6 });
    const marker = markerByIdRef.current.get(id);
    if (marker) {
      window.setTimeout(() => marker.openPopup(), 350);
    }
  };

  const handleReportSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const cleanTitle = title.trim();
    const cleanLoc = locationLabel.trim();
    const cleanDesc = description.trim();
    const parsedPeople = Math.max(1, parseInt(affectedPeople, 10) || 1);

    if (cleanTitle.length < 4) {
      setFormError('Enter a concise hazard title (at least 4 characters).');
      return;
    }
    if (cleanDesc.length < 8) {
      setFormError('Provide brief hazard details so responders know what equipment to bring.');
      return;
    }

    onCreateIncident({
      cityId: city.id,
      category,
      severity,
      title: cleanTitle,
      locationLabel:
        cleanLoc ||
        `${city.name} (${pinCoords.lat.toFixed(4)}, ${pinCoords.lng.toFixed(4)})`,
      description: cleanDesc,
      latitude: pinCoords.lat,
      longitude: pinCoords.lng,
      affectedPeople: parsedPeople,
      contactNote: contactNote.trim() || undefined,
    });

    setTitle('');
    setLocationLabel('');
    setDescription('');
    setAffectedPeople('2');
    setContactNote('');
    setSidebarTab('feed');
    setSubmitBanner(
      'Incident pinned on community map, saved to localStorage, and routed to First Responder Dispatch.'
    );
  };

  return (
    <div className="space-y-4">
      {/* Map Control Strip */}
      <section className="fg-panel p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-xl">
            Community Emergency Map · {city.name}
          </h1>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
            Live warming center capacities, ADA access, backup power status, and crowdsourced winter hazard pins.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowShelters((prev) => !prev)}
            className="fg-btn-secondary px-2.5 py-1.5 text-xs flex items-center gap-1.5"
            style={
              showShelters
                ? {
                    backgroundColor: 'var(--sev-safe-bg)',
                    color: 'var(--sev-safe-text)',
                    borderColor: 'var(--sev-safe-border)',
                  }
                : undefined
            }
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>Warming Centers ({cityShelters.length})</span>
          </button>

          <select
            aria-label="Filter map hazards by type"
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(e.target.value as IncidentCategory | 'all')
            }
            className="fg-input px-2.5 py-1.5 text-xs font-medium"
          >
            <option value="all">All Hazard Types</option>
            <option value="black-ice">Black Ice</option>
            <option value="power-outage">Power Outage</option>
            <option value="stranded-vehicle">Stranded Vehicle</option>
            <option value="heat-medical">Heat / Medical Need</option>
          </select>

          <button
            type="button"
            onClick={() => {
              setPinMode((prev) => !prev);
              setSidebarTab('report');
            }}
            className={
              pinMode
                ? 'fg-btn-danger px-3 py-1.5 text-xs flex items-center gap-1.5'
                : 'fg-btn-primary px-3 py-1.5 text-xs flex items-center gap-1.5'
            }
          >
            <Crosshair className="w-3.5 h-3.5" />
            <span>{pinMode ? 'Click Map Now...' : 'Click Map to Pin Hazard'}</span>
          </button>
        </div>
      </section>

      {submitBanner && (
        <div
          className="px-4 py-2.5 rounded text-xs font-medium flex items-center justify-between gap-2"
          style={{
            backgroundColor: 'var(--sev-safe-bg)',
            color: 'var(--sev-safe-text)',
            border: '1px solid var(--sev-safe-border)',
          }}
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {submitBanner}
          </span>
          <button
            type="button"
            onClick={() => setSubmitBanner(null)}
            className="underline text-xs"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Split: 7 Cols Leaflet Map + 5 Cols Feed & Submission Console */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Interactive Leaflet Container */}
        <div
          className={`lg:col-span-7 min-w-0 fg-panel overflow-hidden ${
            pinMode ? 'fg-pin-mode-wrapper' : ''
          }`}
        >
          <div className="relative">
            {pinMode && (
              <div
                className="absolute top-3 left-1/2 -translate-x-1/2 z-[500] px-3 py-1.5 rounded text-xs font-mono-telemetry font-semibold shadow-lg pointer-events-none whitespace-nowrap max-w-[92%] truncate"
                style={{
                  backgroundColor: 'var(--sev-critical)',
                  color: '#ffffff',
                }}
              >
                PIN MODE ACTIVE: Click map to set coordinates
              </div>
            )}

            {/* Keep className strictly static so React never clobbers Leaflet-injected classes */}
            <div
              ref={mapContainerRef}
              className="fg-map-dark w-full h-[460px] lg:h-[600px]"
              aria-label={`Interactive OpenStreetMap for ${city.name}`}
            />
          </div>

          {/* Map Legend Bar */}
          <div
            className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-mono-telemetry"
            style={{
              backgroundColor: 'var(--bg-inset)',
              borderTop: '1px solid var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <div className="flex flex-wrap items-center gap-4">
              <span className="flex items-center gap-1.5">
                <span
                  className="inline-block w-3 h-3 rounded-[3px]"
                  style={{ backgroundColor: '#10b981' }}
                />
                Warming Center (WC)
              </span>
              <span className="flex items-center gap-1.5">
                <span
                  className="inline-block w-3 h-3 rounded-full"
                  style={{ backgroundColor: '#ef4444' }}
                />
                Critical Hazard
              </span>
              <span className="flex items-center gap-1.5">
                <span
                  className="inline-block w-3 h-3 rounded-full"
                  style={{ backgroundColor: '#f97316' }}
                />
                High Hazard
              </span>
              <span className="flex items-center gap-1.5">
                <span
                  className="inline-block w-3 h-3 rounded-full"
                  style={{ backgroundColor: '#eab308' }}
                />
                Moderate Hazard
              </span>
            </div>
            <span style={{ color: 'var(--text-muted)' }}>
              Tiles: OpenStreetMap (No Key)
            </span>
          </div>
        </div>

        {/* Right Side Panel: Directory & Hazard Reporting */}
        <div className="lg:col-span-5 min-w-0 fg-panel overflow-hidden flex flex-col">
          <div
            className="grid grid-cols-2"
            style={{ borderBottom: 'var(--panel-border-width) solid var(--border-subtle)' }}
          >
            <button
              type="button"
              onClick={() => setSidebarTab('feed')}
              className="py-3 px-4 text-xs font-semibold uppercase tracking-wide flex items-center justify-center gap-2 transition-colors"
              style={{
                backgroundColor:
                  sidebarTab === 'feed' ? 'var(--accent-soft)' : 'transparent',
                color:
                  sidebarTab === 'feed' ? 'var(--accent)' : 'var(--text-secondary)',
                borderBottom:
                  sidebarTab === 'feed'
                    ? '2px solid var(--accent)'
                    : '2px solid transparent',
              }}
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>Shelters & Hazards</span>
            </button>
            <button
              type="button"
              onClick={() => setSidebarTab('report')}
              className="py-3 px-4 text-xs font-semibold uppercase tracking-wide flex items-center justify-center gap-2 transition-colors"
              style={{
                backgroundColor:
                  sidebarTab === 'report' ? 'var(--accent-soft)' : 'transparent',
                color:
                  sidebarTab === 'report' ? 'var(--accent)' : 'var(--text-secondary)',
                borderBottom:
                  sidebarTab === 'report'
                    ? '2px solid var(--accent)'
                    : '2px solid transparent',
              }}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Report Hazard</span>
            </button>
          </div>

          {sidebarTab === 'report' ? (
            <form onSubmit={handleReportSubmit} className="p-4 space-y-3.5">
              <div className="fg-panel-inset p-3 flex items-center justify-between gap-2">
                <div>
                  <div
                    className="text-[11px] font-mono-telemetry uppercase"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    Pinned Coordinates
                  </div>
                  <div className="text-xs font-mono-telemetry font-bold">
                    {pinCoords.lat.toFixed(5)}, {pinCoords.lng.toFixed(5)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPinMode(true)}
                  className="fg-btn-secondary px-2.5 py-1 text-xs flex items-center gap-1"
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  <span>Repin on Map</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label
                    htmlFor="hazard-category"
                    className="block text-xs font-semibold"
                  >
                    Hazard Type
                  </label>
                  <select
                    id="hazard-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as IncidentCategory)}
                    className="fg-input w-full px-2.5 py-2 text-sm"
                  >
                    <option value="black-ice">Black Ice</option>
                    <option value="power-outage">Power Outage</option>
                    <option value="stranded-vehicle">Stranded Vehicle</option>
                    <option value="heat-medical">Heat / Medical Need</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="hazard-severity"
                    className="block text-xs font-semibold"
                  >
                    Urgency Level
                  </label>
                  <select
                    id="hazard-severity"
                    value={severity}
                    onChange={(e) => setSeverity(e.target.value as HazardSeverity)}
                    className="fg-input w-full px-2.5 py-2 text-sm"
                  >
                    <option value="critical">Critical (Immediate Life Risk)</option>
                    <option value="high">High (Urgent Dispatch)</option>
                    <option value="moderate">Moderate (Caution / Watch)</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label htmlFor="hazard-title" className="block text-xs font-semibold">
                  Short Incident Summary
                </label>
                <input
                  id="hazard-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Black ice pileup on Oak Bridge ramp"
                  className="fg-input w-full px-3 py-2 text-sm"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2 space-y-1">
                  <label
                    htmlFor="hazard-location"
                    className="block text-xs font-semibold"
                  >
                    Intersection / Address
                  </label>
                  <input
                    id="hazard-location"
                    type="text"
                    value={locationLabel}
                    onChange={(e) => setLocationLabel(e.target.value)}
                    placeholder={`Cross street in ${city.name}`}
                    className="fg-input w-full px-3 py-2 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="hazard-people"
                    className="block text-xs font-semibold"
                  >
                    People Affected
                  </label>
                  <input
                    id="hazard-people"
                    type="number"
                    min={1}
                    max={500}
                    value={affectedPeople}
                    onChange={(e) => setAffectedPeople(e.target.value)}
                    className="fg-input w-full px-3 py-2 text-sm font-mono-telemetry"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="hazard-description"
                  className="block text-xs font-semibold"
                >
                  Field Conditions & Support Needed
                </label>
                <textarea
                  id="hazard-description"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe ice depth, downed lines, medical vulnerability, or snowdrift blockage..."
                  className="fg-input w-full px-3 py-2 text-sm resize-none"
                  required
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="hazard-contact"
                  className="block text-xs font-semibold"
                >
                  Optional Contact / On-Site Note
                </label>
                <input
                  id="hazard-contact"
                  type="text"
                  value={contactNote}
                  onChange={(e) => setContactNote(e.target.value)}
                  placeholder="e.g. Hazard lights on, silver sedan"
                  className="fg-input w-full px-3 py-2 text-sm"
                />
              </div>

              {formError && (
                <p
                  className="text-xs font-medium"
                  style={{ color: 'var(--sev-critical-text)' }}
                >
                  {formError}
                </p>
              )}

              <button
                type="submit"
                className="fg-btn-primary w-full py-2.5 text-sm flex items-center justify-center gap-2"
              >
                <Plus className="w-4 h-4" />
                <span>Submit Hazard to Map & Dispatch</span>
              </button>
            </form>
          ) : (
            <div className="p-4 space-y-5 max-h-[590px] overflow-y-auto">
              {/* Warming Centers List */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h2 className="font-display font-bold text-sm uppercase tracking-wide flex items-center gap-1.5">
                    <Flame className="w-4 h-4" style={{ color: 'var(--sev-safe)' }} />
                    <span>Warming Centers ({cityShelters.length})</span>
                  </h2>
                </div>

                {cityShelters.map((shelter) => {
                  const pct = Math.min(
                    100,
                    Math.round((shelter.occupied / shelter.capacity) * 100)
                  );
                  const openBeds = Math.max(0, shelter.capacity - shelter.occupied);

                  return (
                    <div
                      key={shelter.id}
                      className="fg-panel-inset p-3 space-y-2 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            focusMarker(shelter.id, shelter.latitude, shelter.longitude)
                          }
                          className="text-left hover:underline"
                        >
                          <div className="font-semibold text-sm">{shelter.name}</div>
                          <div
                            className="text-xs"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            {shelter.address}
                          </div>
                        </button>
                        <RiskBadge
                          level={shelter.status === 'near-capacity' ? 'high' : 'safe'}
                          label={`${openBeds} open`}
                        />
                      </div>

                      <div className="flex items-center justify-between text-[11px] font-mono-telemetry">
                        <span style={{ color: 'var(--text-secondary)' }}>
                          Occupancy: {shelter.occupied} / {shelter.capacity} beds ({pct}%)
                        </span>
                        <span
                          className="flex items-center gap-1"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          <Phone className="w-3 h-3" />
                          {shelter.phone}
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {shelter.backupPower && (
                          <span
                            className="text-[11px] px-1.5 py-0.5 rounded-sm flex items-center gap-1"
                            style={{
                              backgroundColor: 'var(--bg-elevated)',
                              color: 'var(--text-secondary)',
                            }}
                          >
                            <BatteryCharging className="w-3 h-3" />
                            Backup Power
                          </span>
                        )}
                        {shelter.wheelchairAccessible && (
                          <span
                            className="text-[11px] px-1.5 py-0.5 rounded-sm flex items-center gap-1"
                            style={{
                              backgroundColor: 'var(--bg-elevated)',
                              color: 'var(--text-secondary)',
                            }}
                          >
                            <Accessibility className="w-3 h-3" />
                            ADA Wheelchair
                          </span>
                        )}
                        {shelter.hotMeals && (
                          <span
                            className="text-[11px] px-1.5 py-0.5 rounded-sm flex items-center gap-1"
                            style={{
                              backgroundColor: 'var(--bg-elevated)',
                              color: 'var(--text-secondary)',
                            }}
                          >
                            <Utensils className="w-3 h-3" />
                            Hot Meals
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Community Hazards Feed */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h2 className="font-display font-bold text-sm uppercase tracking-wide">
                    Reported Hazards ({cityIncidents.length})
                  </h2>
                  <button
                    type="button"
                    onClick={() => setSidebarTab('report')}
                    className="text-xs font-semibold hover:underline"
                    style={{ color: 'var(--accent)' }}
                  >
                    + New Report
                  </button>
                </div>

                {cityIncidents.length === 0 ? (
                  <div className="fg-panel-inset p-4 text-center space-y-2">
                    <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                      No reported winter hazards in {city.name} for the selected filter.
                    </p>
                    <button
                      type="button"
                      onClick={() => setSidebarTab('report')}
                      className="fg-btn-secondary px-3 py-1.5 text-xs"
                    >
                      Report Local Hazard
                    </button>
                  </div>
                ) : (
                  cityIncidents.map((inc) => {
                    const CatIcon = CATEGORY_META[inc.category].icon;
                    return (
                      <div key={inc.id} className="fg-panel-inset p-3 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              focusMarker(inc.id, inc.latitude, inc.longitude)
                            }
                            className="text-left hover:underline"
                          >
                            <div className="flex items-center gap-1.5 text-xs font-mono-telemetry">
                              <CatIcon className="w-3.5 h-3.5" />
                              <span>{inc.id}</span>
                              <span>·</span>
                              <span>{CATEGORY_META[inc.category].label}</span>
                            </div>
                            <div className="font-semibold text-sm mt-0.5">
                              {inc.title}
                            </div>
                          </button>
                          <div className="flex flex-col items-end gap-1 shrink-0">
                            <RiskBadge level={inc.severity} label={inc.severity} />
                            <StatusBadge status={inc.status} />
                          </div>
                        </div>

                        <p
                          className="text-xs leading-relaxed"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {inc.description}
                        </p>

                        <div className="flex items-center justify-between pt-1 text-[11px] font-mono-telemetry">
                          <span style={{ color: 'var(--text-muted)' }}>
                            {inc.locationLabel} · {inc.affectedPeople} affected
                          </span>
                          <button
                            type="button"
                            onClick={() => onOpenDispatchForIncident(inc.id)}
                            className="flex items-center gap-1 font-semibold hover:underline"
                            style={{ color: 'var(--accent)' }}
                          >
                            <Radio className="w-3 h-3" />
                            <span>Dispatch</span>
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
