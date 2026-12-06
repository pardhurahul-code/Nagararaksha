import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { signInWithPopup } from 'firebase/auth';
import { Shield, Sun, Moon, ArrowRight, CheckCircle2, AlertCircle } from 'lucide-react';
import { auth, googleAuthProvider } from '../../lib/firebase';
import { useApp, CitizenUser } from '../../context/AppContext';
import { INDIA_GEOGRAPHY } from '../../shared/indiaGeography';
import { AppLanguage } from '../../i18n/translations';

const HERO_IMAGE = '/src/assets/images/hero_india_traffic_1796472406211.jpg';

export const CitizenAuthPage: React.FC = () => {
  const { t, language, setLanguage, theme, toggleTheme, setCitizenSession, citizenUser } = useApp();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  // Login fields
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);

  // Registration fields
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('+91');
  const [regPassword, setRegPassword] = useState('');
  const [selectedState, setSelectedState] = useState('Andhra Pradesh');
  const [selectedDistrict, setSelectedDistrict] = useState('NTR (Vijayawada)');
  const [selectedCity, setSelectedCity] = useState('Vijayawada');
  const [privacyConsent, setPrivacyConsent] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);

  // Reset fields
  const [resetNewPassword, setResetNewPassword] = useState('');

  // Public anonymized national stats
  const [pubStats, setPubStats] = useState<{
    totalReports: number;
    verifiedReports: number;
    challansIssued: number;
    activeStates: number;
  } | null>(null);

  useEffect(() => {
    if (citizenUser) {
      navigate('/citizen/dashboard', { replace: true });
    }
  }, [citizenUser, navigate]);

  useEffect(() => {
    fetch('/api/public/stats')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setPubStats(d))
      .catch(() => {});
  }, []);

  const currentStateObj =
    INDIA_GEOGRAPHY.find((s) => s.name === selectedState) || INDIA_GEOGRAPHY[0];
  const currentDistrictObj =
    currentStateObj.districts.find((d) => d.name === selectedDistrict) ||
    currentStateObj.districts[0];

  const handleStateChange = (stName: string) => {
    setSelectedState(stName);
    const st = INDIA_GEOGRAPHY.find((s) => s.name === stName) || INDIA_GEOGRAPHY[0];
    setSelectedDistrict(st.districts[0]?.name || '');
    setSelectedCity(st.districts[0]?.cities[0]?.name || '');
  };

  const handleDistrictChange = (distName: string) => {
    setSelectedDistrict(distName);
    const d = currentStateObj.districts.find((x) => x.name === distName);
    setSelectedCity(d?.cities[0]?.name || '');
  };

  const handleSendOtp = async (targetIdentifier: string, purpose: 'REGISTRATION' | 'PASSWORD_RESET') => {
    setError(null);
    setInfo(null);
    setDevOtpHint(null);
    if (!targetIdentifier.trim()) {
      setError('Enter your email or mobile number first to receive an OTP.');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/citizen/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: targetIdentifier.trim(), purpose }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to send OTP');
      setOtpSent(true);
      setInfo(data.message);
      if (data.devOtp) {
        setDevOtpHint(data.devOtp);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to send OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/citizen/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password, rememberMe }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Sign-in failed');
      setCitizenSession(data.token, data.user as CitizenUser);
      navigate('/citizen/dashboard');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!privacyConsent) {
      setError('Please accept the DPDP privacy consent to create your account.');
      return;
    }
    if (!otpSent || !otpCode.trim()) {
      setError('Please request and enter your 6-digit verification OTP.');
      return;
    }
    setLoading(true);
    try {
      const cityObj = currentDistrictObj?.cities.find((c) => c.name === selectedCity);
      const res = await fetch('/api/citizen/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          email,
          phone,
          password: regPassword,
          state: selectedState,
          district: selectedDistrict,
          city: selectedCity,
          municipality: cityObj?.municipality || '',
          privacyConsent,
          otpCode,
          language,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Registration failed');
      setCitizenSession(data.token, data.user as CitizenUser);
      navigate('/citizen/dashboard');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/citizen/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, otpCode, newPassword: resetNewPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Password reset failed');
      setInfo('Password updated. You may now sign in with your new password.');
      setMode('login');
      setOtpCode('');
      setOtpSent(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Password reset failed');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setLoading(true);
    try {
      const result = await signInWithPopup(auth, googleAuthProvider);
      const idToken = await result.user.getIdToken();
      const res = await fetch('/api/citizen/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Google sign-in failed');
      setCitizenSession(data.token, data.user as CitizenUser);
      navigate('/citizen/dashboard');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Google sign-in canceled or unavailable.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B0F14] text-slate-900 dark:text-[#F8FAFC] flex flex-col">
      {/* Clean 3-Zone Top Bar */}
      <header className="w-full border-b border-slate-200 dark:border-slate-800/80 bg-white/90 dark:bg-[#0B0F14]/90 backdrop-blur px-6 py-4 flex items-center justify-between gap-8">
        <Link
          to="/"
          className="font-display text-lg font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
        >
          NAGARARAKSHA
        </Link>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-400">
          <a href="#how-it-works" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
            How It Works
          </a>
          <Link to="/authority/login" className="hover:text-amber-500 transition-colors whitespace-nowrap shrink-0">
            {t.authorityPortal}
          </Link>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <select
            aria-label="Select Language"
            value={language}
            onChange={(e) => setLanguage(e.target.value as AppLanguage)}
            className="text-xs font-medium bg-slate-100 dark:bg-[#141A23] border border-slate-200 dark:border-slate-800 rounded-lg px-2.5 py-2 text-slate-800 dark:text-slate-200"
          >
            <option value="en">English</option>
            <option value="hi">हिन्दी</option>
            <option value="te">తెలుగు</option>
          </select>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#141A23] text-slate-700 dark:text-slate-300 hover:border-amber-500/60 transition-colors"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main 2-Column Balanced Split */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
        {/* Left Editorial Hero & National Impact Column */}
        <section className="lg:col-span-6 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <p className="text-xs font-medium text-amber-600 dark:text-amber-400">
              {t.citizenPortal} · All 28 States &amp; 8 Union Territories
            </p>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight leading-[1.1] text-slate-900 dark:text-white">
              {t.tagline}
            </h1>
            <p className="text-base text-slate-600 dark:text-slate-400 max-w-xl leading-relaxed">
              Report footpath parking, no-parking obstructions, and missing number plates anywhere in India.
              Gemini Vision assists plate extraction while authorized Traffic Commissioners verify every case.
            </p>
          </div>

          <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 min-h-[260px] flex-1 bg-slate-900">
            <img
              src={HERO_IMAGE}
              alt="Modern Indian urban boulevard at dusk with clear traffic lanes"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover absolute inset-0"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0B0F14]/90 via-[#0B0F14]/35 to-transparent" />
            <div className="relative z-10 h-full flex flex-col justify-end p-6">
              <div className="grid grid-cols-3 gap-4 border-t border-white/15 pt-4 text-white">
                <div>
                  <div className="font-mono text-2xl font-semibold tabular-nums">
                    {pubStats ? pubStats.totalReports : '—'}
                  </div>
                  <div className="text-xs text-slate-300 mt-0.5">Reports Logged</div>
                </div>
                <div>
                  <div className="font-mono text-2xl font-semibold tabular-nums text-emerald-400">
                    {pubStats ? pubStats.verifiedReports : '—'}
                  </div>
                  <div className="text-xs text-slate-300 mt-0.5">Verified Actions</div>
                </div>
                <div>
                  <div className="font-mono text-2xl font-semibold tabular-nums text-amber-400">
                    {pubStats ? `${pubStats.activeStates} / 36` : '36'}
                  </div>
                  <div className="text-xs text-slate-300 mt-0.5">States &amp; UTs Active</div>
                </div>
              </div>
            </div>
          </div>

          <div id="how-it-works" className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <div className="p-4 rounded-xl bg-white dark:bg-[#141A23] border border-slate-200 dark:border-slate-800">
              <div className="text-xs font-mono text-amber-600 dark:text-amber-400">01. Capture</div>
              <div className="text-sm font-semibold mt-1">Photo, Video &amp; GPS</div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                EXIF metadata stripped automatically for citizen privacy.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-white dark:bg-[#141A23] border border-slate-200 dark:border-slate-800">
              <div className="text-xs font-mono text-amber-600 dark:text-amber-400">02. AI Assist</div>
              <div className="text-sm font-semibold mt-1">Plate &amp; Quality Check</div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Gemini Vision extracts readable Indian plates with confidence scores.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-white dark:bg-[#141A23] border border-slate-200 dark:border-slate-800">
              <div className="text-xs font-mono text-amber-600 dark:text-amber-400">03. Earn</div>
              <div className="text-sm font-semibold mt-1">Points &amp; Civic Rewards</div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                +15 pts on verification, +5 pts on challan, +25 pts 7-day streak.
              </p>
            </div>
          </div>
        </section>

        {/* Right Citizen Auth Card */}
        <section className="lg:col-span-6 flex items-center justify-center">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#141A23] border border-slate-200 dark:border-slate-800 p-6 sm:p-8">
            {/* Mode Switcher */}
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 mb-6">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                  setInfo(null);
                }}
                className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  mode === 'login'
                    ? 'bg-amber-500 text-slate-950 font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {t.auth.signIn}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                  setInfo(null);
                }}
                className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  mode === 'register'
                    ? 'bg-amber-500 text-slate-950 font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {t.auth.createAccount}
              </button>
            </div>

            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              {mode === 'login'
                ? t.auth.citizenLoginTitle
                : mode === 'register'
                ? t.auth.citizenRegisterTitle
                : 'Reset Citizen Password'}
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 mb-5">
              Public civic reporting platform — separate from Traffic Commissioner operations.
            </p>

            {error && (
              <div
                role="alert"
                className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-sm flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {info && (
              <div className="mb-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-sm flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
                <div>
                  <div>{info}</div>
                  {devOtpHint && (
                    <div className="font-mono text-xs mt-1 font-semibold">
                      Dev OTP Code: {devOtpHint}
                    </div>
                  )}
                </div>
              </div>
            )}

            {mode === 'login' && (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label htmlFor="citizen-login-id" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    {t.auth.emailOrPhone}
                  </label>
                  <input
                    id="citizen-login-id"
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="citizen@example.in or +919876543210"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-300 dark:border-slate-700 text-sm focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label htmlFor="citizen-login-pw" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    {t.auth.password}
                  </label>
                  <input
                    id="citizen-login-pw"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-300 dark:border-slate-700 text-sm focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div className="flex items-center justify-between text-xs">
                  <label className="flex items-center gap-2 cursor-pointer text-slate-600 dark:text-slate-400">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="rounded border-slate-400 accent-amber-500"
                    />
                    {t.auth.rememberMe}
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('reset');
                      setError(null);
                      setInfo(null);
                    }}
                    className="text-amber-600 dark:text-amber-400 hover:underline font-medium"
                  >
                    {t.auth.forgotPassword}
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
                >
                  <span>{loading ? 'Signing in...' : t.auth.signIn}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <div className="relative py-2 flex items-center">
                  <div className="flex-1 border-t border-slate-200 dark:border-slate-800" />
                  <span className="px-3 text-xs text-slate-400">or</span>
                  <div className="flex-1 border-t border-slate-200 dark:border-slate-800" />
                </div>

                <button
                  type="button"
                  disabled={loading}
                  onClick={handleGoogleSignIn}
                  className="w-full py-2.5 px-4 rounded-xl bg-slate-100 dark:bg-[#0B0F14] hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-sm font-medium transition-colors"
                >
                  {t.auth.signInGoogle}
                </button>
              </form>
            )}

            {mode === 'register' && (
              <form onSubmit={handleRegister} className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="reg-name" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                      {t.auth.fullName}
                    </label>
                    <input
                      id="reg-name"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Aarav Verma"
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-300 dark:border-slate-700 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-phone" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                      {t.auth.phone}
                    </label>
                    <input
                      id="reg-phone"
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+919876543210"
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-300 dark:border-slate-700 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="reg-email" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                      {t.auth.email}
                    </label>
                    <input
                      id="reg-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="aarav@example.in"
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-300 dark:border-slate-700 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-password" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                      {t.auth.password} (8+ chars)
                    </label>
                    <input
                      id="reg-password"
                      type="password"
                      required
                      minLength={8}
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Minimum 8 characters"
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-300 dark:border-slate-700 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="reg-state" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                      {t.auth.state}
                    </label>
                    <select
                      id="reg-state"
                      value={selectedState}
                      onChange={(e) => handleStateChange(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-300 dark:border-slate-700 text-xs"
                    >
                      {INDIA_GEOGRAPHY.map((s) => (
                        <option key={s.code} value={s.name}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="reg-district" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                      {t.auth.district}
                    </label>
                    <select
                      id="reg-district"
                      value={selectedDistrict}
                      onChange={(e) => handleDistrictChange(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-300 dark:border-slate-700 text-xs"
                    >
                      {currentStateObj.districts.map((d) => (
                        <option key={d.name} value={d.name}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="reg-city" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                      {t.auth.city}
                    </label>
                    <select
                      id="reg-city"
                      value={selectedCity}
                      onChange={(e) => setSelectedCity(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-300 dark:border-slate-700 text-xs"
                    >
                      {(currentDistrictObj?.cities || []).map((c) => (
                        <option key={c.name} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* OTP Verification Row */}
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      OTP Account Verification
                    </span>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => handleSendOtp(phone.length > 4 ? phone : email, 'REGISTRATION')}
                      className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-800 text-white text-xs font-medium hover:bg-amber-500 hover:text-slate-950 transition-colors whitespace-nowrap"
                    >
                      {otpSent ? 'Resend OTP' : t.auth.sendOtp}
                    </button>
                  </div>
                  {otpSent && (
                    <div>
                      <label htmlFor="reg-otp" className="block text-xs text-slate-500 mb-1">
                        {t.auth.otpCode}
                      </label>
                      <input
                        id="reg-otp"
                        type="text"
                        required
                        maxLength={6}
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value)}
                        placeholder="Enter 6-digit OTP"
                        className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#141A23] border border-slate-300 dark:border-slate-700 font-mono text-sm tracking-widest"
                      />
                    </div>
                  )}
                </div>

                <label className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={privacyConsent}
                    onChange={(e) => setPrivacyConsent(e.target.checked)}
                    className="mt-0.5 rounded accent-amber-500"
                  />
                  <span>{t.auth.privacyConsent}</span>
                </label>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 font-semibold text-sm transition-colors"
                >
                  {loading ? 'Verifying...' : t.auth.verifyOtp}
                </button>
              </form>
            )}

            {mode === 'reset' && (
              <form onSubmit={handleResetPassword} className="space-y-4">
                <div>
                  <label htmlFor="reset-id" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Registered Email or Phone
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="reset-id"
                      type="text"
                      required
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      className="flex-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-300 dark:border-slate-700 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => handleSendOtp(identifier, 'PASSWORD_RESET')}
                      className="px-3 py-2 rounded-xl bg-slate-900 dark:bg-slate-800 text-white text-xs font-medium whitespace-nowrap"
                    >
                      Send OTP
                    </button>
                  </div>
                </div>
                <div>
                  <label htmlFor="reset-otp" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    6-Digit OTP
                  </label>
                  <input
                    id="reset-otp"
                    type="text"
                    required
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-300 dark:border-slate-700 font-mono text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="reset-pw" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    New Password (8+ chars)
                  </label>
                  <input
                    id="reset-pw"
                    type="password"
                    required
                    minLength={8}
                    value={resetNewPassword}
                    onChange={(e) => setResetNewPassword(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-300 dark:border-slate-700 text-sm"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setMode('login')}
                    className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="flex-1 py-2.5 px-4 rounded-xl bg-amber-500 text-slate-950 font-semibold text-sm"
                  >
                    Update Password
                  </button>
                </div>
              </form>
            )}

            <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Traffic Police or Commissioner?</span>
              <Link
                to="/authority/login"
                className="inline-flex items-center gap-1.5 text-slate-900 dark:text-white hover:text-amber-500 font-medium"
              >
                <Shield className="w-3.5 h-3.5" />
                <span>Open Government Portal</span>
              </Link>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};
