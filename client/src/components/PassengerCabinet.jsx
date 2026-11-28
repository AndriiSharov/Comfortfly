import React, { useEffect, useState } from 'react';
import {
  UserCheck, KeyRound, Eye, EyeOff, LogOut, Plus, Plane, Trash2,
  Navigation, Luggage, ShieldCheck, Sliders, CheckCircle2, Sparkles, Lock
} from 'lucide-react';

const SAVED_CREDS_KEY = 'fra_saved_credentials_v1';

function loadSavedCreds() {
  try {
    return JSON.parse(localStorage.getItem(SAVED_CREDS_KEY) || '[]');
  } catch {
    return [];
  }
}

function saveCredToDevice(email, password, name) {
  const list = loadSavedCreds().filter(c => c.email !== email);
  list.unshift({ email, password, name, savedAt: new Date().toISOString() });
  localStorage.setItem(SAVED_CREDS_KEY, JSON.stringify(list.slice(0, 5)));
}

function removeCredFromDevice(email) {
  const list = loadSavedCreds().filter(c => c.email !== email);
  localStorage.setItem(SAVED_CREDS_KEY, JSON.stringify(list));
}

const TEST_STATUSES = [
  'Scheduled',
  'Check-In Open',
  'Security & Border Control',
  'Boarding',
  'Gate Changed',
  'Delayed (+35m)',
  'OffBlock',
  'BagClaimStarted'
];

const BAG_STAGES = [
  { id: 'CHECK_IN_DROPPED', label: '1. Dropped at Check-In', textFn: f => `Accepted at Terminal ${f.terminal} Check-In / Bag Drop` },
  { id: 'SORTING_SYSTEM', label: '2. In Sorting Tunnel (BHS)', textFn: f => `Terminal ${f.terminal} Automated Baggage Sorting Loop · Pier ${f.concourse}` },
  { id: 'LOADED_AIRCRAFT', label: '3. Loaded on Aircraft', textFn: f => `Loaded in Cargo Hold · Stand / Gate ${f.gate}` },
  { id: 'UNLOADING', label: '4. Unloading at FRA', textFn: f => `Offloading from ${f.aircraft} toward Terminal ${f.terminal} Baggage Hall` },
  { id: 'ON_CAROUSEL', label: '5. On Claim Belt Now', textFn: f => `Arriving on ${f.baggageBelt || 'Belt 14'} · Terminal ${f.terminal} Hall ${f.concourse}, Level 1` }
];

const QUICK_GATE_TESTS = [
  { label: 'T1 Gate A15 (Schengen)', terminal: '1', concourse: 'A', gate: 'A15', schengen: true },
  { label: 'T1 Gate Z62 (Non-Schengen)', terminal: '1', concourse: 'Z', gate: 'Z62', schengen: false },
  { label: 'T1 Gate B42 (Mixed)', terminal: '1', concourse: 'B', gate: 'B42', schengen: false },
  { label: 'T3 Gate J6 (New T3)', terminal: '3', concourse: 'J', gate: 'J6', schengen: false },
  { label: 'T3 Gate H1 (New T3 Schengen)', terminal: '3', concourse: 'H', gate: 'H1', schengen: true }
];

export default function PassengerCabinet({
  user,
  token,
  savedFlights = [],
  pois = [],
  onAuthSuccess,
  onLogout,
  onFlightsChanged,
  onNavigateToGate,
  onOpenLuggage,
  onOpenPassport
}) {
  const [mode, setMode] = useState('login'); // login | register
  const [email, setEmail] = useState('test.flyer@frankfurt-airport.com');
  const [password, setPassword] = useState('FRA2026!Test');
  const [name, setName] = useState('');
  const [passportGroup, setPassportGroup] = useState('EU_EEA');
  const [showPass, setShowPass] = useState(false);
  const [rememberCreds, setRememberCreds] = useState(true);
  const [savedCreds, setSavedCreds] = useState(() => loadSavedCreds());
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  // New Test Flight Form
  const [showNewForm, setShowNewForm] = useState(false);
  const [newFlight, setNewFlight] = useState({
    flightNumber: 'LH 402',
    airline: 'Lufthansa',
    direction: 'dep',
    origin: 'Frankfurt (FRA)',
    destination: 'Newark (EWR)',
    terminal: '1',
    concourse: 'Z',
    gate: 'Z62',
    baggageBelt: 'Belt 14',
    seat: '10A',
    aircraft: 'Boeing 747-8 (D-ABYT)',
    status: 'Check-In Open',
    baggageStage: 'SORTING_SYSTEM',
    isTestFlight: true
  });
  const [savingId, setSavingId] = useState(null);

  useEffect(() => {
    setSavedCreds(loadSavedCreds());
  }, [user]);

  const handleAuthSubmit = async e => {
    e.preventDefault();
    setAuthError('');
    setAuthBusy(true);
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const body = mode === 'login' ? { email, password } : { email, password, name, passportGroup };
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Authentication failed');
        return;
      }
      if (rememberCreds) {
        saveCredToDevice(email.trim().toLowerCase(), password, data.user.name);
        setSavedCreds(loadSavedCreds());
      }
      onAuthSuccess?.(data.token, data.user);
    } catch {
      setAuthError('Network error while connecting to FRA-ID server.');
    } finally {
      setAuthBusy(false);
    }
  };

  const quickLoginSaved = async cred => {
    setEmail(cred.email);
    setPassword(cred.password);
    setAuthBusy(true);
    setAuthError('');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cred.email, password: cred.password })
      });
      const data = await res.json();
      if (res.ok) {
        onAuthSuccess?.(data.token, data.user);
      } else {
        setAuthError(data.error || 'Saved password did not match');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const updateFlight = async (flight, patch) => {
    setSavingId(flight.id);
    try {
      const merged = { ...flight, ...patch };
      const res = await fetch('/api/cabinet/flights', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(merged)
      });
      if (res.ok) onFlightsChanged?.();
    } finally {
      setSavingId(null);
    }
  };

  const createTestFlight = async e => {
    e.preventDefault();
    const res = await fetch('/api/cabinet/flights', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        ...newFlight,
        schengen: !['Z', 'C', 'J'].includes(newFlight.concourse),
        baggageLocationText: `Testing ${newFlight.flightNumber} in Terminal ${newFlight.terminal} (Gate ${newFlight.gate})`
      })
    });
    if (res.ok) {
      setShowNewForm(false);
      onFlightsChanged?.();
    }
  };

  const deleteFlight = async id => {
    await fetch(`/api/cabinet/flights/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    });
    onFlightsChanged?.();
  };

  const findGatePoi = f => {
    const g = `gate ${f.gate}`.toLowerCase();
    return (
      pois.find(p => p.name.toLowerCase() === g) ||
      pois.find(p => String(p.terminal) === String(f.terminal) && p.pier === f.concourse && p.catId === 12) ||
      pois.find(p => String(p.terminal) === String(f.terminal))
    );
  };

  // --- Unauthenticated View: Login / Register with Saved Credentials ---
  if (!user) {
    return (
      <section className="max-w-4xl mx-auto px-4 sm:px-6 py-10">
        <div className="bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden grid grid-cols-1 md:grid-cols-5">
          {/* Left brand panel */}
          <div className="md:col-span-2 bg-gradient-to-br from-[#00001d] via-[#0c275e] to-[#1e40af] text-white p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-amber-300 text-xs font-bold uppercase tracking-wider">
                <Lock className="w-3.5 h-3.5" />
                FRA-ID Passenger Cabinet
              </div>
              <h1 className="font-display text-2xl font-extrabold leading-tight">
                Sign In, Save Password &amp; Test Your Flights
              </h1>
              <p className="text-xs sm:text-sm text-sky-100 leading-relaxed">
                Save your login &amp; password securely, store upcoming Frankfurt Airport flights, and use our interactive <strong>Flight Test Lab</strong> to simulate gate changes, delays, boarding, border checkpoints, and live luggage status.
              </p>
            </div>

            <div className="bg-white/10 border border-white/20 rounded-2xl p-3.5 text-xs space-y-1.5">
              <div className="font-bold text-amber-300">Pre-configured Test Account:</div>
              <div className="font-mono-code text-[11px]">Email: test.flyer@frankfurt-airport.com</div>
              <div className="font-mono-code text-[11px]">Pass: FRA2026!Test</div>
            </div>
          </div>

          {/* Right Form */}
          <div className="md:col-span-3 p-6 sm:p-8 space-y-5">
            <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-2xl">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setAuthError('');
                }}
                className={`flex-1 py-2 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${
                  mode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                Sign In (Saved Account)
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setEmail('');
                  setPassword('');
                  setAuthError('');
                }}
                className={`flex-1 py-2 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${
                  mode === 'register' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                Create New FRA-ID
              </button>
            </div>

            {/* Saved Logins Quick Chips */}
            {mode === 'login' && savedCreds.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Saved Logins on This Device
                </div>
                <div className="flex flex-wrap gap-2">
                  {savedCreds.map(c => (
                    <div key={c.email} className="inline-flex items-center rounded-xl bg-blue-50 border border-blue-200 overflow-hidden">
                      <button
                        type="button"
                        onClick={() => quickLoginSaved(c)}
                        className="px-3 py-1.5 text-xs font-bold text-blue-900 hover:bg-blue-100 cursor-pointer flex items-center gap-1.5"
                      >
                        <KeyRound className="w-3.5 h-3.5 text-blue-600" />
                        <span>{c.name || c.email}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          removeCredFromDevice(c.email);
                          setSavedCreds(loadSavedCreds());
                        }}
                        className="px-2 py-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer text-xs"
                        title="Forget saved password"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <form onSubmit={handleAuthSubmit} autoComplete="on" className="space-y-3.5">
              {mode === 'register' && (
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Full Name</label>
                  <input
                    type="text"
                    name="name"
                    autoComplete="name"
                    required
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder="e.g. Max Mustermann"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-600 text-sm outline-none"
                  />
                </div>
              )}

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Email or Username</label>
                <input
                  type="email"
                  name="username"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="passenger@example.com"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-600 text-sm outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Password</label>
                <div className="relative">
                  <input
                    type={showPass ? 'text' : 'password'}
                    name="password"
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    required
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-600 text-sm outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(v => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {mode === 'register' && (
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Passport / Border Control Type</label>
                  <select
                    value={passportGroup}
                    onChange={e => setPassportGroup(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm outline-none"
                  >
                    <option value="EU_EEA">EU / EEA / Swiss (EasyPASS)</option>
                    <option value="RTP">EasyPASS-RTP (US, UAE, HK, KR, TW)</option>
                    <option value="NON_EU">Non-EU (EES Biometric)</option>
                  </select>
                </div>
              )}

              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={rememberCreds}
                  onChange={e => setRememberCreds(e.target.checked)}
                  className="accent-blue-600 rounded"
                />
                <span>Save login &amp; password on this device for instant cabinet access</span>
              </label>

              {authError && (
                <div className="px-3.5 py-2 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
                  {authError}
                </div>
              )}

              <button
                type="submit"
                disabled={authBusy}
                className="w-full py-3 rounded-xl bg-[#2f6fc4] hover:bg-blue-700 text-white font-bold text-sm shadow-md transition cursor-pointer"
              >
                {authBusy ? 'Authenticating...' : mode === 'login' ? 'Sign In to FRA-ID Cabinet' : 'Create Account & Save Login'}
              </button>
            </form>
          </div>
        </div>
      </section>
    );
  }

  // --- Authenticated Passenger Cabinet & Flight Test Simulator ---
  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Top User Bar */}
      <div className="bg-gradient-to-r from-[#00001d] to-[#1e3a8a] rounded-3xl p-6 text-white shadow-xl flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-amber-400 text-[#00001d] font-display font-extrabold text-xl flex items-center justify-center shadow">
            {user.name.slice(0, 2).toUpperCase()}
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
              <CheckCircle2 className="w-3.5 h-3.5" />
              FRA-ID Active · Credentials Saved
            </div>
            <h1 className="font-display text-2xl font-extrabold">{user.name}&apos;s Flight Test Cabinet</h1>
            <p className="text-xs text-sky-200">
              {user.email} · Passport Mode: <strong className="text-white">{user.passportGroup}</strong>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => setShowNewForm(v => !v)}
            className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 shadow cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            New Test Flight
          </button>
          <button
            onClick={onLogout}
            className="px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Create New Test Flight Form */}
      {showNewForm && (
        <form onSubmit={createTestFlight} className="bg-white rounded-3xl border border-blue-200 shadow-lg p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-lg text-slate-900">Create Custom Test Flight in Cabinet</h2>
            <button type="button" onClick={() => setShowNewForm(false)} className="text-xs text-slate-500 hover:text-slate-900 cursor-pointer">Cancel</button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="text-[11px] font-bold text-slate-500 uppercase">Flight Number</label>
              <input
                value={newFlight.flightNumber}
                onChange={e => setNewFlight({ ...newFlight, flightNumber: e.target.value })}
                className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm"
                required
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-500 uppercase">Airline</label>
              <input
                value={newFlight.airline}
                onChange={e => setNewFlight({ ...newFlight, airline: e.target.value })}
                className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm"
                required
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-500 uppercase">Destination / Origin</label>
              <input
                value={newFlight.destination}
                onChange={e => setNewFlight({ ...newFlight, destination: e.target.value })}
                className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm"
                required
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-500 uppercase">Preset Gate / Terminal</label>
              <select
                value={`${newFlight.terminal}-${newFlight.gate}`}
                onChange={e => {
                  const found = QUICK_GATE_TESTS.find(g => `${g.terminal}-${g.gate}` === e.target.value);
                  if (found) {
                    setNewFlight({
                      ...newFlight,
                      terminal: found.terminal,
                      concourse: found.concourse,
                      gate: found.gate
                    });
                  }
                }}
                className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm"
              >
                {QUICK_GATE_TESTS.map(g => (
                  <option key={g.gate} value={`${g.terminal}-${g.gate}`}>{g.label}</option>
                ))}
              </select>
            </div>
          </div>
          <button
            type="submit"
            className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-sm cursor-pointer"
          >
            Add Test Flight to Cabinet
          </button>
        </form>
      )}

      {/* Saved Flights & Interactive Test Controls */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display font-bold text-xl text-slate-900 flex items-center gap-2">
            <Sliders className="w-5 h-5 text-blue-600" />
            Saved Flights &amp; Interactive Test Simulator ({savedFlights.length})
          </h2>
          <span className="text-xs text-slate-500 hidden sm:inline">
            Changes sync live to Luggage Tracker, Passport Control &amp; Airport Map
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {savedFlights.map(f => (
            <div key={f.id} className="bg-white rounded-3xl border border-slate-200 shadow-md overflow-hidden flex flex-col">
              {/* Boarding Pass Style Header */}
              <div className="bg-slate-900 text-white p-5 flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-amber-400 text-slate-950 font-extrabold text-xs">
                      {f.flightNumber}
                    </span>
                    <span className="text-xs text-slate-300">{f.airline}</span>
                    {f.isTestFlight && (
                      <span className="px-2 py-0.5 rounded-full bg-indigo-500/30 border border-indigo-400/40 text-indigo-200 text-[10px] font-bold">
                        TEST SANDBOX
                      </span>
                    )}
                  </div>
                  <div className="font-display text-lg font-extrabold mt-1.5">
                    {f.origin} → {f.destination}
                  </div>
                  <div className="text-xs text-slate-300 mt-0.5 font-mono-code">
                    Ticket: {f.ticketCode} · Bag: {f.bagTag} · Seat {f.seat}
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400">Terminal / Gate</div>
                  <div className="font-display text-2xl font-extrabold text-amber-300">
                    T{f.terminal} · {f.gate}
                  </div>
                  <div className="text-[11px] font-semibold text-emerald-300">
                    {f.schengen ? 'Schengen Zone' : 'Non-Schengen (Passport Check)'}
                  </div>
                </div>
              </div>

              {/* Test Controls Body */}
              <div className="p-5 space-y-4 flex-1">
                {/* 1. Test Flight Status */}
                <div className="space-y-1.5">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                    Simulate Flight Status {savingId === f.id && <span className="text-blue-600">(Saving...)</span>}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {TEST_STATUSES.map(st => (
                      <button
                        key={st}
                        onClick={() => updateFlight(f, { status: st })}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                          f.status === st
                            ? 'bg-blue-600 text-white shadow-sm'
                            : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 2. Test Gate / Terminal Switcher */}
                <div className="space-y-1.5">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                    Simulate Gate / Terminal Change
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_GATE_TESTS.map(g => (
                      <button
                        key={g.gate}
                        onClick={() =>
                          updateFlight(f, {
                            terminal: g.terminal,
                            concourse: g.concourse,
                            gate: g.gate,
                            schengen: g.schengen,
                            status: 'Gate Changed'
                          })
                        }
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                          f.gate === g.gate && String(f.terminal) === g.terminal
                            ? 'bg-amber-400 border-amber-500 text-slate-950'
                            : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        {g.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 3. Test Luggage Stage */}
                <div className="space-y-1.5">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                    Simulate Luggage Location Right Now
                  </div>
                  <select
                    value={f.baggageStage}
                    onChange={e => {
                      const stage = BAG_STAGES.find(b => b.id === e.target.value);
                      updateFlight(f, {
                        baggageStage: e.target.value,
                        baggageLocationText: stage ? stage.textFn(f) : f.baggageLocationText
                      });
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-950 outline-none"
                  >
                    {BAG_STAGES.map(b => (
                      <option key={b.id} value={b.id}>{b.label}</option>
                    ))}
                  </select>
                  <div className="text-[11px] text-slate-600 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-100">
                    Live Bag Note: <strong>{f.baggageLocationText}</strong>
                  </div>
                </div>

                {/* Quick Cross-Module Test Actions */}
                <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => {
                        const poi = findGatePoi(f);
                        if (poi) onNavigateToGate?.(poi);
                      }}
                      className="px-3 py-2 rounded-xl bg-[#00001d] hover:bg-[#2f6fc4] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      Route to Gate {f.gate}
                    </button>
                    <button
                      onClick={() => onOpenLuggage?.(f.ticketCode)}
                      className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Luggage className="w-3.5 h-3.5" />
                      Test Bag Page
                    </button>
                    <button
                      onClick={onOpenPassport}
                      className="px-3 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Border Check
                    </button>
                  </div>

                  <button
                    onClick={() => deleteFlight(f.id)}
                    className="p-2 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
                    title="Remove from Cabinet"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
