import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Navbar from './components/Navbar.jsx';
import HomeSection from './components/HomeSection.jsx';
import AirportMap from './components/AirportMap.jsx';
import FlightBoard from './components/FlightBoard.jsx';
import LuggageTracker from './components/LuggageTracker.jsx';
import ParkingManager from './components/ParkingManager.jsx';
import TicketChecker from './components/TicketChecker.jsx';
import PassportControl from './components/PassportControl.jsx';
import TerminalsGuide from './components/TerminalsGuide.jsx';
import LostFoundPage from './components/LostFoundPage.jsx';
import PassengerCabinet from './components/PassengerCabinet.jsx';
import SosModal from './components/SosModal.jsx';
import AiChatWidget from './components/AiChatWidget.jsx';
import Footer from './components/Footer.jsx';

const TOKEN_KEY = 'fra_auth_token_v1';
const THEME_KEY = 'comfortfly_theme';

export default function App() {
  const [activeTab, setActiveTab] = useState('home');
  const [homeNavVisible, setHomeNavVisible] = useState(false);
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {}
  }, [theme]);

  const toggleTheme = () => setTheme(prev => (prev === 'dark' ? 'light' : 'dark'));

  // Shared FRA Data
  const [pois, setPois] = useState([]);
  const [areas, setAreas] = useState([]);
  const [flights, setFlights] = useState([]);
  const [flightMeta, setFlightMeta] = useState({});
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
        setFlightMeta({ source: f.source, updatedAt: f.updatedAt });
        setRealtime(rt || null);
      })
      .catch(err => console.error('Failed loading FRA data:', err));
  }, []);

  const refreshLiveFlights = async () => {
    try {
      const res = await fetch('/api/fra/flights?refresh=1');
      const f = await res.json();
      setFlights(f.flights || []);
      setFlightMeta({ source: f.source, updatedAt: f.updatedAt });
    } catch {}
  };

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

  const navbarVisible = activeTab !== 'home' || homeNavVisible;
  const handleHomeNavVisibility = useCallback(v => setHomeNavVisible(v), []);

  return (
    <div className="min-h-screen flex flex-col transition-colors duration-200" style={{ backgroundColor: 'var(--cf-bg)' }}>
      <Navbar
        activeTab={activeTab}
        onSelectTab={tab => {
          setActiveTab(tab);
          if (tab === 'home') setHomeNavVisible(false);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenSos={() => setSosOpen(true)}
        onReplayIntro={() => {
          setActiveTab('home');
          setHomeNavVisible(false);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        user={user}
        savedFlightsCount={savedFlights.length}
        theme={theme}
        onToggleTheme={toggleTheme}
        visible={navbarVisible}
      />

      <main className={`flex-1 ${activeTab === 'home' ? '' : 'pt-[108px] lg:pt-16'}`}>
        <div
          key={activeTab}
          className={activeTab === 'home' ? 'cf-home-enter' : 'cf-tab-enter'}
        >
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
            onNavVisibilityChange={handleHomeNavVisibility}
            theme={theme}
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
            defaultHomeLocation={user?.homeLocation || null}
            defaultAccessible={Boolean(user?.accessibleRouting)}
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
            flightMeta={flightMeta}
            pois={pois}
            savedFlightNumbers={savedFlightNumbers}
            onRefreshFlights={refreshLiveFlights}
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
            onOpenLostFound={() => setActiveTab('lost-found')}
          />
        )}

        {activeTab === 'lost-found' && (
          <LostFoundPage onLocateOnMap={poi => navigateToMapTarget(poi)} />
        )}

        {activeTab === 'parking' && (
          <ParkingManager
            onLocateGarage={poi => navigateToMapTarget(poi)}
          />
        )}

        {activeTab === 'tickets' && (
          <TicketChecker
            onLocateGate={poi => navigateToMapTarget(poi)}
            onTrackLuggage={code => {
              setLuggagePreset(code);
              setActiveTab('luggage');
            }}
          />
        )}

        {activeTab === 'passport' && (
          <PassportControl
            passportGroup={user?.passportGroup || 'EU_EEA'}
            preferredTerminal={user?.preferredTerminal || '1'}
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
            theme={theme}
            onToggleTheme={toggleTheme}
            onUserUpdated={updated => setUser(updated)}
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
        </div>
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

      <Footer
        onSelectTab={tab => {
          setActiveTab(tab);
          if (tab === 'home') setHomeNavVisible(false);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      {/* Lower-Right Corner Floating AI Chat Assistant */}
      <AiChatWidget
        token={token}
        theme={theme}
        visible={navbarVisible}
        onNavigatePoi={poi => navigateToMapTarget(poi)}
        onTrackLuggage={q => {
          setLuggagePreset(q);
          setActiveTab('luggage');
        }}
        onOpenTab={tab => setActiveTab(tab)}
        onOpenSos={() => setSosOpen(true)}
      />
    </div>
  );
}
