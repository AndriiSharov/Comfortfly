import React, { useCallback, useEffect, useMemo, useState } from 'react';
import CloudPlaneIntro from './components/CloudPlaneIntro.jsx';
import Navbar from './components/Navbar.jsx';
import HomeSection from './components/HomeSection.jsx';
import AirportMap from './components/AirportMap.jsx';
import FlightBoard from './components/FlightBoard.jsx';
import LuggageTracker from './components/LuggageTracker.jsx';
import PassportControl from './components/PassportControl.jsx';
import TerminalsGuide from './components/TerminalsGuide.jsx';
import PassengerCabinet from './components/PassengerCabinet.jsx';
import SosModal from './components/SosModal.jsx';

const TOKEN_KEY = 'fra_auth_token_v1';

export default function App() {
  const [introVisible, setIntroVisible] = useState(true);
  const [introKey, setIntroKey] = useState(0);
  const [activeTab, setActiveTab] = useState('home');

  // Shared FRA Data
  const [pois, setPois] = useState([]);
  const [areas, setAreas] = useState([]);
  const [flights, setFlights] = useState([]);
  const [realtime, setRealtime] = useState(null);

  // Auth & Cabinet State
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY) || '');
  const [user, setUser] = useState(null);
  const [savedFlights, setSavedFlights] = useState([]);

  // Cross-module map routing & SOS state
  const [mapTarget, setMapTarget] = useState(null);
  const [mapOrigin, setMapOrigin] = useState(null);
  const [externalRoute, setExternalRoute] = useState(null);
  const [sosOpen, setSosOpen] = useState(false);
  const [sosLocation, setSosLocation] = useState(null);
  const [sosPickNonce, setSosPickNonce] = useState(0);
  const [luggagePreset, setLuggagePreset] = useState(null);

  // Load initial FRA datasets
  useEffect(() => {
    Promise.all([
      fetch('/api/fra/pois').then(r => r.json()),
      fetch('/api/fra/areas').then(r => r.json()),
      fetch('/api/fra/flights').then(r => r.json()),
      fetch('/api/fra/realtime').then(r => r.json())
    ])
      .then(([p, a, f, rt]) => {
        setPois(p.pois || []);
        setAreas(a.areas || []);
        setFlights(f.flights || []);
        setRealtime(rt || null);
      })
      .catch(err => console.error('Failed loading FRA data:', err));
  }, []);

  // Load authenticated user + cabinet flights
  const loadCabinet = useCallback(async activeToken => {
    if (!activeToken) {
      setUser(null);
      setSavedFlights([]);
      return;
    }
    try {
      const meRes = await fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${activeToken}` }
      });
      if (!meRes.ok) {
        localStorage.removeItem(TOKEN_KEY);
        setToken('');
        setUser(null);
        setSavedFlights([]);
        return;
      }
      const meData = await meRes.json();
      setUser(meData.user);

      const fltRes = await fetch('/api/cabinet/flights', {
        headers: { Authorization: `Bearer ${activeToken}` }
      });
      if (fltRes.ok) {
        const fltData = await fltRes.json();
        setSavedFlights(fltData.flights || []);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadCabinet(token);
  }, [token, loadCabinet]);

  const handleAuthSuccess = (newToken, newUser) => {
    localStorage.setItem(TOKEN_KEY, newToken);
    setToken(newToken);
    setUser(newUser);
    loadCabinet(newToken);
  };

  const handleLogout = async () => {
    if (token) {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      }).catch(() => {});
    }
    localStorage.removeItem(TOKEN_KEY);
    setToken('');
    setUser(null);
    setSavedFlights([]);
  };

  const handleSaveFlightFromBoard = async flight => {
    if (!token || !user) {
      setActiveTab('cabinet');
      return;
    }
    await fetch('/api/cabinet/flights', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        flightNumber: flight.flightNumber,
        airline: flight.airline,
        direction: flight.direction,
        origin: flight.direction === 'dep' ? 'Frankfurt (FRA)' : `${flight.city} (${flight.iata})`,
        destination: flight.direction === 'dep' ? `${flight.city} (${flight.iata})` : 'Frankfurt (FRA)',
        terminal: flight.terminal,
        concourse: flight.concourse,
        gate: flight.gate,
        baggageBelt: flight.belt ? `Belt ${flight.belt}` : `Pier ${flight.concourse} Bag Drop`,
        aircraft: flight.aircraft,
        scheduledTime: flight.scheduledTime,
        status: flight.status,
        baggageStage: flight.direction === 'arr' ? 'ON_CAROUSEL' : 'SORTING_SYSTEM',
        baggageLocationText:
          flight.direction === 'arr'
            ? `Arriving on Belt ${flight.belt || '14'} · Terminal ${flight.terminal} Hall ${flight.concourse}`
            : `In Terminal ${flight.terminal} Automated Baggage Sorting Loop · Pier ${flight.concourse}`,
        isTestFlight: true
      })
    });
    loadCabinet(token);
  };

  const navigateToMapTarget = (poi, origin = null, route = null) => {
    if (!poi) return;
    setMapOrigin(origin);
    setMapTarget({ ...poi, _ts: Date.now() });
    setExternalRoute(route);
    setActiveTab('map');
  };

  const savedFlightNumbers = useMemo(
    () => new Set(savedFlights.map(f => f.flightNumber)),
    [savedFlights]
  );

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      {/* Launch Sky & Cloud Plane Reveal Animation */}
      <CloudPlaneIntro
        key={introKey}
        visible={introVisible}
        onComplete={() => setIntroVisible(false)}
      />

      <Navbar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenSos={() => setSosOpen(true)}
        onReplayIntro={() => {
          setIntroKey(k => k + 1);
          setIntroVisible(true);
        }}
        user={user}
        savedFlightsCount={savedFlights.length}
      />

      <main className="flex-1">
        {activeTab === 'home' && (
          <HomeSection
            flights={flights}
            pois={pois}
            onSelectTab={setActiveTab}
            onOpenSos={() => setSosOpen(true)}
            onLocateGate={poi => navigateToMapTarget(poi)}
            onTrackLuggage={code => {
              setLuggagePreset(code);
              setActiveTab('luggage');
            }}
          />
        )}

        {activeTab === 'map' && (
          <AirportMap
            pois={pois}
            areas={areas}
            realtime={realtime}
            externalTarget={mapTarget}
            externalOrigin={mapOrigin}
            externalRoute={externalRoute}
            sosPickNonce={sosPickNonce}
            onClearExternalRoute={() => setExternalRoute(null)}
            onOpenSosWithLocation={loc => {
              setSosLocation(loc);
              setSosOpen(true);
            }}
            onPickLocationForSos={loc => {
              setSosLocation(loc);
              setSosOpen(true);
            }}
          />
        )}

        {activeTab === 'flights' && (
          <FlightBoard
            flights={flights}
            pois={pois}
            savedFlightNumbers={savedFlightNumbers}
            onLocateGate={poi => navigateToMapTarget(poi)}
            onTrackLuggage={code => {
              setLuggagePreset(code);
              setActiveTab('luggage');
            }}
            onSaveFlight={handleSaveFlightFromBoard}
          />
        )}

        {activeTab === 'luggage' && (
          <LuggageTracker
            key={luggagePreset || 'default'}
            initialQuery={luggagePreset || ''}
            savedFlights={savedFlights}
            pois={pois}
            onLocateOnMap={poi => navigateToMapTarget(poi)}
          />
        )}

        {activeTab === 'passport' && (
          <PassportControl
            passportGroup={user?.passportGroup || 'EU_EEA'}
            onNavigateToCheckpoint={cp =>
              navigateToMapTarget({
                id: cp.id,
                name: cp.name,
                lat: cp.lat,
                lng: cp.lng,
                level: cp.level,
                terminal: cp.terminal,
                pier: cp.pier,
                catName: 'Passport Control'
              })
            }
          />
        )}

        {activeTab === 'terminals' && (
          <TerminalsGuide onFlyToTerminal={poi => navigateToMapTarget(poi)} />
        )}

        {activeTab === 'cabinet' && (
          <PassengerCabinet
            user={user}
            token={token}
            savedFlights={savedFlights}
            pois={pois}
            onAuthSuccess={handleAuthSuccess}
            onLogout={handleLogout}
            onFlightsChanged={() => loadCabinet(token)}
            onNavigateToGate={poi => navigateToMapTarget(poi)}
            onOpenLuggage={code => {
              setLuggagePreset(code);
              setActiveTab('luggage');
            }}
            onOpenPassport={() => setActiveTab('passport')}
          />
        )}
      </main>

      <SosModal
        open={sosOpen}
        initialLocation={sosLocation}
        onClose={() => setSosOpen(false)}
        onStartMapPick={() => {
          setSosOpen(false);
          setActiveTab('map');
          setSosPickNonce(n => n + 1);
        }}
        onShowRescueRoute={({ origin, target, route }) => {
          navigateToMapTarget(
            target,
            {
              label: origin.label,
              lat: origin.lat,
              lng: origin.lng,
              level: origin.level
            },
            route
          );
        }}
      />

      <footer className="bg-[#00001d] text-slate-400 border-t border-white/10 py-8 px-4 sm:px-6 text-xs">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="px-2.5 py-1 rounded-lg bg-amber-400 text-[#00001d] font-display font-extrabold">FRA</span>
            <div>
              <div className="text-white font-semibold">Frankfurt Airport Interactive Portal (EDDF)</div>
              <div>60547 Frankfurt am Main, Germany · Terminal 1 &amp; Terminal 3</div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <button onClick={() => setActiveTab('map')} className="hover:text-white cursor-pointer">Airport Map</button>
            <button onClick={() => setActiveTab('luggage')} className="hover:text-white cursor-pointer">Luggage Status</button>
            <button onClick={() => setActiveTab('passport')} className="hover:text-white cursor-pointer">Passport Control</button>
            <button onClick={() => setActiveTab('cabinet')} className="hover:text-white cursor-pointer">FRA-ID Cabinet</button>
            <button onClick={() => setSosOpen(true)} className="text-red-400 hover:text-red-300 font-bold cursor-pointer">SOS Help</button>
          </div>
        </div>
      </footer>
    </div>
  );
}
