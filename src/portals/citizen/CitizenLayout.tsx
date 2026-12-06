import React, { useState } from 'react';
import { Link, NavLink, Outlet, Navigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Camera,
  FileText,
  Award,
  Trophy,
  Bell,
  MessageSquare,
  User,
  HelpCircle,
  LogOut,
  Menu,
  X,
  Sun,
  Moon,
  AlertTriangle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { AppLanguage } from '../../i18n/translations';

export const CitizenLayout: React.FC = () => {
  const { citizenUser, logoutCitizen, t, language, setLanguage, theme, toggleTheme } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (!citizenUser) {
    return <Navigate to="/citizen/login" replace />;
  }

  const navItems = [
    { to: '/citizen/dashboard', label: t.nav.dashboard, icon: LayoutDashboard },
    { to: '/citizen/report', label: t.nav.reportViolation, icon: Camera },
    { to: '/citizen/reports', label: t.nav.myReports, icon: FileText },
    { to: '/citizen/rewards', label: t.nav.rewards, icon: Award },
    { to: '/citizen/leaderboard', label: t.nav.leaderboard, icon: Trophy },
    { to: '/citizen/notifications', label: t.nav.notifications, icon: Bell },
    { to: '/citizen/assistant', label: t.nav.aiAssistant, icon: MessageSquare },
    { to: '/citizen/profile', label: t.nav.profile, icon: User },
    { to: '/citizen/help', label: t.nav.help, icon: HelpCircle },
  ];

  const banActive =
    citizenUser.isBanned &&
    citizenUser.banExpiresAt &&
    new Date(citizenUser.banExpiresAt) > new Date();

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B0F14] text-slate-900 dark:text-[#F8FAFC] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col border-r border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#141A23]">
        <div className="px-4 py-5 border-b border-slate-200 dark:border-slate-800/80">
          <Link
            to="/citizen/dashboard"
            className="font-display text-sm font-extrabold tracking-tight block truncate text-slate-900 dark:text-white"
          >
            NAGARARAKSHA
          </Link>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
            {t.citizenPortal} · {citizenUser.city}
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Citizen navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-amber-500 text-slate-950 font-semibold'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800/80 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500 dark:text-slate-400">Civic Points</span>
            <span className="font-mono font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
              {citizenUser.points} pts
            </span>
          </div>
          <button
            type="button"
            onClick={logoutCitizen}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{t.nav.signOut}</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-72 max-w-[85vw] bg-white dark:bg-[#141A23] h-full flex flex-col border-r border-slate-800">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <span className="font-display font-bold">NAGARARAKSHA</span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium ${
                        isActive
                          ? 'bg-amber-500 text-slate-950 font-semibold'
                          : 'text-slate-600 dark:text-slate-300'
                      }`
                    }
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={logoutCitizen}
                className="w-full py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium"
              >
                {t.nav.signOut}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#0B0F14]/95 backdrop-blur border-b border-slate-200 dark:border-slate-800/80 px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-800"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="text-sm text-slate-600 dark:text-slate-300 truncate">
              <span className="font-semibold text-slate-900 dark:text-white">{citizenUser.fullName}</span>
              <span className="mx-2 text-slate-400">·</span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {citizenUser.city}, {citizenUser.state}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <select
              aria-label="Language"
              value={language}
              onChange={(e) => setLanguage(e.target.value as AppLanguage)}
              className="text-xs bg-slate-100 dark:bg-[#141A23] border border-slate-200 dark:border-slate-800 rounded-lg px-2 py-1.5"
            >
              <option value="en">EN</option>
              <option value="hi">हिन्दी</option>
              <option value="te">తెలుగు</option>
            </select>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#141A23]"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <Link
              to="/citizen/report"
              className="hidden sm:inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>{t.nav.reportViolation}</span>
            </Link>
          </div>
        </header>

        {banActive && (
          <div className="bg-red-500/15 border-b border-red-500/30 px-6 py-3 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              Reporting and reward redemptions are temporarily suspended until{' '}
              <strong>{new Date(citizenUser.banExpiresAt!).toLocaleString('en-IN')}</strong> due to 3 confirmed strikes.
            </span>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
