import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Camera, ArrowRight, Award, Flame } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getViolationMeta } from '../../shared/indiaGeography';

interface DashboardData {
  kpis: {
    totalReports: number;
    verifiedReports: number;
    pendingReports: number;
    rejectedReports: number;
    finesResulted: number;
    points: number;
    streakDays: number;
    leaderboardRank: number;
    totalCitizens: number;
  };
  badges: { id: string; title: string; unlocked: boolean; requirement: string }[];
  weeklyActivity: { day: string; reports: number; verified: number }[];
  recentReports: {
    id: number;
    reportCode: string;
    violationCategory: string;
    city: string;
    state: string;
    status: string;
    createdAt: string;
  }[];
  publicNationalStats: {
    totalReportsNationwide: number;
    verifiedNationwide: number;
    challansIssuedNationwide: number;
    activeStatesCount: number;
  };
}

export const CitizenDashboard: React.FC = () => {
  const { citizenFetch, t, citizenUser, setCitizenSession, citizenToken } = useApp();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    citizenFetch<DashboardData & { user?: typeof citizenUser }>('/api/citizen/dashboard')
      .then((res) => {
        if (!active) return;
        setData(res);
        if (res.user && citizenToken) {
          setCitizenSession(citizenToken, res.user);
        }
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load dashboard');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [citizenFetch]);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-32 rounded-2xl bg-slate-200 dark:bg-[#141A23]" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 rounded-xl bg-slate-200 dark:bg-[#141A23]" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-6 rounded-2xl bg-red-500/10 border border-red-500/30 text-sm text-red-600 dark:text-red-400">
        {error || 'Dashboard data unavailable.'}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Primary Focal Action Header */}
      <section className="rounded-2xl bg-white dark:bg-[#141A23] border border-slate-200 dark:border-slate-800 p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <p className="text-xs font-medium text-amber-600 dark:text-amber-400">
            {citizenUser?.city}, {citizenUser?.state} · Rank #{data.kpis.leaderboardRank} of {data.kpis.totalCitizens}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1">
            Welcome back, {citizenUser?.fullName}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5 max-w-xl">
            Every verified violation report earns +15 civic points (+5 bonus when a challan is recorded) and helps keep footpaths and fire lanes clear.
          </p>
        </div>

        <Link
          to="/citizen/report"
          className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors whitespace-nowrap shrink-0"
        >
          <Camera className="w-4 h-4" />
          <span>{t.dashboard.quickReportCta}</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </section>

      {/* KPI Metric Strip (Tabular Numerals) */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {[
          { label: t.dashboard.totalReports, val: data.kpis.totalReports, tone: 'text-slate-900 dark:text-white' },
          { label: t.dashboard.verified, val: data.kpis.verifiedReports, tone: 'text-emerald-600 dark:text-emerald-400' },
          { label: t.dashboard.pending, val: data.kpis.pendingReports, tone: 'text-amber-600 dark:text-amber-400' },
          { label: t.dashboard.rejected, val: data.kpis.rejectedReports, tone: 'text-red-600 dark:text-red-400' },
          { label: t.dashboard.points, val: `${data.kpis.points} pts`, tone: 'text-amber-600 dark:text-amber-400' },
          { label: t.dashboard.streak, val: `${data.kpis.streakDays}d`, tone: 'text-slate-900 dark:text-white' },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="p-4 rounded-xl bg-white dark:bg-[#141A23] border border-slate-200 dark:border-slate-800"
          >
            <div className="text-xs text-slate-500 dark:text-slate-400">{kpi.label}</div>
            <div className={`font-mono text-2xl font-semibold tabular-nums mt-1.5 ${kpi.tone}`}>
              {kpi.val}
            </div>
          </div>
        ))}
      </section>

      {/* Weekly Activity & Badges Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#141A23] border border-slate-200 dark:border-slate-800 p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-lg font-bold">{t.dashboard.weeklyActivity}</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Submitted vs. verified reports over the last 7 days
              </p>
            </div>
            <span className="text-xs font-mono text-slate-500 tabular-nums">
              {data.kpis.finesResulted} challans resulted
            </span>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.weeklyActivity}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                <XAxis dataKey="day" stroke="#94a3b8" fontSize={12} />
                <YAxis allowDecimals={false} stroke="#94a3b8" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#141A23',
                    borderColor: '#334155',
                    borderRadius: '10px',
                    color: '#F8FAFC',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="reports" name="Submitted" fill="#F59E0B" radius={[6, 6, 0, 0]} />
                <Bar dataKey="verified" name="Verified" fill="#22C55E" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#141A23] border border-slate-200 dark:border-slate-800 p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-lg font-bold">{t.dashboard.badges}</h2>
              <div className="inline-flex items-center gap-1 text-xs font-mono text-amber-500">
                <Flame className="w-3.5 h-3.5" />
                <span>{data.kpis.streakDays}/7 streak</span>
              </div>
            </div>
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {data.badges.map((b) => (
                <div key={b.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-medium flex items-center gap-2">
                      <Award
                        className={`w-4 h-4 ${
                          b.unlocked ? 'text-amber-500' : 'text-slate-400 dark:text-slate-600'
                        }`}
                      />
                      <span className={b.unlocked ? '' : 'text-slate-500'}>{b.title}</span>
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">{b.requirement}</div>
                  </div>
                  <span
                    className={`text-xs font-medium ${
                      b.unlocked ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'
                    }`}
                  >
                    {b.unlocked ? 'Unlocked' : 'Locked'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <Link
            to="/citizen/rewards"
            className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-amber-600 dark:text-amber-400 hover:underline"
          >
            <span>Explore funded civic rewards</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </section>

      {/* Recent Submissions & National Impact */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 rounded-2xl bg-white dark:bg-[#141A23] border border-slate-200 dark:border-slate-800 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg font-bold">{t.dashboard.recentHistory}</h2>
            <Link to="/citizen/reports" className="text-xs font-medium text-amber-600 dark:text-amber-400 hover:underline">
              View all
            </Link>
          </div>
          {data.recentReports.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                You have not submitted any traffic violation reports yet.
              </p>
              <Link
                to="/citizen/report"
                className="mt-3 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500 text-slate-950 text-xs font-semibold"
              >
                Submit your first report
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                    <th className="pb-2.5 font-medium">Report Code</th>
                    <th className="pb-2.5 font-medium">Violation</th>
                    <th className="pb-2.5 font-medium">Location</th>
                    <th className="pb-2.5 font-medium text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {data.recentReports.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-3 font-mono text-xs">{r.reportCode}</td>
                      <td className="py-3 text-xs font-medium">{getViolationMeta(r.violationCategory).label}</td>
                      <td className="py-3 text-xs text-slate-500 dark:text-slate-400">
                        {r.city}, {r.state}
                      </td>
                      <td className="py-3 text-xs text-right font-medium">
                        <span
                          className={
                            r.status === 'VERIFIED'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : r.status === 'REJECTED'
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-amber-600 dark:text-amber-400'
                          }
                        >
                          {r.status.replace(/_/g, ' ')}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="lg:col-span-4 rounded-2xl bg-white dark:bg-[#141A23] border border-slate-200 dark:border-slate-800 p-6 space-y-4">
          <h2 className="font-display text-lg font-bold">{t.dashboard.nationalImpact}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Aggregated, anonymized nationwide totals across India. Zero personally identifiable or plate data exposed publicly.
          </p>
          <div className="space-y-3 pt-2 divide-y divide-slate-200 dark:divide-slate-800">
            <div className="pt-2 flex justify-between text-sm">
              <span className="text-slate-500 dark:text-slate-400">Total Reports Logged</span>
              <span className="font-mono font-semibold tabular-nums">
                {data.publicNationalStats.totalReportsNationwide}
              </span>
            </div>
            <div className="pt-3 flex justify-between text-sm">
              <span className="text-slate-500 dark:text-slate-400">Verified Violations</span>
              <span className="font-mono font-semibold text-emerald-500 tabular-nums">
                {data.publicNationalStats.verifiedNationwide}
              </span>
            </div>
            <div className="pt-3 flex justify-between text-sm">
              <span className="text-slate-500 dark:text-slate-400">e-Challans Recorded</span>
              <span className="font-mono font-semibold text-amber-500 tabular-nums">
                {data.publicNationalStats.challansIssuedNationwide}
              </span>
            </div>
            <div className="pt-3 flex justify-between text-sm">
              <span className="text-slate-500 dark:text-slate-400">Active States &amp; UTs</span>
              <span className="font-mono font-semibold tabular-nums">
                {data.publicNationalStats.activeStatesCount} / 36
              </span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
