import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  KeyRound, Eye, EyeOff, LogOut, Plus, Trash2, Navigation, Luggage,
  ShieldCheck, CheckCircle2, Mail, RefreshCw, ArrowLeft, Camera, ChevronDown
} from 'lucide-react';
import UserAvatar from './UserAvatar.jsx';

const SAVED_CREDS_KEY = 'fra_saved_credentials_v1';

const FRA_START_LOCATIONS = [
  { label: 'Regional Railway Station (T1)', lat: 50.051166, lng: 8.571503, level: 'U1' },
  { label: 'Long-Distance ICE Station (The Squaire)', lat: 50.05318, lng: 8.56994, level: '3' },
  { label: 'Terminal 1 Check-In Hall B', lat: 50.0504, lng: 8.5712, level: '2' },
  { label: 'Terminal 3 Check-In Hall', lat: 50.029146, lng: 8.581485, level: '3' },
  { label: 'Terminal 1 Bus & Arrivals Zone', lat: 50.05105, lng: 8.57128, level: '1' }
];

function cropImageToAvatarDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Selected file is not a supported image.'));
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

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

// Canonical (untranslated) status codes stored on the flight record — display labels come from i18n via STATUS_CODES below.
const STATUS_CODES = [
  'SCHEDULED',
  'CHECK_IN_OPEN',
  'SECURITY_BORDER',
  'BOARDING',
  'GATE_CHANGED',
  'DELAYED',
  'OFF_BLOCK',
  'BAG_CLAIM_STARTED'
];

const BAG_STAGE_IDS = ['CHECK_IN_DROPPED', 'SORTING_SYSTEM', 'LOADED_AIRCRAFT', 'UNLOADING', 'ON_CAROUSEL'];

const bagStageText = (id, f) => {
  switch (id) {
    case 'CHECK_IN_DROPPED':
      return `Accepted at Terminal ${f.terminal} Check-In / Bag Drop`;
    case 'SORTING_SYSTEM':
      return `Terminal ${f.terminal} Automated Baggage Sorting Loop · Pier ${f.concourse}`;
    case 'LOADED_AIRCRAFT':
      return `Loaded in Cargo Hold · Stand / Gate ${f.gate}`;
    case 'UNLOADING':
      return `Offloading from ${f.aircraft} toward Terminal ${f.terminal} Baggage Hall`;
    case 'ON_CAROUSEL':
      return `Arriving on ${f.baggageBelt || 'Belt 14'} · Terminal ${f.terminal} Hall ${f.concourse}, Level 1`;
    default:
      return f.baggageLocationText;
  }
};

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
  theme = 'light',
  onToggleTheme,
  onUserUpdated,
  onAuthSuccess,
  onLogout,
  onFlightsChanged,
  onNavigateToGate,
  onOpenLuggage,
  onOpenPassport,
  mobile = false
}) {
  const { t } = useTranslation();
  const [cabinetTab, setCabinetTab] = useState('flights'); // flights | profile
  const fileInputRef = useRef(null);
  const [profileForm, setProfileForm] = useState({
    name: '',
    avatarUrl: null,
    passportGroup: 'EU_EEA',
    preferredTerminal: '1',
    homeLocationLabel: FRA_START_LOCATIONS[0].label,
    phone: '',
    loyaltyNumber: '',
    seatPreference: 'Window',
    accessibleRouting: false,
    notifyGateChanges: true,
    notifyBaggageBelts: true
  });
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileStatus, setProfileStatus] = useState('');
  const [profileError, setProfileError] = useState('');

  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [pwSaving, setPwSaving] = useState(false);
  const [pwStatus, setPwStatus] = useState('');
  const [pwError, setPwError] = useState('');

  const [mode, setMode] = useState('login'); // login | register
  const [registerStep, setRegisterStep] = useState('form'); // form | verify
  const [emailVerificationRequired, setEmailVerificationRequired] = useState(true);
  const [verificationCode, setVerificationCode] = useState('');
  const [verificationNotice, setVerificationNotice] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [email, setEmail] = useState('test.flyer@frankfurt-airport.com');
  const [password, setPassword] = useState('FRA2026!Test');
  const [name, setName] = useState('');
  const [passportGroup, setPassportGroup] = useState('EU_EEA');
  const [showPass, setShowPass] = useState(false);
  const [rememberCreds, setRememberCreds] = useState(true);
  const [savedCreds, setSavedCreds] = useState(() => loadSavedCreds());
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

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
    status: 'CHECK_IN_OPEN',
    baggageStage: 'SORTING_SYSTEM',
    isTestFlight: true
  });
  const [savingId, setSavingId] = useState(null);

  const statusLabel = code => t(`cabinet.status.${code}`, { defaultValue: code });
  const bagStageLabel = id => t(`cabinet.bagStage.${id}`, { defaultValue: id });

  useEffect(() => {
    setSavedCreds(loadSavedCreds());
    if (user) {
      setProfileForm({
        name: user.name || '',
        avatarUrl: user.avatarUrl || null,
        passportGroup: user.passportGroup || 'EU_EEA',
        preferredTerminal: user.preferredTerminal || '1',
        homeLocationLabel: user.homeLocation?.label || FRA_START_LOCATIONS[0].label,
        phone: user.phone || '',
        loyaltyNumber: user.loyaltyNumber || '',
        seatPreference: user.seatPreference || 'Window',
        accessibleRouting: Boolean(user.accessibleRouting),
        notifyGateChanges: user.notifyGateChanges !== undefined ? Boolean(user.notifyGateChanges) : true,
        notifyBaggageBelts: user.notifyBaggageBelts !== undefined ? Boolean(user.notifyBaggageBelts) : true
      });
    }
  }, [user]);

  const handleAvatarFileChange = async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProfileError('');
    try {
      const cropped = await cropImageToAvatarDataUrl(file);
      setProfileForm(prev => ({ ...prev, avatarUrl: cropped }));
    } catch (err) {
      setProfileError(err.message || t('cabinet.couldNotProcessImage'));
    } finally {
      e.target.value = '';
    }
  };

  const handleSaveProfile = async e => {
    e.preventDefault();
    setProfileSaving(true);
    setProfileError('');
    setProfileStatus('');
    try {
      const startLoc =
        FRA_START_LOCATIONS.find(l => l.label === profileForm.homeLocationLabel) ||
        FRA_START_LOCATIONS[0];
      const res = await fetch('/api/cabinet/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          name: profileForm.name,
          avatarUrl: profileForm.avatarUrl,
          passportGroup: profileForm.passportGroup,
          preferredTerminal: profileForm.preferredTerminal,
          homeLocation: startLoc,
          phone: profileForm.phone,
          loyaltyNumber: profileForm.loyaltyNumber,
          seatPreference: profileForm.seatPreference,
          accessibleRouting: profileForm.accessibleRouting,
          notifyGateChanges: profileForm.notifyGateChanges,
          notifyBaggageBelts: profileForm.notifyBaggageBelts
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setProfileError(data.error || t('cabinet.couldNotSaveProfile'));
        return;
      }
      onUserUpdated?.(data.user);
      const existingCred = loadSavedCreds().find(c => c.email === data.user.email);
      if (existingCred) {
        saveCredToDevice(existingCred.email, existingCred.password, data.user.name);
        setSavedCreds(loadSavedCreds());
      }
      setProfileStatus(t('cabinet.changesSaved'));
    } catch {
      setProfileError(t('cabinet.networkErrorSavingProfile'));
    } finally {
      setProfileSaving(false);
    }
  };

  const handleChangePassword = async e => {
    e.preventDefault();
    setPwError('');
    setPwStatus('');
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      setPwError(t('cabinet.passwordsDoNotMatch'));
      return;
    }
    setPwSaving(true);
    try {
      const res = await fetch('/api/cabinet/password', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          currentPassword: pwForm.currentPassword,
          newPassword: pwForm.newPassword
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setPwError(data.error || t('cabinet.couldNotUpdatePassword'));
        return;
      }
      const existingCred = loadSavedCreds().find(c => c.email === user.email);
      if (existingCred) {
        saveCredToDevice(user.email, pwForm.newPassword, user.name);
        setSavedCreds(loadSavedCreds());
      }
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setPwStatus(t('cabinet.passwordUpdated'));
    } catch {
      setPwError(t('cabinet.networkErrorUpdatingPassword'));
    } finally {
      setPwSaving(false);
    }
  };

  useEffect(() => {
    fetch('/api/auth/email-status')
      .then(r => r.json())
      .then(d => {
        if (typeof d.emailVerificationRequired === 'boolean') {
          setEmailVerificationRequired(d.emailVerificationRequired);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const tm = setTimeout(() => setResendCooldown(c => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(tm);
  }, [resendCooldown]);

  const handleRequestCode = async () => {
    setAuthError('');
    setVerificationNotice('');
    setAuthBusy(true);
    try {
      const res = await fetch('/api/auth/register/request-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, name, passportGroup })
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || t('cabinet.couldNotSendCode'));
        return;
      }
      if (!data.verificationRequired && data.token && data.user) {
        if (rememberCreds) {
          saveCredToDevice(email.trim().toLowerCase(), password, data.user.name);
          setSavedCreds(loadSavedCreds());
        }
        onAuthSuccess?.(data.token, data.user);
        return;
      }
      setRegisterStep('verify');
      setResendCooldown(30);
      setVerificationNotice(t('cabinet.codeSentTo', { email: data.email }));
    } catch {
      setAuthError(t('cabinet.networkErrorFraId'));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleVerifyCode = async e => {
    e.preventDefault();
    setAuthError('');
    setAuthBusy(true);
    try {
      const res = await fetch('/api/auth/register/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, code: verificationCode })
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || t('cabinet.invalidCode'));
        return;
      }
      if (rememberCreds) {
        saveCredToDevice(email.trim().toLowerCase(), password, data.user.name);
        setSavedCreds(loadSavedCreds());
      }
      setRegisterStep('form');
      setVerificationCode('');
      onAuthSuccess?.(data.token, data.user);
    } catch {
      setAuthError(t('cabinet.networkErrorVerifyingCode'));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleAuthSubmit = async e => {
    e.preventDefault();
    if (mode === 'register') {
      await handleRequestCode();
      return;
    }
    setAuthError('');
    setAuthBusy(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || t('cabinet.authFailed'));
        return;
      }
      if (rememberCreds) {
        saveCredToDevice(email.trim().toLowerCase(), password, data.user.name);
        setSavedCreds(loadSavedCreds());
      }
      onAuthSuccess?.(data.token, data.user);
    } catch {
      setAuthError(t('cabinet.networkErrorFraId'));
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
        setAuthError(data.error || t('cabinet.savedPasswordMismatch'));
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

  const inputClass =
    'w-full px-3 py-2 rounded-lg bg-white border border-slate-300 focus:border-[#1d4078] text-sm text-slate-900 outline-none transition';
  const selectClass = `${inputClass} appearance-none pr-9`;

  // --- Unauthenticated View: Clean Account Sign In / Registration ---
  if (!user) {
    return (
      <section className={mobile ? 'max-w-xl mx-auto px-3 py-4 pb-24' : 'max-w-4xl mx-auto px-4 sm:px-6 py-10'}>
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden grid grid-cols-1 md:grid-cols-12">
          {/* Left info column */}
          <div className="md:col-span-5 bg-[#081f5c] text-white p-7 flex flex-col justify-between gap-8">
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-sky-200/80">
                Comfortfly · FRA-ID
              </p>
              <h1 className="font-display text-2xl font-bold leading-snug">
                {t('cabinet.heading')}
              </h1>
              <p className="text-sm text-slate-300 leading-relaxed">
                {t('cabinet.tagline')}
              </p>
            </div>

            <div className="pt-4 border-t border-white/15 text-xs text-slate-300 space-y-1">
              <div className="font-semibold text-white">{t('cabinet.demoAccount')}</div>
              <div className="font-mono-code">test.flyer@frankfurt-airport.com</div>
              <div className="font-mono-code text-slate-400">{t('cabinet.password')}: FRA2026!Test</div>
            </div>
          </div>

          {/* Right auth form */}
          <div className="md:col-span-7 p-7 space-y-6">
            <div className="cf-tabbar">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setRegisterStep('form');
                  setAuthError('');
                  setVerificationNotice('');
                }}
                data-active={mode === 'login'}
                className="cf-tab px-3"
              >
                {t('cabinet.signIn')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setRegisterStep('form');
                  setEmail('');
                  setPassword('');
                  setVerificationCode('');
                  setAuthError('');
                  setVerificationNotice('');
                }}
                data-active={mode === 'register'}
                className="cf-tab px-3"
              >
                {t('cabinet.createAccount')}
              </button>
            </div>

            {mode === 'login' && savedCreds.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-medium text-slate-500">{t('cabinet.savedOnBrowser')}</div>
                <div className="flex flex-wrap gap-2">
                  {savedCreds.map(c => (
                    <div key={c.email} className="inline-flex items-center rounded-lg bg-slate-100 border border-slate-200 overflow-hidden">
                      <button
                        type="button"
                        onClick={() => quickLoginSaved(c)}
                        className="px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-200/70 cursor-pointer flex items-center gap-1.5"
                      >
                        <KeyRound className="w-3.5 h-3.5 text-slate-500" />
                        <span>{c.name || c.email}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          removeCredFromDevice(c.email);
                          setSavedCreds(loadSavedCreds());
                        }}
                        className="px-2 py-1.5 text-slate-400 hover:text-red-600 cursor-pointer text-xs"
                        title={t('cabinet.forgetSavedPassword')}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {mode === 'register' && registerStep === 'verify' ? (
              <form onSubmit={handleVerifyCode} className="space-y-4">
                <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                    <Mail className="w-4 h-4 text-[#1d4078]" />
                    <span>{t('cabinet.confirmEmail')}</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {verificationNotice || t('cabinet.enterCode', { email })}
                  </p>
                </div>

                <div>
                  <label className="text-xs font-medium text-slate-700 block mb-1.5">
                    {t('cabinet.codeLabel')}
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    autoFocus
                    value={verificationCode}
                    onChange={e => setVerificationCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="000000"
                    className="w-full px-4 py-2.5 rounded-lg bg-white border border-slate-300 focus:border-[#1d4078] text-center font-mono-code text-xl font-bold tracking-[0.4em] outline-none"
                  />
                </div>

                {authError && (
                  <div className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                    {authError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={authBusy || verificationCode.length !== 6}
                  className="w-full py-2.5 rounded-lg bg-[#081f5c] hover:bg-[#1d4078] disabled:opacity-50 text-white font-semibold text-sm transition cursor-pointer"
                >
                  {authBusy ? t('cabinet.verifying') : t('cabinet.verifyCreate')}
                </button>

                <div className="flex items-center justify-between text-xs pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setRegisterStep('form');
                      setAuthError('');
                      setVerificationCode('');
                    }}
                    className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-900 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    {t('cabinet.editDetails')}
                  </button>

                  <button
                    type="button"
                    disabled={authBusy || resendCooldown > 0}
                    onClick={handleRequestCode}
                    className="inline-flex items-center gap-1 text-[#1d4078] hover:underline disabled:text-slate-400 disabled:no-underline font-medium cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    {resendCooldown > 0 ? t('cabinet.resendIn', { s: resendCooldown }) : t('cabinet.resendCode')}
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleAuthSubmit} autoComplete="on" className="space-y-4">
                {mode === 'register' && emailVerificationRequired && (
                  <p className="text-xs text-emerald-700 flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 shrink-0" />
                    <span>{t('cabinet.codeWillBeSent')}</span>
                  </p>
                )}

                {mode === 'register' && (
                  <div>
                    <label className="text-xs font-medium text-slate-700 block mb-1">{t('cabinet.fullName')}</label>
                    <input
                      type="text"
                      name="name"
                      autoComplete="name"
                      required
                      value={name}
                      onChange={e => setName(e.target.value)}
                      placeholder="Max Mustermann"
                      className={inputClass}
                    />
                  </div>
                )}

                <div>
                  <label className="text-xs font-medium text-slate-700 block mb-1">
                    {mode === 'register' ? t('cabinet.emailAddress') : t('cabinet.emailOrUsername')}
                  </label>
                  <input
                    type="email"
                    name="username"
                    autoComplete="username"
                    required
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="passenger@example.com"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-slate-700 block mb-1">{t('cabinet.password')}</label>
                  <div className="relative">
                    <input
                      type={showPass ? 'text' : 'password'}
                      name="password"
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      required
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className={`${inputClass} pr-10`}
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
                    <label className="text-xs font-medium text-slate-700 block mb-1">{t('cabinet.passportBorderGroup')}</label>
                    <select
                      value={passportGroup}
                      onChange={e => setPassportGroup(e.target.value)}
                      className={inputClass}
                    >
                      <option value="EU_EEA">{t('cabinet.euEea')}</option>
                      <option value="RTP">{t('cabinet.rtp')}</option>
                      <option value="NON_EU">{t('cabinet.nonEu')}</option>
                    </select>
                  </div>
                )}

                <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rememberCreds}
                    onChange={e => setRememberCreds(e.target.checked)}
                    className="accent-[#081f5c] rounded"
                  />
                  <span>{t('cabinet.rememberLogin')}</span>
                </label>

                {authError && (
                  <div className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                    {authError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full py-2.5 rounded-lg bg-[#081f5c] hover:bg-[#1d4078] text-white font-semibold text-sm transition cursor-pointer"
                >
                  {authBusy
                    ? mode === 'register' && emailVerificationRequired
                      ? t('cabinet.sendingCode')
                      : t('cabinet.signingIn')
                    : mode === 'login'
                      ? t('cabinet.signIn')
                      : emailVerificationRequired
                        ? t('cabinet.sendVerificationCode')
                        : t('cabinet.createAccount')}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>
    );
  }

  // --- Authenticated Passenger Cabinet & Profile Settings (Clean Editorial Layout) ---
  return (
    <section
      className={
        mobile
          ? 'max-w-xl mx-auto px-3 py-4 pb-24 space-y-5'
          : 'max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6'
      }
    >
      {/* Calm Editorial Account Header */}
      <div className="border-b border-slate-200">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setCabinetTab('profile')}
              title={t('cabinet.changeProfilePhoto')}
              className="relative group cursor-pointer shrink-0"
            >
              <UserAvatar
                user={user}
                sizeClass="w-14 h-14"
                textSizeClass="text-lg"
                roundedClass="rounded-full"
                className="border border-slate-300 group-hover:opacity-85 transition"
              />
              <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-white border border-slate-300 text-slate-700 flex items-center justify-center shadow-sm">
                <Camera className="w-3 h-3" />
              </span>
            </button>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
                  {user.name}
                </h1>
                {user.emailVerified && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {t('cabinet.verified')}
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                {user.email} · {t('cabinet.terminalLabel')} {user.preferredTerminal === 'auto' ? t('cabinet.auto') : user.preferredTerminal || '1'} · {user.passportGroup}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {cabinetTab === 'flights' && (
              <button
                onClick={() => setShowNewForm(v => !v)}
                className="px-3.5 py-2 rounded-lg bg-[#081f5c] hover:bg-[#1d4078] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition"
              >
                <Plus className="w-3.5 h-3.5" />
                {t('cabinet.addTestFlight')}
              </button>
            )}
            <button
              onClick={onLogout}
              className="px-3.5 py-2 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition"
            >
              <LogOut className="w-3.5 h-3.5" />
              {t('cabinet.signOut')}
            </button>
          </div>
        </div>

        {/* High-Contrast Underline Tabs */}
        <div className="cf-tabbar !border-b-0">
          <button
            type="button"
            onClick={() => setCabinetTab('flights')}
            data-active={cabinetTab === 'flights'}
            className="cf-tab"
          >
            {t('cabinet.flightCabinetTab', { count: savedFlights.length })}
          </button>
          <button
            type="button"
            onClick={() => setCabinetTab('profile')}
            data-active={cabinetTab === 'profile'}
            className="cf-tab"
          >
            {t('cabinet.profileSettingsTab')}
          </button>
        </div>
      </div>

      {/* PROFILE & SETTINGS TAB — Editorial Two-Column Settings Sheet (Upload Photo Only) */}
      {cabinetTab === 'profile' && (
        <div key="profile-tab" className="cf-subtab-enter bg-white rounded-xl border border-slate-200 divide-y divide-slate-200">
          <form onSubmit={handleSaveProfile} className="divide-y divide-slate-200">
            {/* Row 1: Profile photo (Upload only — no suggested avatars) */}
            <div className="p-6 sm:p-8 grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
              <div className="md:col-span-4 space-y-1">
                <h2 className="text-sm font-semibold text-slate-900">{t('cabinet.profilePhotoTitle')}</h2>
                <p className="text-xs text-slate-500 leading-relaxed">
                  {t('cabinet.profilePhotoDesc')}
                </p>
              </div>

              <div className="md:col-span-8">
                <div className="flex flex-wrap items-center gap-4">
                  <UserAvatar
                    user={{ ...user, name: profileForm.name || user.name, avatarUrl: profileForm.avatarUrl }}
                    sizeClass="w-16 h-16"
                    textSizeClass="text-xl"
                    roundedClass="rounded-full"
                    className="border border-slate-300"
                  />
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarFileChange}
                    className="hidden"
                  />
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-3.5 py-2 rounded-lg bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-xs font-semibold cursor-pointer transition inline-flex items-center gap-1.5"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      {t('cabinet.uploadPhoto')}
                    </button>
                    {profileForm.avatarUrl && (
                      <button
                        type="button"
                        onClick={() => setProfileForm(prev => ({ ...prev, avatarUrl: null }))}
                        className="px-3 py-2 text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
                      >
                        {t('cabinet.remove')}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Row 2: Personal details */}
            <div className="p-6 sm:p-8 grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
              <div className="md:col-span-4 space-y-1">
                <h2 className="text-sm font-semibold text-slate-900">{t('cabinet.personalDetailsTitle')}</h2>
                <p className="text-xs text-slate-500 leading-relaxed">
                  {t('cabinet.personalDetailsDesc')}
                </p>
              </div>

              <div className="md:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium text-slate-700 block mb-1">{t('cabinet.fullName')}</label>
                  <input
                    type="text"
                    required
                    value={profileForm.name}
                    onChange={e => setProfileForm(prev => ({ ...prev, name: e.target.value }))}
                    placeholder={t('cabinet.yourName')}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-700 block mb-1">
                    {t('cabinet.emailAddress')} {user.emailVerified && <span className="text-emerald-600">({t('cabinet.verified')})</span>}
                  </label>
                  <input
                    type="email"
                    disabled
                    value={user.email}
                    className="w-full px-3 py-2 rounded-lg bg-slate-100 border border-slate-200 text-sm text-slate-500 cursor-not-allowed"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-700 block mb-1">{t('cabinet.phoneNumber')}</label>
                  <input
                    type="tel"
                    value={profileForm.phone}
                    onChange={e => setProfileForm(prev => ({ ...prev, phone: e.target.value }))}
                    placeholder="+49 170 0000000"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-700 block mb-1">{t('cabinet.frequentFlyerId')}</label>
                  <input
                    type="text"
                    value={profileForm.loyaltyNumber}
                    onChange={e => setProfileForm(prev => ({ ...prev, loyaltyNumber: e.target.value }))}
                    placeholder={t('cabinet.optional')}
                    className={inputClass}
                  />
                </div>
              </div>
            </div>

            {/* Row 3: Airport & travel */}
            <div className="p-6 sm:p-8 grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
              <div className="md:col-span-4 space-y-1">
                <h2 className="text-sm font-semibold text-slate-900">{t('cabinet.airportTravelTitle')}</h2>
                <p className="text-xs text-slate-500 leading-relaxed">
                  {t('cabinet.airportTravelDesc')}
                </p>
              </div>

              <div className="md:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium text-slate-700 block mb-1">{t('cabinet.borderControlLane')}</label>
                  <select
                    value={profileForm.passportGroup}
                    onChange={e => setProfileForm(prev => ({ ...prev, passportGroup: e.target.value }))}
                    className={inputClass}
                  >
                    <option value="EU_EEA">{t('cabinet.euEea')}</option>
                    <option value="RTP">{t('cabinet.rtp')}</option>
                    <option value="NON_EU">{t('cabinet.nonEu')}</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-700 block mb-1">{t('cabinet.preferredTerminal')}</label>
                  <select
                    value={profileForm.preferredTerminal}
                    onChange={e => setProfileForm(prev => ({ ...prev, preferredTerminal: e.target.value }))}
                    className={inputClass}
                  >
                    <option value="1">{t('cabinet.terminal1')}</option>
                    <option value="3">{t('cabinet.terminal3')}</option>
                    <option value="auto">{t('cabinet.autoDetect')}</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-700 block mb-1">{t('cabinet.defaultMapStart')}</label>
                  <select
                    value={profileForm.homeLocationLabel}
                    onChange={e => setProfileForm(prev => ({ ...prev, homeLocationLabel: e.target.value }))}
                    className={inputClass}
                  >
                    {FRA_START_LOCATIONS.map(loc => (
                      <option key={loc.label} value={loc.label}>{loc.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-700 block mb-1">{t('cabinet.seatPreference')}</label>
                  <select
                    value={profileForm.seatPreference}
                    onChange={e => setProfileForm(prev => ({ ...prev, seatPreference: e.target.value }))}
                    className={inputClass}
                  >
                    <option value="Window">{t('cabinet.window')}</option>
                    <option value="Aisle">{t('cabinet.aisle')}</option>
                    <option value="Front">{t('cabinet.frontRow')}</option>
                    <option value="Extra Legroom">{t('cabinet.extraLegroom')}</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Row 4: Preferences & appearance */}
            <div className="p-6 sm:p-8 grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
              <div className="md:col-span-4 space-y-1">
                <h2 className="text-sm font-semibold text-slate-900">{t('cabinet.preferencesTitle')}</h2>
                <p className="text-xs text-slate-500 leading-relaxed">
                  {t('cabinet.preferencesDesc')}
                </p>
              </div>

              <div className="md:col-span-8 space-y-5">
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                  <label className="flex items-center justify-between gap-4 px-4 py-3 cursor-pointer">
                    <div>
                      <div className="text-sm font-medium text-slate-900">{t('cabinet.stepFreeTitle')}</div>
                      <div className="text-xs text-slate-500">{t('cabinet.stepFreeDesc')}</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={profileForm.accessibleRouting}
                      onChange={e => setProfileForm(prev => ({ ...prev, accessibleRouting: e.target.checked }))}
                      className="w-4 h-4 accent-[#081f5c] cursor-pointer"
                    />
                  </label>

                  <label className="flex items-center justify-between gap-4 px-4 py-3 cursor-pointer">
                    <div>
                      <div className="text-sm font-medium text-slate-900">{t('cabinet.gateAlertsTitle')}</div>
                      <div className="text-xs text-slate-500">{t('cabinet.gateAlertsDesc')}</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={profileForm.notifyGateChanges}
                      onChange={e =>
                        setProfileForm(prev => ({
                          ...prev,
                          notifyGateChanges: e.target.checked,
                          notifyBaggageBelts: e.target.checked
                        }))
                      }
                      className="w-4 h-4 accent-[#081f5c] cursor-pointer"
                    />
                  </label>

                  {onToggleTheme && (
                    <div className="flex items-center justify-between gap-4 px-4 py-3">
                      <div>
                        <div className="text-sm font-medium text-slate-900">{t('cabinet.appearanceTitle')}</div>
                        <div className="text-xs text-slate-500">{t('cabinet.appearanceDesc')}</div>
                      </div>
                      <div className="inline-flex rounded-lg border border-slate-300 bg-slate-100 p-0.5 text-xs font-medium">
                        <button
                          type="button"
                          onClick={() => theme === 'dark' && onToggleTheme()}
                          className={`px-3 py-1 rounded-md cursor-pointer transition ${
                            theme === 'light'
                              ? 'bg-white text-slate-900 shadow-sm'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {t('cabinet.white')}
                        </button>
                        <button
                          type="button"
                          onClick={() => theme === 'light' && onToggleTheme()}
                          className={`px-3 py-1 rounded-md cursor-pointer transition ${
                            theme === 'dark'
                              ? 'bg-white text-slate-900 shadow-sm'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {t('cabinet.dark')}
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {profileError && (
                  <div className="px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                    {profileError}
                  </div>
                )}
                {profileStatus && (
                  <div className="px-3.5 py-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{profileStatus}</span>
                  </div>
                )}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={profileSaving}
                    className="px-5 py-2.5 rounded-lg bg-[#081f5c] hover:bg-[#1d4078] text-white font-semibold text-sm transition cursor-pointer"
                  >
                    {profileSaving ? t('cabinet.saving') : t('cabinet.saveChanges')}
                  </button>
                </div>
              </div>
            </div>
          </form>

          {/* Row 5: Password & Saved Device Logins */}
          <div className="p-6 sm:p-8 grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            <div className="md:col-span-4 space-y-1">
              <h2 className="text-sm font-semibold text-slate-900">{t('cabinet.passwordDevicesTitle')}</h2>
              <p className="text-xs text-slate-500 leading-relaxed">
                {t('cabinet.passwordDevicesDesc')}
              </p>
            </div>

            <div className="md:col-span-8 space-y-6">
              <form onSubmit={handleChangePassword} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs font-medium text-slate-700 block mb-1">{t('cabinet.currentPassword')}</label>
                    <input
                      type="password"
                      required
                      value={pwForm.currentPassword}
                      onChange={e => setPwForm(prev => ({ ...prev, currentPassword: e.target.value }))}
                      placeholder="••••••••"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-slate-700 block mb-1">{t('cabinet.newPassword')}</label>
                    <input
                      type="password"
                      required
                      value={pwForm.newPassword}
                      onChange={e => setPwForm(prev => ({ ...prev, newPassword: e.target.value }))}
                      placeholder={t('cabinet.minChars')}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-slate-700 block mb-1">{t('cabinet.confirmNew')}</label>
                    <input
                      type="password"
                      required
                      value={pwForm.confirmPassword}
                      onChange={e => setPwForm(prev => ({ ...prev, confirmPassword: e.target.value }))}
                      placeholder={t('cabinet.repeatPassword')}
                      className={inputClass}
                    />
                  </div>
                </div>

                {pwError && (
                  <div className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                    {pwError}
                  </div>
                )}
                {pwStatus && (
                  <div className="px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
                    {pwStatus}
                  </div>
                )}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={pwSaving}
                    className="px-4 py-2 rounded-lg bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 font-semibold text-xs transition cursor-pointer"
                  >
                    {pwSaving ? t('cabinet.updating') : t('cabinet.updatePassword')}
                  </button>
                </div>
              </form>

              <div className="pt-4 border-t border-slate-200 space-y-2.5">
                <div className="text-xs font-medium text-slate-700">{t('cabinet.savedLogins')}</div>
                {savedCreds.length === 0 ? (
                  <p className="text-xs text-slate-500">{t('cabinet.noneSaved')}</p>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                    {savedCreds.map(c => (
                      <div key={c.email} className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs">
                        <div className="min-w-0">
                          <span className="font-medium text-slate-900">{c.name || c.email}</span>
                          <span className="text-slate-500 ml-2">{c.email}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            removeCredFromDevice(c.email);
                            setSavedCreds(loadSavedCreds());
                          }}
                          className="text-red-600 hover:underline font-medium cursor-pointer shrink-0"
                        >
                          {t('cabinet.remove')}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* FLIGHT CABINET / SIMULATOR TAB */}
      {cabinetTab === 'flights' && (
        <div key="flights-tab" className="cf-subtab-enter space-y-5">
          {showNewForm && (
            <form onSubmit={createTestFlight} className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display font-bold text-base text-slate-900">{t('cabinet.addTestFlight')}</h2>
                <button
                  type="button"
                  onClick={() => setShowNewForm(false)}
                  className="text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
                >
                  {t('cabinet.cancel')}
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="text-xs font-medium text-slate-600 block mb-1">{t('cabinet.flightNumber')}</label>
                  <input
                    value={newFlight.flightNumber}
                    onChange={e => setNewFlight({ ...newFlight, flightNumber: e.target.value })}
                    className={inputClass}
                    required
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-600 block mb-1">{t('cabinet.airline')}</label>
                  <input
                    value={newFlight.airline}
                    onChange={e => setNewFlight({ ...newFlight, airline: e.target.value })}
                    className={inputClass}
                    required
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-600 block mb-1">{t('cabinet.destinationOrigin')}</label>
                  <input
                    value={newFlight.destination}
                    onChange={e => setNewFlight({ ...newFlight, destination: e.target.value })}
                    className={inputClass}
                    required
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-600 block mb-1">{t('cabinet.gateTerminal')}</label>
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
                    className={inputClass}
                  >
                    {QUICK_GATE_TESTS.map(g => (
                      <option key={g.gate} value={`${g.terminal}-${g.gate}`}>{g.label}</option>
                    ))}
                  </select>
                </div>
              </div>
              <button
                type="submit"
                className="px-5 py-2 rounded-lg bg-[#081f5c] hover:bg-[#1d4078] text-white font-semibold text-xs cursor-pointer"
              >
                {t('cabinet.saveFlight')}
              </button>
            </form>
          )}

          <div className={mobile ? 'grid grid-cols-1 gap-4' : 'grid grid-cols-1 lg:grid-cols-2 gap-5'}>
            {savedFlights.map(f => (
              <div key={f.id} className="bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col">
                {/* Clean Flight Header */}
                <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-mono-code font-bold text-slate-900">{f.flightNumber}</span>
                      <span className="text-slate-500">· {f.airline}</span>
                      {f.isTestFlight && <span className="text-slate-400">· {t('cabinet.test')}</span>}
                    </div>
                    <div className="font-display text-base font-bold text-slate-900 mt-1">
                      {f.origin} → {f.destination}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5 font-mono-code">
                      {f.ticketCode} · {t('cabinet.bag')} {f.bagTag} · {t('cabinet.seat')} {f.seat}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="font-display text-lg font-bold text-slate-900">
                      T{f.terminal} · {f.gate}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {f.schengen ? t('cabinet.schengen') : t('cabinet.nonSchengen')}
                    </div>
                  </div>
                </div>

                {/* Status badge + collapsed simulator controls (dropdowns instead of button walls) */}
                <div className="px-5 pt-4 pb-1 flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-1 rounded-md text-xs font-semibold bg-[#081f5c] text-white">
                    {statusLabel(f.status)}
                  </span>
                  {savingId === f.id && <span className="text-xs text-slate-400">{t('cabinet.savingEllipsis')}</span>}
                </div>

                <div className="px-5 pb-2">
                  <details className="group">
                    <summary className="list-none flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 cursor-pointer select-none py-1.5">
                      <ChevronDown className="w-3.5 h-3.5 transition group-open:rotate-180" />
                      {t('cabinet.simulateTitle')}
                    </summary>
                    <div className="mt-2 space-y-3 pl-5 border-l-2 border-slate-100">
                      <div className="space-y-1">
                        <label className="text-xs font-medium text-slate-600 block">{t('cabinet.simulate.status')}</label>
                        <div className="relative">
                          <select
                            value={f.status}
                            onChange={e => updateFlight(f, { status: e.target.value })}
                            className={selectClass}
                          >
                            {STATUS_CODES.map(code => (
                              <option key={code} value={code}>{statusLabel(code)}</option>
                            ))}
                          </select>
                          <ChevronDown className="w-3.5 h-3.5 absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-medium text-slate-600 block">{t('cabinet.simulate.gate')}</label>
                        <div className="relative">
                          <select
                            value={`${f.terminal}-${f.gate}`}
                            onChange={e => {
                              const g = QUICK_GATE_TESTS.find(opt => `${opt.terminal}-${opt.gate}` === e.target.value);
                              if (g) {
                                updateFlight(f, {
                                  terminal: g.terminal,
                                  concourse: g.concourse,
                                  gate: g.gate,
                                  schengen: g.schengen,
                                  status: 'GATE_CHANGED'
                                });
                              }
                            }}
                            className={selectClass}
                          >
                            {QUICK_GATE_TESTS.map(g => (
                              <option key={g.gate} value={`${g.terminal}-${g.gate}`}>{g.label}</option>
                            ))}
                          </select>
                          <ChevronDown className="w-3.5 h-3.5 absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-medium text-slate-600 block">{t('cabinet.simulate.luggageStage')}</label>
                        <div className="relative">
                          <select
                            value={f.baggageStage}
                            onChange={e => {
                              updateFlight(f, {
                                baggageStage: e.target.value,
                                baggageLocationText: bagStageText(e.target.value, f)
                              });
                            }}
                            className={selectClass}
                          >
                            {BAG_STAGE_IDS.map(id => (
                              <option key={id} value={id}>{bagStageLabel(id)}</option>
                            ))}
                          </select>
                          <ChevronDown className="w-3.5 h-3.5 absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                        </div>
                        <p className="text-xs text-slate-500">{f.baggageLocationText}</p>
                      </div>
                    </div>
                  </details>
                </div>

                {/* Controls */}
                <div className="px-5 pb-5 pt-2 border-t border-slate-100 mt-1 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => {
                        const poi = findGatePoi(f);
                        if (poi) onNavigateToGate?.(poi);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#081f5c] hover:bg-[#1d4078] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      {t('cabinet.routeTo', { gate: f.gate })}
                    </button>
                    <button
                      onClick={() => onOpenLuggage?.(f.ticketCode)}
                      className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Luggage className="w-3.5 h-3.5" />
                      {t('cabinet.luggage')}
                    </button>
                    <button
                      onClick={onOpenPassport}
                      className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      {t('cabinet.passport')}
                    </button>
                  </div>

                  <button
                    onClick={() => deleteFlight(f.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
                    title={t('cabinet.removeFlight')}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
