import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  FileWarning,
  Languages,
  MapPin,
  Search,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../../context/AppContext';
import { getViolationMeta, INDIA_GEOGRAPHY, VIOLATION_CATEGORIES } from '../../shared/indiaGeography';

interface DashboardData {
  kpis: {
    totalReports: number;
    pendingCount: number;
    verifiedCount: number;
    rejectedCount: number;
    platelessCount: number;
    duplicateCount: number;
    verificationRate: number;
    repeatOffenderCount: number;
    challansCount: number;
    totalFinesInr: number;
  };
  priorityQueue: ReportItem[];
  categoryBreakdown: { code: string; label: string; count: number }[];
  topCities: { city: string; state: string; total: number; verified: number }[];
  anomalies: { id: string; severity: string; title: string; detail: string }[];
}

export interface ReportItem {
  id: number;
  reportCode: string;
  citizenId: number;
  vehicleNumber: string | null;
  noPlate: boolean;
  violationCategory: string;
  status: string;
  state: string;
  district: string;
  city: string;
  locality: string | null;
  address: string;
  latitude: number;
  longitude: number;
  notes: string | null;
  priorityScore: number;
  duplicateGroupId: string | null;
  fineIssued: boolean;
  rejectionReason: string | null;
  reviewNote: string | null;
  createdAt: string;
  citizenSummary?: {
    id: number;
    fullName: string;
    strikeCount: number;
    isBanned: boolean;
  } | null;
  media?: {
    id: number;
    fileName: string;
    mediaType: string;
    mimeType: string;
    signedUrl: string;
  }[];
  aiAnalysis?: {
    detectedPlate: string | null;
    plateConfidence: number | null;
    suggestedViolation: string | null;
    violationConfidence: number | null;
    evidenceQualityScore: number | null;
    authenticityFlag: string | null;
    neutralSummary: string | null;
  } | null;
}

const STATUS_STYLE: Record<string, string> = {
  VERIFIED: 'text-emerald-700 dark:text-emerald-400',
  PENDING: 'text-amber-700 dark:text-amber-400',
  UNDER_REVIEW: 'text-sky-700 dark:text-sky-400',
  REJECTED: 'text-red-700 dark:text-red-400',
  NEEDS_EVIDENCE: 'text-orange-700 dark:text-orange-400',
  DUPLICATE: 'text-slate-600 dark:text-slate-400',
  ESCALATED: 'text-rose-700 dark:text-rose-400',
};

export const AuthorityDashboardView: React.FC = () => {
  const { authorityFetch } = useApp();
  const navigate = useNavigate();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    authorityFetch<DashboardData>('/api/authority/dashboard')
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load dashboard.'))
      .finally(() => setLoading(false));
  }, [authorityFetch]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-64 rounded bg-slate-200 dark:bg-slate-800 animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-4 rounded-xl border border-red-300 dark:border-red-500/40 bg-red-50 dark:bg-red-950/30 text-sm text-red-800 dark:text-red-200">
        {error || 'Dashboard data unavailable.'}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Commissioner Operations Dashboard
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Live jurisdiction-isolated traffic enforcement metrics and AI-ranked review queue.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/authority/reports"
            className="h-9 px-3.5 rounded-lg bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 text-xs font-semibold flex items-center gap-1.5 hover:opacity-90 whitespace-nowrap"
          >
            <span>Open Review Queue</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
          <Link
            to="/authority/hotspots"
            className="h-9 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121A27] text-slate-800 dark:text-slate-200 text-xs font-medium flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <span>Hotspot Map</span>
          </Link>
        </div>
      </div>

      {/* Primary KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1420]">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Pending Triage Queue
          </div>
          <div className="mt-2 font-mono text-3xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
            {data.kpis.pendingCount}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {data.kpis.totalReports} total reports · {data.kpis.platelessCount} plate-less
          </div>
        </div>

        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1420]">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Verified Enforcement Rate
          </div>
          <div className="mt-2 font-mono text-3xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {data.kpis.verificationRate}%
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {data.kpis.verifiedCount} verified · {data.kpis.rejectedCount} rejected
          </div>
        </div>

        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1420]">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Active Challans Issued
          </div>
          <div className="mt-2 font-mono text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
            ₹{data.kpis.totalFinesInr.toLocaleString('en-IN')}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {data.kpis.challansCount} e-challans recorded
          </div>
        </div>

        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1420]">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Repeat Offender Vehicles
          </div>
          <div className="mt-2 font-mono text-3xl font-bold tabular-nums text-rose-600 dark:text-rose-400">
            {data.kpis.repeatOffenderCount}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {data.kpis.duplicateCount} grouped duplicate submissions
          </div>
        </div>
      </div>

      {/* Operational Anomaly Alerts */}
      {data.anomalies.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {data.anomalies.map((a) => (
            <div
              key={a.id}
              className="p-4 rounded-xl border border-amber-300/70 dark:border-amber-500/30 bg-amber-50/70 dark:bg-amber-950/20"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-amber-900 dark:text-amber-300">
                  {a.title}
                </span>
                <span className="text-[10px] font-mono font-semibold text-amber-700 dark:text-amber-400">
                  {a.severity}
                </span>
              </div>
              <p className="mt-1 text-xs text-amber-900/80 dark:text-amber-200/80 leading-relaxed">
                {a.detail}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Priority Queue + Violation Chart */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1420] overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div>
              <h2 className="font-display font-semibold text-base text-slate-900 dark:text-white">
                AI-Ranked Priority Triage Queue
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Sorted by safety severity, emergency obstruction, and evidence quality
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/authority/reports')}
              className="text-xs font-medium text-amber-600 dark:text-amber-400 hover:underline"
            >
              View All
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-mono uppercase text-[11px]">
                  <th className="py-3 px-4">Code</th>
                  <th className="py-3 px-4">Violation</th>
                  <th className="py-3 px-4">Location</th>
                  <th className="py-3 px-4 text-right">Priority</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
                {data.priorityQueue.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500 dark:text-slate-400">
                      No pending reports in your jurisdiction queue.
                    </td>
                  </tr>
                ) : (
                  data.priorityQueue.map((rep) => (
                    <tr
                      key={rep.id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 px-4 font-mono font-medium text-slate-900 dark:text-white whitespace-nowrap">
                        {rep.reportCode}
                        {rep.noPlate && (
                          <span className="ml-1.5 text-[10px] text-rose-600 dark:text-rose-400">
                            NO PLATE
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-700 dark:text-slate-300">
                        {getViolationMeta(rep.violationCategory).label}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-400">
                        {rep.city}, {rep.state}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-amber-600 dark:text-amber-400">
                        {rep.priorityScore}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => navigate(`/authority/reports?review=${rep.id}`)}
                          className="text-xs font-semibold text-slate-900 dark:text-amber-400 hover:underline"
                        >
                          Review
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="xl:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1420] p-5">
          <h2 className="font-display font-semibold text-base text-slate-900 dark:text-white">
            Violation Category Volume
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Distribution across authorized jurisdiction records
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.categoryBreakdown.slice(0, 6)}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 10, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#94A3B8' }} />
                <YAxis
                  type="category"
                  dataKey="label"
                  width={130}
                  tick={{ fontSize: 11, fill: '#94A3B8' }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0D1420',
                    borderColor: '#334155',
                    borderRadius: 8,
                    fontSize: 12,
                    color: '#F8FAFC',
                  }}
                />
                <Bar dataKey="count" fill="#F59E0B" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Top Cities Breakdown */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1420] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="font-display font-semibold text-base text-slate-900 dark:text-white">
            Active Municipal Jurisdictions
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-mono uppercase text-[11px]">
                <th className="py-3 px-4">City / Municipality</th>
                <th className="py-3 px-4">State / UT</th>
                <th className="py-3 px-4 text-right">Reports</th>
                <th className="py-3 px-4 text-right">Verified</th>
                <th className="py-3 px-4 text-right">Verification Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
              {data.topCities.map((c) => {
                const pct = c.total ? Math.round((c.verified / c.total) * 100) : 0;
                return (
                  <tr key={`${c.city}-${c.state}`}>
                    <td className="py-3 px-4 font-medium text-slate-900 dark:text-white">{c.city}</td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-400">{c.state}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{c.total}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                      {c.verified}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{pct}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export const AuthorityReportsView: React.FC<{ platelessOnly?: boolean }> = ({
  platelessOnly = false,
}) => {
  const { authorityFetch, authorityToken } = useApp();
  const [reportsList, setReportsList] = useState<ReportItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [smartQuery, setSmartQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [stateFilter, setStateFilter] = useState('ALL');

  // Review modal state
  const [selected, setSelected] = useState<ReportItem | null>(null);
  const [actionNote, setActionNote] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [issueStrike, setIssueStrike] = useState(false);
  const [customFineInr, setCustomFineInr] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Translation state
  const [translating, setTranslating] = useState(false);
  const [translation, setTranslation] = useState<{
    originalText: string;
    translatedText: string;
    targetLanguage: string;
  } | null>(null);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (platelessOnly) params.set('noPlate', 'true');
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      if (categoryFilter !== 'ALL') params.set('category', categoryFilter);
      if (stateFilter !== 'ALL') params.set('state', stateFilter);
      if (smartQuery.trim()) params.set('q', smartQuery.trim());

      const res = await authorityFetch<{ reports: ReportItem[] }>(
        `/api/authority/reports?${params.toString()}`
      );
      setReportsList(res.reports);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load reports.');
    } finally {
      setLoading(false);
    }
  }, [authorityFetch, platelessOnly, statusFilter, categoryFilter, stateFilter, smartQuery]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const openReview = (rep: ReportItem) => {
    setSelected(rep);
    setActionNote(rep.reviewNote || '');
    setRejectionReason(rep.rejectionReason || '');
    setIssueStrike(false);
    setCustomFineInr(String(getViolationMeta(rep.violationCategory).defaultFineInr));
    setTranslation(null);
    setFeedback(null);
  };

  const handleAction = async (
    action: 'VERIFY' | 'ISSUE_FINE' | 'REJECT' | 'REQUEST_EVIDENCE' | 'MARK_DUPLICATE' | 'ESCALATE'
  ) => {
    if (!selected) return;
    setSubmitting(true);
    setFeedback(null);
    setError(null);
    try {
      const res = await authorityFetch<{
        report: ReportItem;
        fine?: { challanNumber: string; amountInr: number } | null;
        pointsCredited?: number;
        banTriggered?: boolean;
      }>(`/api/authority/reports/${selected.id}/action`, {
        method: 'POST',
        body: JSON.stringify({
          action,
          note: actionNote,
          rejectionReason: action === 'REJECT' ? rejectionReason : undefined,
          issueFine: action === 'ISSUE_FINE',
          issueStrike: action === 'REJECT' ? issueStrike : false,
          strikeReason: action === 'REJECT' && issueStrike ? rejectionReason : undefined,
          customFineInr: action === 'ISSUE_FINE' ? Number(customFineInr) : undefined,
        }),
      });

      const msgs = [`Report ${selected.reportCode} updated to ${res.report.status}.`];
      if (res.fine) msgs.push(`Challan ${res.fine.challanNumber} issued (₹${res.fine.amountInr}).`);
      if (res.pointsCredited) msgs.push(`+${res.pointsCredited} citizen points credited.`);
      if (res.banTriggered) msgs.push('3-strike threshold reached: 7-day suspension triggered.');
      setFeedback(msgs.join(' '));

      await loadReports();
      setSelected((prev) =>
        prev
          ? {
              ...prev,
              ...res.report,
            }
          : null
      );
    } catch (err: unknown) {
      setFeedback(err instanceof Error ? err.message : 'Enforcement action failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTranslate = async (targetLanguage: 'en' | 'hi' | 'te') => {
    if (!selected) return;
    setTranslating(true);
    try {
      const res = await authorityFetch<{
        originalText: string;
        translatedText: string;
        targetLanguage: string;
      }>(`/api/authority/reports/${selected.id}/translate`, {
        method: 'POST',
        body: JSON.stringify({ targetLanguage }),
      });
      setTranslation(res);
    } catch (err: unknown) {
      setFeedback(err instanceof Error ? err.message : 'Translation unavailable.');
    } finally {
      setTranslating(false);
    }
  };

  const handleExportCsv = async () => {
    try {
      const res = await fetch('/api/authority/export/csv', {
        headers: authorityToken ? { Authorization: `Bearer ${authorityToken}` } : {},
      });
      if (!res.ok) throw new Error('CSV export failed.');
      const csv = await res.text();
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'nagararaksha-enforcement-report.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'CSV export failed.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {platelessOnly ? 'Plate-less Vehicle Incidents' : 'Incoming Violation Reports'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            {platelessOnly
              ? 'Vehicles reported without visible registration plates requiring manual field verification.'
              : 'Smart natural-language search, AI advisory review, and human-in-the-loop enforcement.'}
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          className="h-9 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121A27] text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 whitespace-nowrap self-start sm:self-auto"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export Safe CSV</span>
        </button>
      </div>

      {/* Search & Filter Bar */}
      <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1420] grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-5 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            value={smartQuery}
            onChange={(e) => setSmartQuery(e.target.value)}
            placeholder='Smart search: e.g. "pending footpath Mumbai" or plate "TS09..."'
            className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B12] text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/40"
          />
        </div>
        <div className="md:col-span-2">
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full h-10 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B12] text-xs text-slate-900 dark:text-white"
          >
            <option value="ALL">All Statuses</option>
            <option value="PENDING">Pending</option>
            <option value="UNDER_REVIEW">Under Review</option>
            <option value="VERIFIED">Verified</option>
            <option value="REJECTED">Rejected</option>
            <option value="NEEDS_EVIDENCE">Needs Evidence</option>
            <option value="ESCALATED">Escalated</option>
            <option value="DUPLICATE">Duplicate</option>
          </select>
        </div>
        <div className="md:col-span-3">
          <select
            aria-label="Filter by violation category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-full h-10 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B12] text-xs text-slate-900 dark:text-white"
          >
            <option value="ALL">All Violation Categories</option>
            {VIOLATION_CATEGORIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
        <div className="md:col-span-2">
          <select
            aria-label="Filter by state"
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
            className="w-full h-10 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B12] text-xs text-slate-900 dark:text-white"
          >
            <option value="ALL">All States / UTs</option>
            {INDIA_GEOGRAPHY.map((s) => (
              <option key={s.code} value={s.name}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg border border-red-300 dark:border-red-500/40 bg-red-50 dark:bg-red-950/30 text-xs text-red-800 dark:text-red-200">
          {error}
        </div>
      )}

      {/* Reports Data Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1420] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-mono uppercase text-[11px]">
                <th className="py-3 px-4">Report</th>
                <th className="py-3 px-4">Vehicle Plate</th>
                <th className="py-3 px-4">Violation</th>
                <th className="py-3 px-4">Jurisdiction</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Priority</th>
                <th className="py-3 px-4 text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    Loading jurisdiction reports...
                  </td>
                </tr>
              ) : reportsList.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    No matching reports found for current filters.
                  </td>
                </tr>
              ) : (
                reportsList.map((rep) => (
                  <tr
                    key={rep.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-mono font-semibold text-slate-900 dark:text-white">
                        {rep.reportCode}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {new Date(rep.createdAt).toLocaleDateString('en-IN')}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono whitespace-nowrap">
                      {rep.noPlate ? (
                        <span className="text-rose-600 dark:text-rose-400 font-semibold flex items-center gap-1">
                          <FileWarning className="w-3.5 h-3.5" />
                          PLATE-LESS
                        </span>
                      ) : (
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {rep.vehicleNumber || '—'}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-800 dark:text-slate-200">
                        {getViolationMeta(rep.violationCategory).label}
                      </div>
                      {rep.duplicateGroupId && (
                        <div className="text-[10px] text-amber-600 dark:text-amber-400 font-mono">
                          Duplicate Group: {rep.duplicateGroupId}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-400">
                      <div>
                        {rep.city}, {rep.state}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate max-w-[200px]">
                        {rep.locality || rep.address}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className={`font-mono font-semibold text-[11px] ${STATUS_STYLE[rep.status] || ''}`}>
                        {rep.status}
                      </span>
                      {rep.fineIssued && (
                        <div className="text-[10px] text-emerald-600 dark:text-emerald-400">
                          Challan Issued
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-amber-600 dark:text-amber-400">
                      {rep.priorityScore}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => openReview(rep)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 dark:bg-amber-500/15 border border-slate-800 dark:border-amber-500/30 text-white dark:text-amber-300 font-medium text-xs hover:opacity-90"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Review</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detailed Report Review Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1420] shadow-2xl">
            <div className="sticky top-0 z-10 px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1420] flex items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2.5">
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    Case Review · {selected.reportCode}
                  </h2>
                  <span
                    className={`font-mono text-xs font-semibold ${STATUS_STYLE[selected.status] || ''}`}
                  >
                    {selected.status}
                  </span>
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-2">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>
                    {selected.address} ({selected.city}, {selected.state}) · GPS{' '}
                    {selected.latitude.toFixed(4)}, {selected.longitude.toFixed(4)}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close review modal"
                className="p-2 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              {feedback && (
                <div className="p-3.5 rounded-lg border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-950/30 text-xs text-amber-900 dark:text-amber-200">
                  {feedback}
                </div>
              )}

              {/* Evidence & AI Analysis Split */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="space-y-3">
                  <div className="text-xs font-mono uppercase tracking-wider text-slate-500">
                    Evidence Media (EXIF Stripped · Signed Access)
                  </div>
                  {selected.media && selected.media.length > 0 ? (
                    <div className="grid grid-cols-1 gap-3">
                      {selected.media.map((m) =>
                        m.mediaType === 'VIDEO' ? (
                          <video
                            key={m.id}
                            controls
                            src={m.signedUrl}
                            className="w-full rounded-xl border border-slate-200 dark:border-slate-800 max-h-64 bg-black"
                          />
                        ) : (
                          <img
                            key={m.id}
                            src={m.signedUrl}
                            alt={m.fileName}
                            className="w-full h-56 object-cover rounded-xl border border-slate-200 dark:border-slate-800"
                          />
                        )
                      )}
                    </div>
                  ) : (
                    <div className="h-40 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center text-xs text-slate-500">
                      No media files attached.
                    </div>
                  )}

                  <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070B12] text-xs space-y-1.5">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Vehicle Registration</span>
                      <span className="font-mono font-semibold text-slate-900 dark:text-white">
                        {selected.noPlate ? 'PLATE-LESS VEHICLE' : selected.vehicleNumber || '—'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Violation Category</span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {getViolationMeta(selected.violationCategory).label}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Legal Section</span>
                      <span className="font-mono text-slate-700 dark:text-slate-300">
                        {getViolationMeta(selected.violationCategory).legalSection}
                      </span>
                    </div>
                    {selected.citizenSummary && (
                      <div className="flex justify-between">
                        <span className="text-slate-500">Reporter Record</span>
                        <span className="text-slate-700 dark:text-slate-300">
                          {selected.citizenSummary.fullName} · {selected.citizenSummary.strikeCount}{' '}
                          strikes
                        </span>
                      </div>
                    )}
                    {selected.notes && (
                      <div className="pt-1.5 border-t border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300">
                        Citizen Note: {selected.notes}
                      </div>
                    )}
                  </div>
                </div>

                {/* AI Advisory + Multilingual Translation */}
                <div className="space-y-4">
                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070B12] space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono uppercase tracking-wider text-amber-600 dark:text-amber-400">
                        Gemini AI Advisory Summary
                      </span>
                      <span className="text-[11px] font-mono text-slate-500">
                        Human Review Required
                      </span>
                    </div>

                    {selected.aiAnalysis ? (
                      <div className="space-y-2 text-xs">
                        <div className="grid grid-cols-2 gap-2">
                          <div className="p-2.5 rounded-lg bg-white dark:bg-[#0D1420] border border-slate-200 dark:border-slate-800">
                            <div className="text-[10px] text-slate-500">AI Plate Read</div>
                            <div className="font-mono font-semibold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                              {selected.aiAnalysis.detectedPlate || 'Not detected'}
                              {selected.aiAnalysis.plateConfidence != null &&
                                ` (${
                                  selected.aiAnalysis.plateConfidence <= 1
                                    ? Math.round(selected.aiAnalysis.plateConfidence * 100)
                                    : Math.round(selected.aiAnalysis.plateConfidence)
                                }%)`}
                            </div>
                          </div>
                          <div className="p-2.5 rounded-lg bg-white dark:bg-[#0D1420] border border-slate-200 dark:border-slate-800">
                            <div className="text-[10px] text-slate-500">Quality &amp; Integrity</div>
                            <div className="font-mono font-semibold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                              {selected.aiAnalysis.evidenceQualityScore ?? '—'}/100 ·{' '}
                              {selected.aiAnalysis.authenticityFlag || 'CLEAR'}
                            </div>
                          </div>
                        </div>
                        <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                          {selected.aiAnalysis.neutralSummary || 'No AI narrative summary recorded.'}
                        </p>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500">
                        No automated Gemini analysis stored for this report.
                      </p>
                    )}

                    {/* Multilingual Document Translation */}
                    <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                          <Languages className="w-3.5 h-3.5 text-amber-500" />
                          Translate Case Brief
                        </span>
                        <div className="flex items-center gap-1">
                          {(['en', 'hi', 'te'] as const).map((lang) => (
                            <button
                              key={lang}
                              type="button"
                              disabled={translating}
                              onClick={() => handleTranslate(lang)}
                              className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 text-[11px] font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              {lang === 'en' ? 'English' : lang === 'hi' ? 'हिंदी' : 'తెలుగు'}
                            </button>
                          ))}
                        </div>
                      </div>
                      {translation && (
                        <div className="p-2.5 rounded-lg bg-white dark:bg-[#0D1420] border border-slate-200 dark:border-slate-800 text-xs space-y-1.5">
                          <div className="text-[10px] font-mono uppercase text-amber-600 dark:text-amber-400">
                            Translated ({translation.targetLanguage.toUpperCase()})
                          </div>
                          <p className="text-slate-800 dark:text-slate-200 leading-relaxed">
                            {translation.translatedText}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Officer Decision Form */}
                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090F1A] space-y-3">
                    <div className="text-xs font-mono uppercase tracking-wider text-slate-500">
                      Officer Enforcement Action
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                          Challan Fine Amount (INR)
                        </label>
                        <input
                          type="number"
                          min={100}
                          value={customFineInr}
                          onChange={(e) => setCustomFineInr(e.target.value)}
                          className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070B12] text-xs font-mono tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                          Officer Review Note
                        </label>
                        <input
                          type="text"
                          value={actionNote}
                          onChange={(e) => setActionNote(e.target.value)}
                          placeholder="Verification note or evidence request"
                          className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070B12] text-xs"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => handleAction('VERIFY')}
                        className="h-9 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Verify Report
                      </button>
                      <button
                        type="button"
                        disabled={submitting || selected.noPlate}
                        onClick={() => handleAction('ISSUE_FINE')}
                        className="h-9 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold flex items-center gap-1.5 disabled:opacity-40"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Verify &amp; Issue Challan
                      </button>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => handleAction('REQUEST_EVIDENCE')}
                        className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
                      >
                        Request Evidence
                      </button>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => handleAction('MARK_DUPLICATE')}
                        className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 disabled:opacity-50"
                      >
                        <Copy className="w-3 h-3" />
                        Duplicate
                      </button>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => handleAction('ESCALATE')}
                        className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 disabled:opacity-50"
                      >
                        <AlertTriangle className="w-3 h-3 text-amber-500" />
                        Escalate
                      </button>
                    </div>

                    {/* Rejection + Optional Abuse Strike */}
                    <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                      <label className="block text-[11px] font-medium text-red-700 dark:text-red-400">
                        Rejection Reason (Mandatory to Reject)
                      </label>
                      <input
                        type="text"
                        value={rejectionReason}
                        onChange={(e) => setRejectionReason(e.target.value)}
                        placeholder="e.g., No clear violation signage visible / blurry unverified capture"
                        className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070B12] text-xs"
                      />
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={issueStrike}
                            onChange={(e) => setIssueStrike(e.target.checked)}
                            className="rounded border-slate-400"
                          />
                          <span>Record abuse strike (3 strikes = 7-day ban)</span>
                        </label>
                        <button
                          type="button"
                          disabled={submitting || rejectionReason.trim().length < 4}
                          onClick={() => handleAction('REJECT')}
                          className="h-9 px-3.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-40"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Reject Report</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
