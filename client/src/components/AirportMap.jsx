import React, { useEffect, useMemo, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import {
  Search, Navigation, LocateFixed, MapPin, Layers, Accessibility,
  AlertTriangle, X, ChevronRight, ArrowUpDown, Sparkles, Clock,
  Footprints, Train, ShieldCheck, CheckCircle2, Eye
} from 'lucide-react';

const LEVELS = [
  { label: '5', f: 4 },
  { label: '4', f: 3 },
  { label: '3', f: 2 },
  { label: '2', f: 1 },
  { label: '1', f: 0 },
  { label: 'U1', f: -1 },
  { label: 'U2', f: -2 }
];

const LEVEL_TO_FILTER = Object.fromEntries(LEVELS.map(l => [l.label, l.f]));

const QUICK_SPOTS = [
  { label: 'Regional Train Station (T1 · U1)', lat: 50.051166, lng: 8.571503, level: 'U1', terminal: '1' },
  { label: 'Long-Distance Train Station (T1 · Lvl 3)', lat: 50.052936, lng: 8.569758, level: '3', terminal: '1' },
  { label: 'Terminal 1 Check-In Hall B (Lvl 2)', lat: 50.050686, lng: 8.57172, level: '2', terminal: '1' },
  { label: 'Terminal 1 Arrivals / Baggage B (Lvl 1)', lat: 50.05076, lng: 8.571908, level: '1', terminal: '1' },
  { label: 'Terminal 3 Check-In Hall J (Lvl 3)', lat: 50.029146, lng: 8.581485, level: '3', terminal: '3' },
  { label: 'Terminal 3 Arrivals / Belts 71-78 (Lvl 1)', lat: 50.028842, lng: 8.58192, level: '1', terminal: '3' },
  { label: 'SkyLine Station Terminal 1 (Lvl 3)', lat: 50.051569, lng: 8.572621, level: '3', terminal: '1' },
  { label: 'SkyLine Station Terminal 3 (Lvl 3)', lat: 50.028376, lng: 8.582567, level: '3', terminal: '3' }
];

const CAT_FILTERS = [
  { id: 'all', label: 'All Mini Items', color: '#2563eb' },
  { id: 'gate', label: 'Gates', color: '#1d4ed8' },
  { id: 'wc', label: 'Toilets & Baby', color: '#0d9488' },
  { id: 'water', label: 'Water & Care', color: '#0284c7' },
  { id: 'vertical', label: 'Lifts & Escalators', color: '#4f46e5' },
  { id: 'border', label: 'Passport & Security', color: '#d97706' },
  { id: 'baggage', label: 'Baggage', color: '#7c3aed' },
  { id: 'food', label: 'Eat & Drink', color: '#ea580c' },
  { id: 'shop', label: 'Shops & Pharmacy', color: '#db2777' },
  { id: 'lounge', label: 'Lounges', color: '#0f172a' },
  { id: 'help', label: 'Medical, Police & Info', color: '#dc2626' },
  { id: 'transit', label: 'Train, Bus & SkyLine', color: '#16a34a' }
];

function classifyPoiFilter(p) {
  const cn = (p.catName || '').toLowerCase();
  const nm = (p.name || '').toLowerCase();
  if (p.bucket === 'gate' || cn === 'gate') return 'gate';
  if (p.bucket === 'wc' || cn.includes('toilet') || nm.includes('baby')) return 'wc';
  if (cn.includes('drinking fountain') || cn.includes('relaxation') || cn.includes('smoking')) return 'water';
  if (cn.includes('elevator') || cn.includes('escalator') || cn.includes('door')) return 'vertical';
  if (cn.includes('passport') || cn.includes('security') || cn.includes('customs') || nm.includes('smartway')) return 'border';
  if (cn.includes('baggage') || nm.includes('belt ') || nm.includes('band ')) return 'baggage';
  if (p.bucket === 'food') return 'food';
  if (cn.includes('medical') || cn.includes('information') || nm.includes('police') || nm.includes('infogate') || nm.includes('lost and found') || nm.includes('fracare')) return 'help';
  if (p.bucket === 'shop') return 'shop';
  if (p.bucket === 'lounge') return 'lounge';
  if (p.bucket === 'rail' || cn.includes('train') || cn.includes('bus') || cn.includes('change of terminal') || cn.includes('taxi') || cn.includes('parking')) return 'transit';
  return 'service';
}

function colorForGroup(group) {
  return CAT_FILTERS.find(c => c.id === group)?.color || '#475569';
}

function shortBadge(p, group) {
  if (group === 'gate') {
    const m = p.name.match(/([A-Z]\d+[A-Z]?)/i);
    return m ? m[1].toUpperCase() : p.name.slice(0, 4);
  }
  if (group === 'wc') return 'WC';
  if (group === 'water') return p.catName.includes('Smoking') ? 'SMK' : 'H2O';
  if (group === 'vertical') {
    if (p.catName.includes('Elevator')) return 'ELV';
    if (p.catName.includes('Escalator')) return 'ESC';
    return 'DR';
  }
  if (group === 'border') return p.catName.includes('Passport') ? 'PAS' : 'SEC';
  if (group === 'baggage') return 'BAG';
  if (group === 'food') return 'EAT';
  if (group === 'shop') return 'SHP';
  if (group === 'lounge') return 'LNG';
  if (group === 'help') return p.name.toLowerCase().includes('medical') ? '+' : p.name.toLowerCase().includes('police') ? 'POL' : 'INF';
  if (group === 'transit') return 'TRN';
  return '•';
}

// Replace level filter integer recursively in MapLibre style layers
function updateLevelInFilter(expr, targetF) {
  if (!Array.isArray(expr)) return expr;
  if ((expr[0] === '==' || expr[0] === '!=') && expr[1] === 'level' && typeof expr[2] === 'number') {
    return [expr[0], 'level', targetF];
  }
  if (expr[0] === '==' && Array.isArray(expr[1]) && expr[1][0] === 'get' && expr[1][1] === 'level' && typeof expr[2] === 'number') {
    return ['==', ['get', 'level'], targetF];
  }
  return expr.map(item => updateLevelInFilter(item, targetF));
}

export default function AirportMap({
  pois = [],
  areas = [],
  realtime = null,
  externalTarget = null,
  externalOrigin = null,
  externalRoute = null,
  sosPickNonce = 0,
  onClearExternalRoute,
  onOpenSosWithLocation,
  onPickLocationForSos
}) {
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef([]);
  const userMarkerRef = useRef(null);
  const destMarkerRef = useRef(null);
  const originalFiltersRef = useRef(new Map());

  const [mapReady, setMapReady] = useState(false);
  const [styleLoaded, setStyleLoaded] = useState(false);
  const [activeLevel, setActiveLevel] = useState('2');
  const [showAllFloors, setShowAllFloors] = useState(false);
  const [showAllMini, setShowAllMini] = useState(true);
  const [selectedCat, setSelectedCat] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPoi, setSelectedPoi] = useState(null);
  const [poiDetail, setPoiDetail] = useState(null);

  // Navigation ("Go from My Location -> Wanted")
  const [myLocation, setMyLocation] = useState({
    label: 'Terminal 1 Check-In Hall B (Lvl 2)',
    lat: 50.050686,
    lng: 8.57172,
    level: '2',
    isGps: false
  });
  const [wantedDest, setWantedDest] = useState(null);
  const [fromSearch, setFromSearch] = useState('Terminal 1 Check-In Hall B (Lvl 2)');
  const [toSearch, setToSearch] = useState('');
  const [accessible, setAccessible] = useState(false);
  const [routeResult, setRouteResult] = useState(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [pickMode, setPickMode] = useState(null); // null | 'from' | 'to' | 'sos'
  const [gpsStatus, setGpsStatus] = useState('');
  const [zoomLevel, setZoomLevel] = useState(16.2);
  const [navPanelOpen, setNavPanelOpen] = useState(true);

  const pickModeRef = useRef(pickMode);
  pickModeRef.current = pickMode;

  const activeLevelRef = useRef(activeLevel);
  activeLevelRef.current = activeLevel;

  const enriched = useMemo(() => {
    return pois.map(p => {
      const group = classifyPoiFilter(p);
      return {
        ...p,
        group,
        color: colorForGroup(group),
        badge: shortBadge(p, group)
      };
    });
  }, [pois]);

  // Initialize MapLibre GL with official FRA Infsoft indoor style + fallback base
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    let cancelled = false;

    async function initMap() {
      let styleObj = {
        version: 8,
        name: 'FRA Fallback Base',
        sources: {},
        layers: [
          { id: 'bg', type: 'background', paint: { 'background-color': '#e9eff6' } }
        ]
      };

      try {
        const res = await fetch(
          'https://tilesservices.webservices.infsoft.com/api/mapstyle/style/4d41deff-8cf8-4824-859e-d7bf8a70566a?config=level:1;3d:false;mapstyle:;customstyle:;zoomfilter:true;catlayer:true;selectionlayer:true;levelDatasources:false;lcid:&env=Production'
        );
        if (res.ok) {
          const json = await res.json();
          const { sprite, ...withoutSprite } = json;
          styleObj = withoutSprite;
        }
      } catch {
        // Fallback style already set
      }

      if (cancelled) return;

      const map = new maplibregl.Map({
        container: mapContainerRef.current,
        style: styleObj,
        center: [8.5718, 50.0493],
        zoom: 16.2,
        minZoom: 12.5,
        maxZoom: 21,
        pitch: 0,
        bearing: 0,
        attributionControl: false
      });

      map.addControl(new maplibregl.NavigationControl({ showCompass: true }), 'bottom-right');

      map.on('load', () => {
        if (cancelled) return;

        // Snapshot original Infsoft layer filters for fast floor switching
        for (const layer of map.getStyle().layers || []) {
          if (layer.source && layer.source.startsWith('loc-')) {
            const f = map.getFilter(layer.id);
            if (f) originalFiltersRef.current.set(layer.id, JSON.parse(JSON.stringify(f)));
          }
          // Hide built-in sprite-dependent loc-pois icon layers if sprite stripped so our rich interactive pins handle them cleanly
          if (layer.id === 'loc-pois' || layer.id === 'loc-pois-cats' || layer.id === 'loc-pois-selection') {
            try {
              map.setLayoutProperty(layer.id, 'visibility', 'none');
            } catch {}
          }
        }

        // Add Terminal & Zone footprint GeoJSON fallback/enhancement layers
        const areaFeatures = [];
        for (const a of areas || []) {
          if (Array.isArray(a.g) && a.g.length >= 3) {
            areaFeatures.push({
              type: 'Feature',
              properties: { name: a.n, kind: a.k || 'area', short: a.s || '' },
              geometry: { type: 'Polygon', coordinates: [[...a.g, a.g[0]]] }
            });
          }
          for (const z of a.z || []) {
            if (Array.isArray(z.g) && z.g.length >= 3) {
              areaFeatures.push({
                type: 'Feature',
                properties: { name: z.n, kind: z.k || 'zone', short: z.s || '' },
                geometry: { type: 'Polygon', coordinates: [[...z.g, z.g[0]]] }
              });
            }
          }
        }

        map.addSource('fra-areas-poly', {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: areaFeatures }
        });

        map.addLayer({
          id: 'fra-areas-fill',
          type: 'fill',
          source: 'fra-areas-poly',
          paint: {
            'fill-color': [
              'match',
              ['get', 'kind'],
              'terminal', 'rgba(37, 99, 235, 0.06)',
              'pier', 'rgba(14, 165, 233, 0.09)',
              'checkin', 'rgba(245, 158, 11, 0.09)',
              'arrivals', 'rgba(16, 185, 129, 0.08)',
              'rgba(100, 116, 139, 0.07)'
            ],
            'fill-outline-color': 'rgba(30, 64, 175, 0.25)'
          }
        });

        map.addLayer({
          id: 'fra-areas-outline',
          type: 'line',
          source: 'fra-areas-poly',
          paint: {
            'line-color': 'rgba(30, 58, 138, 0.3)',
            'line-width': 1.4
          }
        });

        // SkyLine alignment reference subtle corridor
        map.addSource('fra-skyline-ref', {
          type: 'geojson',
          data: {
            type: 'Feature',
            geometry: {
              type: 'LineString',
              coordinates: [
                [8.568234, 50.047973],
                [8.572621, 50.051569],
                [8.578751, 50.050855],
                [8.5772, 50.0415],
                [8.5805, 50.0345],
                [8.582567, 50.028376]
              ]
            }
          }
        });
        map.addLayer({
          id: 'fra-skyline-ref-line',
          type: 'line',
          source: 'fra-skyline-ref',
          paint: {
            'line-color': 'rgba(147, 51, 234, 0.28)',
            'line-width': 2.5,
            'line-dasharray': [3, 3]
          }
        });

        // Active route sources & layers
        map.addSource('fra-route-walk', {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: [] }
        });
        map.addSource('fra-route-transit', {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: [] }
        });

        map.addLayer({
          id: 'fra-route-halo',
          type: 'line',
          source: 'fra-route-walk',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#ffffff', 'line-width': 9, 'line-opacity': 0.9 }
        });

        map.addLayer({
          id: 'fra-route-main',
          type: 'line',
          source: 'fra-route-walk',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            'line-color': ['case', ['get', 'isSos'], '#dc2626', '#2563eb'],
            'line-width': 5
          }
        });

        map.addLayer({
          id: 'fra-route-transit-line',
          type: 'line',
          source: 'fra-route-transit',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            'line-color': '#9333ea',
            'line-width': 5,
            'line-dasharray': [2, 1.5]
          }
        });

        setStyleLoaded(true);
        setMapReady(true);
      });

      map.on('zoomend', () => {
        setZoomLevel(map.getZoom());
      });

      map.on('click', e => {
        const mode = pickModeRef.current;
        if (!mode) return;
        const { lng, lat } = e.lngLat;
        const lvl = activeLevelRef.current;
        const term = lat < 50.039 ? '3' : '1';
        if (mode === 'from') {
          const loc = {
            label: `Picked Spot · Terminal ${term} (Level ${lvl})`,
            lat,
            lng,
            level: lvl,
            isGps: false
          };
          setMyLocation(loc);
          setFromSearch(loc.label);
          setPickMode(null);
        } else if (mode === 'to') {
          const dest = {
            id: 'custom_dest',
            name: `Pinned Destination · Terminal ${term} (Level ${lvl})`,
            lat,
            lng,
            level: lvl,
            terminal: term,
            catName: 'Pinned Spot'
          };
          setWantedDest(dest);
          setToSearch(dest.name);
          setPickMode(null);
        } else if (mode === 'sos') {
          setPickMode(null);
          onPickLocationForSos?.({
            label: `Map Pin · Terminal ${term} (Level ${lvl})`,
            terminal: term,
            level: lvl,
            lat,
            lng
          });
        }
      });

      mapRef.current = map;
    }

    initMap();

    return () => {
      cancelled = true;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, [areas]);

  // Apply floor filter to MapLibre Infsoft indoor vector layers
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleLoaded) return;
    const targetF = LEVEL_TO_FILTER[activeLevel] ?? 1;
    for (const [layerId, origFilter] of originalFiltersRef.current.entries()) {
      try {
        if (map.getLayer(layerId)) {
          map.setFilter(layerId, updateLevelInFilter(origFilter, targetF));
        }
      } catch {}
    }
  }, [activeLevel, styleLoaded]);

  // Handle external POI target (from Flight Board, Luggage Tracker, Passport Control, Terminals, or Cabinet)
  useEffect(() => {
    if (!externalTarget) return;
    const targetLvl = String(externalTarget.level || '2');
    if (LEVEL_TO_FILTER[targetLvl] !== undefined) {
      setActiveLevel(targetLvl);
    }
    setWantedDest(externalTarget);
    setToSearch(externalTarget.name);
    setSelectedPoi(externalTarget);

    if (externalOrigin) {
      setMyLocation(externalOrigin);
      setFromSearch(externalOrigin.label);
    }

    const map = mapRef.current;
    if (map && externalTarget.lat && externalTarget.lng) {
      map.flyTo({ center: [externalTarget.lng, externalTarget.lat], zoom: 17.6, duration: 900 });
    }
  }, [externalTarget, externalOrigin]);

  // Handle external SOS route
  useEffect(() => {
    if (externalRoute) {
      setRouteResult(externalRoute);
    }
  }, [externalRoute]);

  // Enter map click-to-pick mode when requested by SOS modal
  useEffect(() => {
    if (sosPickNonce > 0) {
      setPickMode('sos');
    }
  }, [sosPickNonce]);

  // Fetch detailed POI opening hours & description on selection
  useEffect(() => {
    if (!selectedPoi || !selectedPoi.id || String(selectedPoi.id).startsWith('custom')) {
      setPoiDetail(null);
      return;
    }
    let alive = true;
    fetch(`/api/fra/pois/${encodeURIComponent(selectedPoi.id)}`)
      .then(r => (r.ok ? r.json() : null))
      .then(d => {
        if (alive && d) setPoiDetail(d);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [selectedPoi]);

  // Calculate route automatically when both myLocation & wantedDest exist
  useEffect(() => {
    if (!myLocation || !wantedDest) return;
    let cancelled = false;
    async function calcRoute() {
      setRouteLoading(true);
      try {
        const params = new URLSearchParams({
          fromLat: String(myLocation.lat),
          fromLng: String(myLocation.lng),
          fromLevel: String(myLocation.level || '2'),
          toLat: String(wantedDest.lat),
          toLng: String(wantedDest.lng),
          toLevel: String(wantedDest.level || '2'),
          accessible: accessible ? '1' : '0'
        });
        const res = await fetch(`/api/fra/route?${params.toString()}`);
        const data = await res.json();
        if (!cancelled && data.ok) {
          setRouteResult({ ...data, isSos: false });
          onClearExternalRoute?.();
        }
      } catch (e) {
        console.error(e);
      } finally {
        if (!cancelled) setRouteLoading(false);
      }
    }
    calcRoute();
    return () => {
      cancelled = true;
    };
  }, [myLocation, wantedDest, accessible]);

  // Draw route GeoJSON on MapLibre
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleLoaded) return;

    const walkFeatures = [];
    const transitFeatures = [];
    const isSos = Boolean(routeResult?.isSos);

    if (routeResult?.steps) {
      for (const s of routeResult.steps) {
        if (!Array.isArray(s.p) || s.p.length < 2) continue;
        const coords = s.p.map(pt => [pt[0], pt[1]]);
        const feat = {
          type: 'Feature',
          properties: { level: s.l, isSos },
          geometry: { type: 'LineString', coordinates: coords }
        };
        if (s.k === 'transit') {
          transitFeatures.push(feat);
        } else {
          walkFeatures.push(feat);
        }
      }
    }

    map.getSource('fra-route-walk')?.setData({ type: 'FeatureCollection', features: walkFeatures });
    map.getSource('fra-route-transit')?.setData({ type: 'FeatureCollection', features: transitFeatures });

    // Fit map bounds to route if present
    const allCoords = [
      ...walkFeatures.flatMap(f => f.geometry.coordinates),
      ...transitFeatures.flatMap(f => f.geometry.coordinates)
    ];
    if (allCoords.length >= 2) {
      const bounds = allCoords.reduce(
        (b, c) => b.extend(c),
        new maplibregl.LngLatBounds(allCoords[0], allCoords[0])
      );
      map.fitBounds(bounds, { padding: { top: 90, bottom: 90, left: 370, right: 90 }, maxZoom: 18, duration: 800 });
    }
  }, [routeResult, styleLoaded]);

  // Render "My Location" pulsing blue marker & Destination marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    if (userMarkerRef.current) {
      userMarkerRef.current.remove();
      userMarkerRef.current = null;
    }

    if (myLocation?.lat && myLocation?.lng) {
      const el = document.createElement('div');
      el.className = 'relative flex items-center justify-center';
      el.innerHTML = `
        <div class="w-8 h-8 rounded-full bg-blue-500/35 fra-user-pulse absolute"></div>
        <div class="w-4 h-4 rounded-full bg-blue-600 border-2 border-white shadow-lg relative z-10"></div>
      `;
      userMarkerRef.current = new maplibregl.Marker({ element: el })
        .setLngLat([myLocation.lng, myLocation.lat])
        .addTo(map);
    }

    if (destMarkerRef.current) {
      destMarkerRef.current.remove();
      destMarkerRef.current = null;
    }

    if (wantedDest?.lat && wantedDest?.lng) {
      const el = document.createElement('div');
      el.innerHTML = `
        <div class="px-2.5 py-1 rounded-full ${routeResult?.isSos ? 'bg-red-600' : 'bg-amber-400 text-slate-950'} text-xs font-extrabold shadow-xl border-2 border-white whitespace-nowrap">
          ★ ${wantedDest.name.slice(0, 22)}
        </div>
      `;
      destMarkerRef.current = new maplibregl.Marker({ element: el, anchor: 'bottom' })
        .setLngLat([wantedDest.lng, wantedDest.lat])
        .addTo(map);
    }
  }, [myLocation, wantedDest, mapReady, routeResult]);

  // Filtered POIs visible on current floor (or all floors)
  const visiblePois = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = enriched.filter(p => {
      if (!showAllFloors && String(p.level) !== String(activeLevel)) return false;
      if (selectedCat !== 'all' && p.group !== selectedCat) return false;
      if (q) {
        return (
          p.name.toLowerCase().includes(q) ||
          p.catName.toLowerCase().includes(q) ||
          (p.pier || '').toLowerCase().includes(q)
        );
      }
      return true;
    });

    // If not searching and zoom is zoomed out & showAllMini is false, prioritize gates/border/help/transit;
    // when showAllMini is ON (default!), render rich mini POIs up to a smooth DOM cap!
    if (!q && !showAllMini) {
      list = list.filter(p => ['gate', 'border', 'help', 'transit', 'baggage', 'lounge'].includes(p.group));
    }

    // Spatial cap for ultra-smooth 60fps interaction (shows up to 260 markers at a time prioritized by zoom & importance)
    const priority = { gate: 1, help: 2, border: 3, baggage: 4, transit: 5, lounge: 6, food: 7, shop: 8, wc: 9, water: 10, vertical: 11, service: 12 };
    list.sort((a, b) => (priority[a.group] || 99) - (priority[b.group] || 99));
    return list.slice(0, zoomLevel >= 16.5 ? 280 : 160);
  }, [enriched, activeLevel, showAllFloors, selectedCat, searchQuery, showAllMini, zoomLevel]);

  // Mount DOM markers for visible POIs
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    for (const m of markersRef.current) m.remove();
    markersRef.current = [];

    for (const p of visiblePois) {
      const el = document.createElement('button');
      el.type = 'button';
      const isGate = p.group === 'gate';
      const isSelected = selectedPoi?.id === p.id;
      el.className = 'group cursor-pointer focus:outline-none';
      el.title = `${p.name} (${p.catName}) · T${p.terminal} Pier ${p.pier || '-'} · Level ${p.level}`;

      if (isGate) {
        el.innerHTML = `
          <div style="background:${isSelected ? '#f59e0b' : p.color};color:${isSelected ? '#00001d' : '#fff'}"
            class="px-1.5 py-0.5 rounded-md text-[10px] font-extrabold shadow-md border border-white/90 hover:scale-110 transition">
            ${p.badge}
          </div>
        `;
      } else {
        el.innerHTML = `
          <div style="background:${p.color}"
            class="w-6 h-6 rounded-full text-white text-[8px] font-bold flex items-center justify-center shadow-md border ${
              isSelected ? 'border-amber-300 ring-2 ring-amber-400 scale-125' : 'border-white/90'
            } hover:scale-125 transition">
            ${p.badge}
          </div>
        `;
      }

      el.addEventListener('click', ev => {
        ev.stopPropagation();
        if (pickModeRef.current === 'from') {
          const loc = { label: `${p.name} (T${p.terminal} · Lvl ${p.level})`, lat: p.lat, lng: p.lng, level: p.level };
          setMyLocation(loc);
          setFromSearch(loc.label);
          setPickMode(null);
          return;
        }
        if (pickModeRef.current === 'to') {
          setWantedDest(p);
          setToSearch(p.name);
          setPickMode(null);
          return;
        }
        if (pickModeRef.current === 'sos') {
          setPickMode(null);
          onPickLocationForSos?.({
            label: `${p.name} (T${p.terminal} Pier ${p.pier || '-'} · Lvl ${p.level})`,
            terminal: p.terminal,
            level: p.level,
            lat: p.lat,
            lng: p.lng
          });
          return;
        }
        setSelectedPoi(p);
      });

      const marker = new maplibregl.Marker({ element: el })
        .setLngLat([p.lng, p.lat])
        .addTo(map);
      markersRef.current.push(marker);
    }
  }, [visiblePois, mapReady, selectedPoi]);

  // Search dropdown suggestions for From / To
  const fromMatches = useMemo(() => {
    const q = fromSearch.trim().toLowerCase();
    if (!q || q === myLocation?.label?.toLowerCase()) return [];
    const quick = QUICK_SPOTS.filter(s => s.label.toLowerCase().includes(q));
    const poiHits = enriched
      .filter(p => p.name.toLowerCase().includes(q) || p.catName.toLowerCase().includes(q))
      .slice(0, 6)
      .map(p => ({ label: `${p.name} (T${p.terminal} · Lvl ${p.level})`, lat: p.lat, lng: p.lng, level: p.level }));
    return [...quick, ...poiHits].slice(0, 8);
  }, [fromSearch, enriched, myLocation]);

  const toMatches = useMemo(() => {
    const q = toSearch.trim().toLowerCase();
    if (!q || q === wantedDest?.name?.toLowerCase()) return [];
    return enriched
      .filter(p => p.name.toLowerCase().includes(q) || p.catName.toLowerCase().includes(q) || (p.pier && `pier ${p.pier}`.toLowerCase().includes(q)))
      .slice(0, 10);
  }, [toSearch, enriched, wantedDest]);

  const handleUseRealGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus('GPS unavailable in browser — placed at Terminal 1 Check-In B');
      return;
    }
    setGpsStatus('Locating your GPS position...');
    navigator.geolocation.getCurrentPosition(
      pos => {
        const { latitude, longitude } = pos.coords;
        const inFra = latitude > 50.01 && latitude < 50.07 && longitude > 8.51 && longitude < 8.63;
        if (inFra) {
          const term = latitude < 50.039 ? '3' : '1';
          const loc = { label: `Live GPS · Terminal ${term}`, lat: latitude, lng: longitude, level: activeLevel, isGps: true };
          setMyLocation(loc);
          setFromSearch(loc.label);
          setGpsStatus('Locked to your live Frankfurt Airport GPS!');
          mapRef.current?.flyTo({ center: [longitude, latitude], zoom: 17.5 });
        } else {
          // User is outside FRA (e.g. Košice / remote) — snap gracefully to FRA entry hub
          const loc = { label: 'Remote GPS → Snapped to T1 Regional Station (U1)', lat: 50.051166, lng: 8.571503, level: 'U1', isGps: true };
          setMyLocation(loc);
          setFromSearch(loc.label);
          setActiveLevel('U1');
          setGpsStatus('Outside FRA perimeter — snapped to T1 Regional Train entry (or tap map to move!)');
          mapRef.current?.flyTo({ center: [loc.lng, loc.lat], zoom: 17 });
        }
      },
      () => {
        setGpsStatus('Location permission declined — tap map or pick any terminal spot.');
      },
      { timeout: 6000 }
    );
  };

  const flyToHub = (lng, lat, lvl, zoom = 16.4) => {
    if (lvl) setActiveLevel(lvl);
    mapRef.current?.flyTo({ center: [lng, lat], zoom, duration: 900 });
  };

  const swapFromTo = () => {
    if (!wantedDest || !myLocation) return;
    const prevFrom = myLocation;
    const newFrom = { label: wantedDest.name, lat: wantedDest.lat, lng: wantedDest.lng, level: wantedDest.level || '2' };
    const newTo = { id: 'swapped', name: prevFrom.label, lat: prevFrom.lat, lng: prevFrom.lng, level: prevFrom.level || '2', catName: 'Start Point', terminal: prevFrom.lat < 50.039 ? '3' : '1' };
    setMyLocation(newFrom);
    setFromSearch(newFrom.label);
    setWantedDest(newTo);
    setToSearch(newTo.name);
  };

  return (
    <section className="max-w-[1440px] mx-auto px-3 sm:px-6 py-4 space-y-3">
      {/* Top Quick Terminal Jump & Status Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400 mr-1">Jump to:</span>
          <button onClick={() => flyToHub(8.5718, 50.0488, '2', 16.0)} className="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-900 text-xs font-semibold transition cursor-pointer">
            Terminal 1 (A/B/C/Z)
          </button>
          <button onClick={() => flyToHub(8.5797, 50.0305, '3', 16.2)} className="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-900 text-xs font-semibold transition cursor-pointer">
            Terminal 3 (G/H/J)
          </button>
          <button onClick={() => flyToHub(8.5715, 50.0512, 'U1', 17.4)} className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-semibold transition cursor-pointer">
            Regional Train (U1)
          </button>
          <button onClick={() => flyToHub(8.5697, 50.0529, '3', 17.2)} className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-semibold transition cursor-pointer">
            Fernbahnhof / Squaire
          </button>
          <button onClick={() => flyToHub(8.5755, 50.040, '2', 13.8)} className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition cursor-pointer">
            Full Airport
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showAllMini}
              onChange={e => setShowAllMini(e.target.checked)}
              className="accent-blue-600 rounded"
            />
            <Eye className="w-3.5 h-3.5 text-blue-600" />
            <span>Show All Mini Facilities ({pois.length.toLocaleString()})</span>
          </label>

          <button
            onClick={() => onOpenSosWithLocation?.(myLocation)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold shadow-sm transition cursor-pointer"
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>SOS From Here</span>
          </button>
        </div>
      </div>

      {/* Category Filter Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {CAT_FILTERS.map(c => {
          const active = selectedCat === c.id;
          return (
            <button
              key={c.id}
              onClick={() => setSelectedCat(c.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap inline-flex items-center gap-1.5 border transition cursor-pointer ${
                active
                  ? 'bg-[#00001d] text-white border-[#00001d] shadow-sm'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
              }`}
            >
              <span className="w-2 h-2 rounded-full shrink-0" style={{ background: c.color }} />
              {c.label}
            </button>
          );
        })}
      </div>

      {/* Main Interactive Map Workspace */}
      <div className="relative h-[74vh] min-h-[600px] max-h-[860px] rounded-3xl overflow-hidden border border-slate-200 shadow-xl bg-slate-100">
        {/* MapLibre Canvas */}
        <div ref={mapContainerRef} className="absolute inset-0 w-full h-full" />

        {/* Pick Mode Instruction Banner */}
        {pickMode && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30 bg-slate-950 text-white px-5 py-2.5 rounded-2xl shadow-2xl border border-amber-400 flex items-center gap-3">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-ping" />
            <span className="text-xs sm:text-sm font-semibold">
              {pickMode === 'from' && 'Click anywhere on the map (or any pin) to set YOUR LOCATION'}
              {pickMode === 'to' && 'Click anywhere on the map (or any pin) to set YOUR DESTINATION'}
              {pickMode === 'sos' && 'Click on the map where you are right now for immediate SOS help'}
            </span>
            <button onClick={() => setPickMode(null)} className="p-1 rounded-lg bg-white/15 hover:bg-white/25 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Left Control Drawer: Search + "Go From My Location -> Wanted" + Directions */}
        <div className="absolute top-3 left-3 bottom-3 z-20 w-[calc(100%-24px)] sm:w-[355px] flex flex-col gap-2.5 pointer-events-none">
          {/* Quick Filter POI Search */}
          <div className="bg-white/95 backdrop-blur-md rounded-2xl shadow-lg border border-slate-200 p-2.5 pointer-events-auto">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Filter map: Gate Z62, toilets, water, lounge..."
                className="w-full pl-9 pr-8 py-2 rounded-xl bg-slate-100 focus:bg-white border border-transparent focus:border-blue-500 text-xs sm:text-sm outline-none transition"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500 px-1">
              <span>Showing <strong>{visiblePois.length}</strong> facilities on {showAllFloors ? 'all levels' : `Level ${activeLevel}`}</span>
              <button
                onClick={() => setNavPanelOpen(v => !v)}
                className="text-blue-600 font-semibold hover:underline cursor-pointer"
              >
                {navPanelOpen ? 'Hide Navigator' : 'Open Navigator'}
              </button>
            </div>
          </div>

          {/* Go From My Location -> Wanted Navigator */}
          {navPanelOpen && (
            <div className="bg-white/95 backdrop-blur-md rounded-2xl shadow-xl border border-slate-200 p-3.5 flex-1 overflow-y-auto pointer-events-auto flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center">
                    <Navigation className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-sm text-slate-900">Go To Destination</h3>
                    <p className="text-[11px] text-slate-500">From your location to anywhere in FRA</p>
                  </div>
                </div>
                <button
                  onClick={swapFromTo}
                  title="Swap start and destination"
                  className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                >
                  <ArrowUpDown className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* FROM input */}
              <div className="space-y-1.5 relative">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-blue-700">1. My Location (Start)</label>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={handleUseRealGps}
                      className="text-[11px] px-2 py-0.5 rounded-md bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <LocateFixed className="w-3 h-3" />
                      GPS
                    </button>
                    <button
                      onClick={() => setPickMode(pickMode === 'from' ? null : 'from')}
                      className={`text-[11px] px-2 py-0.5 rounded-md font-semibold cursor-pointer ${
                        pickMode === 'from' ? 'bg-amber-400 text-slate-950' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                      }`}
                    >
                      Tap Map
                    </button>
                  </div>
                </div>
                <input
                  type="text"
                  value={fromSearch}
                  onChange={e => setFromSearch(e.target.value)}
                  placeholder="Type terminal, train station, gate..."
                  className="w-full px-3 py-2 rounded-xl bg-blue-50/70 border border-blue-200 focus:border-blue-500 focus:bg-white text-xs font-medium outline-none"
                />
                {gpsStatus && <div className="text-[11px] text-blue-700 bg-blue-50 px-2 py-1 rounded-lg">{gpsStatus}</div>}
                {fromMatches.length > 0 && (
                  <div className="absolute left-0 right-0 top-full mt-1 z-30 bg-white rounded-xl border border-slate-200 shadow-xl max-h-44 overflow-y-auto">
                    {fromMatches.map((m, i) => (
                      <button
                        key={i}
                        onClick={() => {
                          setMyLocation(m);
                          setFromSearch(m.label);
                          setActiveLevel(String(m.level || '2'));
                        }}
                        className="w-full px-3 py-2 text-left text-xs hover:bg-blue-50 border-b border-slate-100 last:border-0 cursor-pointer flex items-center justify-between"
                      >
                        <span className="font-medium text-slate-800 truncate">{m.label}</span>
                        <span className="text-[10px] text-slate-400 ml-2 shrink-0">Lvl {m.level}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* TO input */}
              <div className="space-y-1.5 relative">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-amber-700">2. Wanted Destination</label>
                  <button
                    onClick={() => setPickMode(pickMode === 'to' ? null : 'to')}
                    className={`text-[11px] px-2 py-0.5 rounded-md font-semibold cursor-pointer ${
                      pickMode === 'to' ? 'bg-amber-400 text-slate-950' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                    }`}
                  >
                    Tap Map
                  </button>
                </div>
                <input
                  type="text"
                  value={toSearch}
                  onChange={e => setToSearch(e.target.value)}
                  placeholder="Where do you want to go? (e.g. Gate Z62, Belt 14, Toilets...)"
                  className="w-full px-3 py-2 rounded-xl bg-amber-50/70 border border-amber-200 focus:border-amber-500 focus:bg-white text-xs font-medium outline-none"
                />
                {toMatches.length > 0 && (
                  <div className="absolute left-0 right-0 top-full mt-1 z-30 bg-white rounded-xl border border-slate-200 shadow-xl max-h-48 overflow-y-auto">
                    {toMatches.map(p => (
                      <button
                        key={p.id}
                        onClick={() => {
                          setWantedDest(p);
                          setToSearch(p.name);
                        }}
                        className="w-full px-3 py-2 text-left text-xs hover:bg-amber-50 border-b border-slate-100 last:border-0 cursor-pointer flex items-center justify-between gap-2"
                      >
                        <div className="truncate">
                          <div className="font-semibold text-slate-800 truncate">{p.name}</div>
                          <div className="text-[10px] text-slate-500">{p.catName} · T{p.terminal} Pier {p.pier || '-'}</div>
                        </div>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 shrink-0">Lvl {p.level}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Accessible route toggle */}
              <label className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
                <span className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
                  <Accessibility className="w-4 h-4 text-indigo-600" />
                  Step-free route (Elevators only)
                </span>
                <input
                  type="checkbox"
                  checked={accessible}
                  onChange={e => setAccessible(e.target.checked)}
                  className="accent-indigo-600"
                />
              </label>

              {/* Quick Suggestions if no destination yet */}
              {!wantedDest && !routeResult && (
                <div className="space-y-1.5 pt-1">
                  <div className="text-[11px] font-semibold text-slate-500">Popular quick routes:</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {[
                      { label: 'Gate Z62 (T1 Non-Schengen)', match: 'Gate Z62' },
                      { label: 'Gate J6 (New Terminal 3)', match: 'Gate J6' },
                      { label: 'Medical Center (T1)', match: 'Medical Center' },
                      { label: 'Baggage Belt 14', match: 'Belt 14' }
                    ].map(q => (
                      <button
                        key={q.label}
                        onClick={() => {
                          const found = enriched.find(p => p.name.toLowerCase().includes(q.match.toLowerCase()));
                          if (found) {
                            setWantedDest(found);
                            setToSearch(found.name);
                          }
                        }}
                        className="px-2.5 py-2 rounded-xl bg-slate-100 hover:bg-blue-50 text-left text-[11px] font-semibold text-slate-700 hover:text-blue-800 transition cursor-pointer"
                      >
                        → {q.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Route Summary & Step-by-Step Turns */}
              {routeLoading && (
                <div className="p-3 rounded-xl bg-blue-50 text-blue-700 text-xs font-medium animate-pulse">
                  Calculating live Frankfurt Airport indoor route...
                </div>
              )}

              {routeResult && !routeLoading && (
                <div className="space-y-2.5 border-t border-slate-200 pt-2.5">
                  <div
                    className={`p-3 rounded-2xl text-white ${
                      routeResult.isSos ? 'bg-gradient-to-r from-red-600 to-rose-600' : 'bg-gradient-to-r from-[#00001d] to-[#1e40af]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-[11px] uppercase tracking-wider text-sky-200 font-semibold">
                          {routeResult.isSos ? 'SOS Rescue Route Active' : routeResult.crossTerminal ? 'Multi-Terminal + SkyLine Route' : 'Indoor Route Ready'}
                        </div>
                        <div className="font-display text-lg font-extrabold flex items-center gap-2">
                          <span>{routeResult.durationText}</span>
                          <span className="text-sm font-normal text-sky-200">({routeResult.distanceText})</span>
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          setRouteResult(null);
                          setWantedDest(null);
                          setToSearch('');
                          onClearExternalRoute?.();
                        }}
                        className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 cursor-pointer"
                        title="Clear Route"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {routeResult.crossTerminal && (
                      <div className="mt-2 px-2.5 py-1.5 rounded-xl bg-white/15 text-[11px] flex items-center gap-1.5">
                        <Train className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                        <span>Includes free SkyLine People Mover shuttle (Terminal {routeResult.fromTerminal} ↔ Terminal {routeResult.toTerminal})</span>
                      </div>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    {routeResult.steps.map((step, i) => (
                      <button
                        key={i}
                        onClick={() => {
                          if (step.l && LEVEL_TO_FILTER[String(step.l)] !== undefined) {
                            setActiveLevel(String(step.l));
                          }
                          if (step.p?.[0]) {
                            mapRef.current?.flyTo({ center: [step.p[0][0], step.p[0][1]], zoom: 18, duration: 600 });
                          }
                        }}
                        className="w-full p-2.5 rounded-xl bg-slate-50 hover:bg-blue-50 border border-slate-200/80 text-left transition flex items-start gap-2.5 cursor-pointer"
                      >
                        <span className={`w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5 ${
                          step.k === 'transit' ? 'bg-purple-600 text-white' : step.k === 'vert' ? 'bg-amber-400 text-slate-950' : 'bg-blue-600 text-white'
                        }`}>
                          {i + 1}
                        </span>
                        <div className="flex-1 min-w-0">
                          <div
                            className="text-xs text-slate-800 leading-snug"
                            dangerouslySetInnerHTML={{ __html: step.h || step.sh }}
                          />
                          <div className="text-[10px] text-slate-500 mt-1 flex items-center gap-2">
                            <span>Level {step.l}{step.tl && step.tl !== step.l ? ` → ${step.tl}` : ''}</span>
                            <span>•</span>
                            <span>{step.dt || `${step.d} m`}</span>
                            {step.m > 0 && (
                              <>
                                <span>•</span>
                                <span>{step.mt || `${step.m} min`}</span>
                              </>
                            )}
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Floor Level Selector (matching map.frankfurt-airport.com) */}
        <div className="absolute top-3 right-3 z-20 flex flex-col gap-2 items-end">
          <div className="bg-white/95 backdrop-blur-md rounded-2xl shadow-lg border border-slate-200 p-1.5 flex flex-col items-center gap-1">
            <div className="text-[9px] font-extrabold uppercase tracking-wider text-slate-400 px-1 py-0.5 flex items-center gap-1">
              <Layers className="w-3 h-3" />
              LVL
            </div>
            {LEVELS.map(l => {
              const active = !showAllFloors && activeLevel === l.label;
              return (
                <button
                  key={l.label}
                  onClick={() => {
                    setShowAllFloors(false);
                    setActiveLevel(l.label);
                  }}
                  className={`w-9 h-8 rounded-xl text-xs font-bold transition cursor-pointer ${
                    active ? 'bg-[#00001d] text-white shadow' : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {l.label}
                </button>
              );
            })}
            <button
              onClick={() => setShowAllFloors(v => !v)}
              className={`mt-0.5 w-9 py-1 rounded-xl text-[9px] font-bold transition cursor-pointer ${
                showAllFloors ? 'bg-amber-400 text-slate-950 shadow' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              ALL
            </button>
          </div>
        </div>

        {/* Selected POI Floating Detail Sheet */}
        {selectedPoi && (
          <div className="absolute bottom-3 right-14 z-20 w-[320px] max-w-[calc(100%-24px)] bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="p-4 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span
                    className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold text-white mb-1"
                    style={{ background: selectedPoi.color || '#2563eb' }}
                  >
                    {selectedPoi.catName}
                  </span>
                  <h4 className="font-display font-bold text-base text-slate-900 leading-tight">{selectedPoi.name}</h4>
                </div>
                <button
                  onClick={() => setSelectedPoi(null)}
                  className="p-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-1.5 text-center">
                <div className="bg-slate-50 rounded-xl p-1.5 border border-slate-100">
                  <div className="text-[10px] text-slate-400 uppercase font-semibold">Terminal</div>
                  <div className="text-xs font-bold text-slate-800">T{selectedPoi.terminal || '1'}</div>
                </div>
                <div className="bg-slate-50 rounded-xl p-1.5 border border-slate-100">
                  <div className="text-[10px] text-slate-400 uppercase font-semibold">Pier/Hall</div>
                  <div className="text-xs font-bold text-slate-800">{selectedPoi.pier || 'Main'}</div>
                </div>
                <div className="bg-slate-50 rounded-xl p-1.5 border border-slate-100">
                  <div className="text-[10px] text-slate-400 uppercase font-semibold">Level</div>
                  <div className="text-xs font-bold text-slate-800">{selectedPoi.level}</div>
                </div>
              </div>

              {(selectedPoi.ss || selectedPoi.sb) && (
                <div className="flex flex-wrap gap-1.5 text-[10px] font-semibold">
                  {selectedPoi.ss && (
                    <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-800">
                      {selectedPoi.ss.replace('_', ' ')}
                    </span>
                  )}
                  {selectedPoi.sb && selectedPoi.sb !== 'NEUTRAL' && (
                    <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-800">
                      {selectedPoi.sb.replace(/_/g, ' ')}
                    </span>
                  )}
                </div>
              )}

              {poiDetail?.d && (
                <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed">{poiDetail.d}</p>
              )}

              {Array.isArray(poiDetail?.h) && poiDetail.h.length > 0 && (
                <div className="text-[11px] text-slate-600 bg-emerald-50 border border-emerald-100 rounded-xl px-2.5 py-1.5 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>{poiDetail.h[0][0]}: <strong>{poiDetail.h[0][1]}</strong></span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  onClick={() => {
                    const loc = {
                      label: `${selectedPoi.name} (T${selectedPoi.terminal} · Lvl ${selectedPoi.level})`,
                      lat: selectedPoi.lat,
                      lng: selectedPoi.lng,
                      level: selectedPoi.level
                    };
                    setMyLocation(loc);
                    setFromSearch(loc.label);
                  }}
                  className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition cursor-pointer"
                >
                  Set As My Start
                </button>
                <button
                  onClick={() => {
                    setWantedDest(selectedPoi);
                    setToSearch(selectedPoi.name);
                  }}
                  className="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition cursor-pointer"
                >
                  Navigate Here →
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
