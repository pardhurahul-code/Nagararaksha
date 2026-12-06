import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertOctagon,
  BarChart3,
  Bot,
  Building2,
  ClipboardList,
  Cpu,
  FileCheck2,
  FileWarning,
  Gift,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  Map,
  MapPin,
  Menu,
  Moon,
  ScrollText,
  Settings,
  Shield,
  Sun,
  UserCog,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { AppLanguage } from '../../i18n/translations';

interface NavGroup {
  label: string;
  items: { to: string; label: string; icon: React.ComponentType<{ className?: string }> }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Operations',
    items: [
      { to: '/authority/dashboard', label: 'Commissioner Dashboard', icon: LayoutDashboard },
      { to: '/authority/reports', label: 'Incoming Reports', icon: ClipboardList },
      { to: '/authority/plateless', label: 'Plate-less Queue', icon: FileWarning },
      { to: '/authority/repeat-offenders', label: 'Repeat Offenders', icon: AlertOctagon },
    ],
  },
  {
    label: 'Enforcement',
    items: [
      { to: '/authority/fines', label: 'Fine Management', icon: IndianRupee },
      { to: '/authority/bans', label: 'Strikes & Bans', icon: FileCheck2 },
      { to: '/authority/rewards', label: 'Reward Approvals', icon: Gift },
      { to: '/authority/audit-logs', label: 'Audit Logs', icon: ScrollText },
    ],
  },
  {
    label: 'Intelligence',
    items: [
      { to: '/authority/ai-center', label: 'AI Intelligence Center', icon: Cpu },
      { to: '/authority/hotspots', label: 'National Hotspot Map', icon: Map },
      { to: '/authority/analytics', label: 'Traffic & Regional Analytics', icon: BarChart3 },
      { to: '/authority/assistant', label: 'Gov AI Assistant', icon: Bot },
    ],
  },
  {
    label: 'Administration',
    items: [
      { to: '/authority/departments', label: 'Departments', icon: Building2 },
      { to: '/authority/officers', label: 'Officer Management', icon: UserCog },
      { to: '/authority/jurisdictions', label: 'Jurisdictions', icon: MapPin },
      { to: '/authority/settings', label: 'System Settings', icon: Settings },
    ],
  },
];

export const AuthorityLayout: React.FC = () => {
  const navigate = useNavigate();
  const { authorityOfficer, logoutAuthority, language, setLanguage, theme, toggleTheme, t } =
    useApp();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    logoutAuthority();
    navigate('/authority/login', { replace: true });
  };

  const scopeSummary =
    authorityOfficer?.jurisdictionLevel === 'NATIONAL'
      ? 'All-India (28 States · 8 UTs)'
      : authorityOfficer?.jurisdictionLevel === 'STATE'
      ? `${authorityOfficer.state} (Statewide)`
      : authorityOfficer?.jurisdictionLevel === 'DISTRICT'
      ? `${authorityOfficer.district}, ${authorityOfficer.state}`
      : `${authorityOfficer?.city || ''}, ${authorityOfficer?.state || ''}`;

  const SidebarContent = (
    <div className="flex flex-col h-full">
      <div className="h-16 px-4 border-b border-slate-200 dark:border-slate-800/90 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-slate-900 dark:bg-amber-500/15 border border-slate-800 dark:border-amber-500/40 flex items-center justify-center shrink-0">
            <Shield className="w-4 h-4 text-amber-400" />
          </div>
          <div className="min-w-0">
            <div className="font-display font-bold text-sm text-slate-900 dark:text-white tracking-tight truncate">
              {t.brandName}
            </div>
            <div className="text-[10px] font-mono uppercase tracking-wider text-amber-600 dark:text-amber-400 truncate">
              Authority Command
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          aria-label="Close sidebar"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Officer Badge Identity Card */}
      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800/90 bg-slate-50/70 dark:bg-[#090F1A]">
        <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
          {authorityOfficer?.fullName}
        </div>
        <div className="text-[11px] font-mono text-slate-600 dark:text-slate-400 mt-0.5 flex items-center justify-between gap-2">
          <span className="truncate">{authorityOfficer?.badgeNumber || authorityOfficer?.role}</span>
          <span className="text-amber-600 dark:text-amber-400 font-semibold shrink-0">
            {authorityOfficer?.jurisdictionLevel || 'CITY'}
          </span>
        </div>
        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-1">
          Scope: {scopeSummary}
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <div className="px-2.5 mb-1.5 text-[10px] font-mono font-semibold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-500">
              {group.label}
            </div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors ${
                        isActive
                          ? 'bg-slate-900 dark:bg-amber-500/15 text-white dark:text-amber-300 border border-slate-800 dark:border-amber-500/30'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 border border-transparent'
                      }`
                    }
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Sign Out */}
      <div className="p-3 border-t border-slate-200 dark:border-slate-800/90 shrink-0">
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 h-9 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-red-50 dark:hover:bg-red-950/30 hover:text-red-700 dark:hover:text-red-300 hover:border-red-300 dark:hover:border-red-500/40 transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>{t.nav.signOut}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#070B12] text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0C121D] z-30">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/70"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white dark:bg-[#0C121D] border-r border-slate-200 dark:border-slate-800 z-10 flex flex-col">
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-16 border-b border-slate-200 dark:border-slate-800/90 bg-white/95 dark:bg-[#0C121D]/95 backdrop-blur px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 min-w-0">
              <Activity className="w-4 h-4 text-amber-500 shrink-0 hidden sm:block" />
              <span className="text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 truncate">
                {authorityOfficer?.designation || 'Traffic Enforcement Operations'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden md:inline-block text-xs font-mono text-slate-500 dark:text-slate-400">
              {scopeSummary}
            </span>
            <select
              aria-label="Language"
              value={language}
              onChange={(e) => setLanguage(e.target.value as AppLanguage)}
              className="h-8 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121A27] text-xs font-medium text-slate-800 dark:text-slate-200"
            >
              <option value="en">EN</option>
              <option value="hi">हिंदी</option>
              <option value="te">తెలుగు</option>
            </select>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="h-8 w-8 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121A27] flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
