import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AlertTriangle, X } from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';

// Platform A: Citizen Portal
import { CitizenAuthPage } from './portals/citizen/CitizenAuthPage';
import { CitizenLayout } from './portals/citizen/CitizenLayout';
import { CitizenDashboard } from './portals/citizen/CitizenDashboard';
import { CitizenReportPage } from './portals/citizen/CitizenReportPage';
import {
  CitizenAiAssistantPage,
  CitizenHelpPage,
  CitizenLeaderboardPage,
  CitizenNotificationsPage,
  CitizenProfilePage,
  CitizenReportsListPage,
  CitizenRewardsPage,
} from './portals/citizen/CitizenSecondaryViews';

// Platform B: Government / Commissioner Portal
import { AuthorityLoginPage } from './portals/authority/AuthorityLoginPage';
import { AuthorityLayout } from './portals/authority/AuthorityLayout';
import {
  AuthorityDashboardView,
  AuthorityReportsView,
} from './portals/authority/AuthorityDashboardAndReports';
import {
  AuthorityAiCenterView,
  AuthorityAnalyticsView,
  AuthorityAssistantView,
  AuthorityHotspotMapView,
} from './portals/authority/AuthorityIntelligenceViews';
import {
  AuthorityAdminView,
  AuthorityAuditLogsView,
  AuthorityBansView,
  AuthorityFinesView,
  AuthorityRepeatOffendersView,
  AuthorityRewardApprovalsView,
} from './portals/authority/AuthorityEnforcementAndAdmin';

const RequireCitizenAuth: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const { citizenToken } = useApp();
  if (!citizenToken) {
    return <Navigate to="/citizen/login" replace />;
  }
  return children;
};

const RequireAuthorityAuth: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const { authorityToken } = useApp();
  if (!authorityToken) {
    return <Navigate to="/authority/login" replace />;
  }
  return children;
};

const GoogleMapsQuotaBanner: React.FC = () => {
  const { gmpQuotaExceeded, dismissQuotaBanner } = useApp();
  if (!gmpQuotaExceeded) return null;

  return (
    <div
      role="alert"
      className="sticky top-0 z-[100] bg-amber-500 text-slate-950 px-4 py-2 text-xs font-medium flex items-center justify-between gap-3 border-b border-amber-600"
    >
      <div className="flex items-center gap-2">
        <AlertTriangle className="w-4 h-4 shrink-0" />
        <span>
          Google Maps Platform daily quota reached on the default key. Switch to OpenStreetMap on
          the map control or link a Cloud billing key —{' '}
          <a
            href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
            target="_blank"
            rel="noopener noreferrer"
            className="underline font-bold"
          >
            Resolve quota limits
          </a>
          .
        </span>
      </div>
      <button
        type="button"
        onClick={dismissQuotaBanner}
        aria-label="Dismiss map quota notice"
        className="p-1 rounded hover:bg-amber-600/30"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};

function AppRoutes() {
  return (
    <>
      <GoogleMapsQuotaBanner />
      <Routes>
        {/* Default entry: Platform A Citizen Portal Login */}
        <Route path="/" element={<Navigate to="/citizen/login" replace />} />

        {/* PLATFORM A: CITIZEN PORTAL (citizen.nagararaksha.in) */}
        <Route path="/citizen" element={<Navigate to="/citizen/login" replace />} />
        <Route path="/citizen/login" element={<CitizenAuthPage />} />
        <Route
          path="/citizen/*"
          element={
            <RequireCitizenAuth>
              <CitizenLayout />
            </RequireCitizenAuth>
          }
        >
          <Route path="dashboard" element={<CitizenDashboard />} />
          <Route path="report" element={<CitizenReportPage />} />
          <Route path="reports" element={<CitizenReportsListPage />} />
          <Route path="rewards" element={<CitizenRewardsPage />} />
          <Route path="leaderboard" element={<CitizenLeaderboardPage />} />
          <Route path="notifications" element={<CitizenNotificationsPage />} />
          <Route path="assistant" element={<CitizenAiAssistantPage />} />
          <Route path="profile" element={<CitizenProfilePage />} />
          <Route path="help" element={<CitizenHelpPage />} />
          <Route path="*" element={<Navigate to="/citizen/dashboard" replace />} />
        </Route>

        {/* PLATFORM B: GOVERNMENT / COMMISSIONER PORTAL (authority.nagararaksha.in) */}
        <Route path="/authority" element={<Navigate to="/authority/login" replace />} />
        <Route path="/authority/login" element={<AuthorityLoginPage />} />
        <Route
          path="/authority/*"
          element={
            <RequireAuthorityAuth>
              <AuthorityLayout />
            </RequireAuthorityAuth>
          }
        >
          <Route path="dashboard" element={<AuthorityDashboardView />} />
          <Route path="reports" element={<AuthorityReportsView />} />
          <Route path="plateless" element={<AuthorityReportsView platelessOnly />} />
          <Route path="repeat-offenders" element={<AuthorityRepeatOffendersView />} />
          <Route path="fines" element={<AuthorityFinesView />} />
          <Route path="bans" element={<AuthorityBansView />} />
          <Route path="rewards" element={<AuthorityRewardApprovalsView />} />
          <Route path="audit-logs" element={<AuthorityAuditLogsView />} />
          <Route path="ai-center" element={<AuthorityAiCenterView />} />
          <Route path="hotspots" element={<AuthorityHotspotMapView />} />
          <Route path="analytics" element={<AuthorityAnalyticsView />} />
          <Route path="assistant" element={<AuthorityAssistantView />} />
          <Route path="departments" element={<AuthorityAdminView section="departments" />} />
          <Route path="officers" element={<AuthorityAdminView section="officers" />} />
          <Route path="jurisdictions" element={<AuthorityAdminView section="jurisdictions" />} />
          <Route path="settings" element={<AuthorityAdminView section="settings" />} />
          <Route path="*" element={<Navigate to="/authority/dashboard" replace />} />
        </Route>

        <Route path="*" element={<Navigate to="/citizen/login" replace />} />
      </Routes>
    </>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppRoutes />
    </AppProvider>
  );
}
