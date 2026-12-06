import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AppLanguage, TRANSLATIONS, TranslationDict } from '../i18n/translations';

export interface CitizenUser {
  id: number;
  uid: string;
  email: string;
  phone: string | null;
  fullName: string;
  role: string;
  state: string;
  district: string;
  city: string;
  municipality: string | null;
  points: number;
  streakDays: number;
  strikeCount: number;
  isBanned: boolean;
  banExpiresAt: string | null;
  language: string;
  phoneVerified: boolean;
}

export interface AuthorityOfficer {
  id: number;
  uid: string;
  email: string;
  phone: string | null;
  fullName: string;
  role: string;
  badgeNumber: string | null;
  designation: string | null;
  state: string;
  district: string;
  city: string;
  departmentId: number | null;
  jurisdictionId: number | null;
  jurisdictionLevel: string | null;
  language: string;
}

interface AppContextValue {
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  t: TranslationDict;
  theme: 'dark' | 'light';
  toggleTheme: () => void;
  // Strictly isolated in-memory sessions for the two separate portals
  citizenToken: string | null;
  citizenUser: CitizenUser | null;
  setCitizenSession: (token: string | null, user: CitizenUser | null) => void;
  logoutCitizen: () => void;
  authorityToken: string | null;
  authorityOfficer: AuthorityOfficer | null;
  setAuthoritySession: (token: string | null, officer: AuthorityOfficer | null) => void;
  logoutAuthority: () => void;
  citizenFetch: <T = unknown>(url: string, init?: RequestInit) => Promise<T>;
  authorityFetch: <T = unknown>(url: string, init?: RequestInit) => Promise<T>;
  gmpQuotaExceeded: boolean;
  dismissQuotaBanner: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<AppLanguage>(() => {
    try {
      const saved = window.localStorage.getItem('nr_lang');
      if (saved === 'hi' || saved === 'te' || saved === 'en') return saved;
    } catch {
      // ignore storage restrictions
    }
    return 'en';
  });

  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      const saved = window.localStorage.getItem('nr_theme');
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // ignore
    }
    return 'dark';
  });

  // Tokens held strictly in React memory (never localStorage/sessionStorage)
  const [citizenToken, setCitizenToken] = useState<string | null>(null);
  const [citizenUser, setCitizenUser] = useState<CitizenUser | null>(null);

  const [authorityToken, setAuthorityToken] = useState<string | null>(null);
  const [authorityOfficer, setAuthorityOfficer] = useState<AuthorityOfficer | null>(null);

  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem('nr_theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    const onQuota = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  const setLanguage = useCallback((lang: AppLanguage) => {
    setLanguageState(lang);
    try {
      window.localStorage.setItem('nr_lang', lang);
    } catch {
      // ignore
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const setCitizenSession = useCallback((token: string | null, user: CitizenUser | null) => {
    setCitizenToken(token);
    setCitizenUser(user);
    if (user?.language === 'hi' || user?.language === 'te' || user?.language === 'en') {
      setLanguageState(user.language);
    }
  }, []);

  const logoutCitizen = useCallback(() => {
    setCitizenToken(null);
    setCitizenUser(null);
  }, []);

  const setAuthoritySession = useCallback(
    (token: string | null, officer: AuthorityOfficer | null) => {
      setAuthorityToken(token);
      setAuthorityOfficer(officer);
    },
    []
  );

  const logoutAuthority = useCallback(() => {
    setAuthorityToken(null);
    setAuthorityOfficer(null);
  }, []);

  const doFetch = useCallback(
    async <T,>(url: string, token: string | null, init?: RequestInit): Promise<T> => {
      const headers = new Headers(init?.headers || {});
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      if (!(init?.body instanceof FormData) && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      const res = await fetch(url, { ...init, headers });
      const data = await res.json().catch(() => ({}));
      if (res.status === 429 && data?.error === 'RESOURCE_EXHAUSTED') {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
      if (!res.ok) {
        throw new Error(data?.error || `Request failed (${res.status})`);
      }
      return data as T;
    },
    []
  );

  const citizenFetch = useCallback(
    <T,>(url: string, init?: RequestInit) => doFetch<T>(url, citizenToken, init),
    [doFetch, citizenToken]
  );

  const authorityFetch = useCallback(
    <T,>(url: string, init?: RequestInit) => doFetch<T>(url, authorityToken, init),
    [doFetch, authorityToken]
  );

  return (
    <AppContext.Provider
      value={{
        language,
        setLanguage,
        t: TRANSLATIONS[language],
        theme,
        toggleTheme,
        citizenToken,
        citizenUser,
        setCitizenSession,
        logoutCitizen,
        authorityToken,
        authorityOfficer,
        setAuthoritySession,
        logoutAuthority,
        citizenFetch,
        authorityFetch,
        gmpQuotaExceeded,
        dismissQuotaBanner: () => setGmpQuotaExceeded(false),
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
