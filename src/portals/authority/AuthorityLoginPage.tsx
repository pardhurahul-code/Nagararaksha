import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  BadgeCheck,
  KeyRound,
  Lock,
  Moon,
  Shield,
  ShieldAlert,
  Sun,
} from 'lucide-react';
import { signInWithPopup } from 'firebase/auth';
import { auth, googleAuthProvider } from '../../lib/firebase';
import { AuthorityOfficer, useApp } from '../../context/AppContext';
import { AppLanguage } from '../../i18n/translations';

interface BootstrapStatus {
  requiresInitialClaim: boolean;
  hasInviteEnv: boolean;
  provisionedOfficersCount: number;
}

export const AuthorityLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    t,
    language,
    setLanguage,
    theme,
    toggleTheme,
    authorityToken,
    setAuthoritySession,
  } = useApp();

  const [bootstrap, setBootstrap] = useState<BootstrapStatus | null>(null);
  const [mode, setMode] = useState<'login' | 'claim'>('login');

  // Login form state
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  // First-run National Commissioner claim state
  const [claimName, setClaimName] = useState('');
  const [claimEmail, setClaimEmail] = useState('');
  const [claimBadge, setClaimBadge] = useState('IPS-NAT-001');
  const [claimPassword, setClaimPassword] = useState('');
  const [inviteCode, setInviteCode] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    if (authorityToken) {
      navigate('/authority/dashboard', { replace: true });
    }
  }, [authorityToken, navigate]);

  useEffect(() => {
    let active = true;
    fetch('/api/authority/auth/bootstrap-status')
      .then((r) => r.json())
      .then((data: BootstrapStatus) => {
        if (!active) return;
        setBootstrap(data);
        if (data.requiresInitialClaim) {
          setMode('claim');
        }
      })
      .catch(() => {
        // Ignore transient startup failure
      });
    return () => {
      active = false;
    };
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      const res = await fetch('/api/authority/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Government authentication failed.');
      setAuthoritySession(data.token, data.officer as AuthorityOfficer);
      navigate('/authority/dashboard', { replace: true });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      const res = await fetch('/api/authority/auth/claim-admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: claimName,
          email: claimEmail,
          badgeNumber: claimBadge,
          password: claimPassword,
          inviteCode: inviteCode || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to initialize Commissioner account.');
      setAuthoritySession(data.token, data.officer as AuthorityOfficer);
      navigate('/authority/dashboard', { replace: true });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to initialize account.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      const result = await signInWithPopup(auth, googleAuthProvider);
      const idToken = await result.user.getIdToken();
      const res = await fetch('/api/authority/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Google sign-in rejected.');
      setAuthoritySession(data.token, data.officer as AuthorityOfficer);
      navigate('/authority/dashboard', { replace: true });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Official Google sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#070B12] text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Top Institutional Bar */}
      <header className="border-b border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0C121D]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-slate-900 dark:bg-amber-500/15 border border-slate-800 dark:border-amber-500/40 flex items-center justify-center shrink-0">
              <Shield className="w-5 h-5 text-amber-400" />
            </div>
            <div className="min-w-0">
              <div className="font-display font-bold tracking-tight text-sm sm:text-base text-slate-900 dark:text-white truncate">
                {t.brandName} · {t.authorityPortal}
              </div>
              <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                authority.nagararaksha.in · Traffic Enforcement &amp; Command
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <select
              aria-label="Language"
              value={language}
              onChange={(e) => setLanguage(e.target.value as AppLanguage)}
              className="h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121A27] text-xs font-medium text-slate-800 dark:text-slate-200"
            >
              <option value="en">EN</option>
              <option value="hi">हिंदी</option>
              <option value="te">తెలుగు</option>
            </select>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="h-9 w-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121A27] flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <Link
              to="/citizen/login"
              className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121A27] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center whitespace-nowrap"
            >
              {t.citizenPortal}
            </Link>
          </div>
        </div>
      </header>

      {/* Main Split Command Access */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left Institutional Notice */}
        <section className="lg:col-span-6 space-y-6">
          <div className="space-y-3">
            <div className="text-xs font-mono uppercase tracking-[0.14em] text-amber-600 dark:text-amber-400">
              Restricted Government Operations Network
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight">
              National Traffic Commissioner &amp; Enforcement Command
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed max-w-xl">
              Isolated government portal for traffic commissioners, municipal enforcement officers,
              state traffic directorates, and national administrators across all 28 Indian States
              and 8 Union Territories.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1420]">
              <div className="flex items-center gap-2 text-slate-900 dark:text-white font-semibold text-sm">
                <Lock className="w-4 h-4 text-amber-500 shrink-0" />
                <span>Jurisdiction Isolation</span>
              </div>
              <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                City, District, State, and National officers strictly view and enforce records
                within their assigned administrative boundaries.
              </p>
            </div>
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1420]">
              <div className="flex items-center gap-2 text-slate-900 dark:text-white font-semibold text-sm">
                <BadgeCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>Human-in-the-Loop Enforcement</span>
              </div>
              <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                AI analysis is strictly advisory. Every fine, rejection, strike, and suspension
                reversal requires verified officer approval and is recorded in the audit ledger.
              </p>
            </div>
          </div>

          <div className="p-4 rounded-xl border border-amber-300/70 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-950/20 flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-900 dark:text-amber-200/90 leading-relaxed">
              <strong className="font-semibold">Zero Public Self-Registration:</strong> Citizen
              accounts are cryptographically blocked from this portal (HTTP 403). Officer accounts
              must be provisioned by a State or National Administrator.
            </div>
          </div>
        </section>

        {/* Right Authentication Card */}
        <section className="lg:col-span-6">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1420] p-6 sm:p-8 shadow-sm">
            {/* Mode Switcher when first-run claim or invite code is available */}
            <div className="flex items-center justify-between gap-2 pb-5 mb-6 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  {mode === 'claim' ? 'Initialize National Commissioner' : 'Official Sign-In'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {mode === 'claim'
                    ? 'One-time setup to claim National Admin credentials in PostgreSQL.'
                    : 'Authenticate using your provisioned Badge Number or Official Email.'}
                </p>
              </div>
              {(bootstrap?.requiresInitialClaim || bootstrap?.hasInviteEnv) && (
                <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#070B12] border border-slate-200 dark:border-slate-800 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setError(null);
                    }}
                    className={`px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                      mode === 'login'
                        ? 'bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('claim');
                      setError(null);
                    }}
                    className={`px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                      mode === 'claim'
                        ? 'bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    First-Run Claim
                  </button>
                </div>
              )}
            </div>

            {error && (
              <div
                role="alert"
                className="mb-5 p-3.5 rounded-lg border border-red-300 dark:border-red-500/40 bg-red-50 dark:bg-red-950/30 text-xs text-red-800 dark:text-red-200 flex items-start gap-2.5"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-600 dark:text-red-400" />
                <span>{error}</span>
              </div>
            )}

            {info && (
              <div className="mb-5 p-3.5 rounded-lg border border-emerald-300 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/30 text-xs text-emerald-800 dark:text-emerald-200">
                {info}
              </div>
            )}

            {mode === 'claim' ? (
              <form onSubmit={handleClaimAdmin} className="space-y-4">
                <div className="p-3 rounded-lg bg-slate-100 dark:bg-[#131C2B] border border-slate-200 dark:border-slate-700/80 text-xs text-slate-600 dark:text-slate-300">
                  No hardcoded commissioner password is stored in source code. Set your National
                  Traffic Commissioner password now — this setup locks automatically once claimed.
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Full Name &amp; Rank
                  </label>
                  <input
                    type="text"
                    required
                    value={claimName}
                    onChange={(e) => setClaimName(e.target.value)}
                    placeholder="e.g., Arvind Sharma, IPS"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070B12] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Official Email
                    </label>
                    <input
                      type="email"
                      required
                      value={claimEmail}
                      onChange={(e) => setClaimEmail(e.target.value)}
                      placeholder="commissioner@nagararaksha.gov.in"
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070B12] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Badge Number
                    </label>
                    <input
                      type="text"
                      required
                      value={claimBadge}
                      onChange={(e) => setClaimBadge(e.target.value)}
                      placeholder="IPS-NAT-001"
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070B12] text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Create Strong Password (min 8 chars)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={claimPassword}
                    onChange={(e) => setClaimPassword(e.target.value)}
                    placeholder="Enter strong password"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070B12] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                  />
                </div>

                {bootstrap?.hasInviteEnv && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Provisioning Invite Code
                    </label>
                    <input
                      type="password"
                      required
                      value={inviteCode}
                      onChange={(e) => setInviteCode(e.target.value)}
                      placeholder="Enter COMMISSIONER_INVITE_CODE"
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070B12] text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-11 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>{loading ? 'Provisioning...' : 'Claim National Commissioner Account'}</span>
                </button>
              </form>
            ) : (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Official Email or Badge Number
                  </label>
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="commissioner@nagararaksha.gov.in or IPS-NAT-001"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070B12] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Password
                  </label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter officer password"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070B12] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-11 rounded-lg bg-slate-900 dark:bg-amber-500 hover:bg-slate-800 dark:hover:bg-amber-400 text-white dark:text-slate-950 font-semibold text-sm transition-colors disabled:opacity-50"
                >
                  {loading ? 'Verifying Credentials...' : 'Sign In to Government Portal'}
                </button>
              </form>
            )}

            <div className="relative my-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200 dark:border-slate-800" />
              </div>
              <div className="relative flex justify-center text-xs">
                <span className="px-3 bg-white dark:bg-[#0D1420] text-slate-500 dark:text-slate-400">
                  Authorized Departmental SSO
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={loading}
              className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121A27] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 font-medium text-sm transition-colors disabled:opacity-50"
            >
              Sign In with Provisioned Google Account
            </button>
          </div>
        </section>
      </main>
    </div>
  );
};
