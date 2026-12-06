import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Bot,
  Cpu,
  Download,
  Map as MapIcon,
  Send,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../../context/AppContext';
import { InteractiveMap, MapMarkerPoint } from '../../components/InteractiveMap';
import { getViolationMeta, INDIA_GEOGRAPHY, VIOLATION_CATEGORIES } from '../../shared/indiaGeography';

interface AnalyticsPayload {
  stateAnalytics: { state: string; total: number; verified: number; fines: number }[];
  districtAnalytics: { district: string; state: string; total: number; verified: number }[];
  cityAnalytics: { city: string; state: string; total: number; verified: number; fines: number }[];
  hotspots: {
    id: number;
    state: string;
    district: string;
    city: string;
    locality: string;
    latitude: number;
    longitude: number;
    violationCategory: string;
    reportCount: number;
    riskScore: number;
  }[];
  mapPoints: {
    id: number;
    reportCode: string;
    violationCategory: string;
    violationLabel: string;
    status: string;
    city: string;
    state: string;
    address: string;
    latitude: number;
    longitude: number;
    priorityScore: number;
  }[];
  predictive: {
    available: boolean;
    sampleSize: number;
    confidenceLabel?: string;
    peakWindow?: string;
    highRiskZones?: {
      locality: string;
      state: string;
      estimatedRiskIndex: number;
      dominantViolation: string;
    }[];
    disclaimer: string;
  };
}

interface DashboardAnomalies {
  priorityQueue: {
    id: number;
    reportCode: string;
    violationCategory: string;
    city: string;
    state: string;
    priorityScore: number;
    noPlate: boolean;
    status: string;
  }[];
  anomalies: { id: string; severity: string; title: string; detail: string }[];
}

export const AuthorityAiCenterView: React.FC = () => {
  const { authorityFetch } = useApp();
  const navigate = useNavigate();
  const [analytics, setAnalytics] = useState<AnalyticsPayload | null>(null);
  const [dash, setDash] = useState<DashboardAnomalies | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      authorityFetch<AnalyticsPayload>('/api/authority/analytics'),
      authorityFetch<DashboardAnomalies>('/api/authority/dashboard'),
    ])
      .then(([a, d]) => {
        setAnalytics(a);
        setDash(d);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load AI center.'))
      .finally(() => setLoading(false));
  }, [authorityFetch]);

  if (loading) {
    return <div className="p-6 text-sm text-slate-500">Loading AI Intelligence Center...</div>;
  }
  if (error || !analytics || !dash) {
    return (
      <div className="p-4 rounded-xl border border-red-300 dark:border-red-500/40 bg-red-50 dark:bg-red-950/30 text-sm text-red-700 dark:text-red-300">
        {error || 'AI Intelligence Center unavailable.'}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2.5">
          <Cpu className="w-6 h-6 text-amber-500" />
          <span>AI Intelligence &amp; Triage Center</span>
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Advisory Gemini Vision triage rankings, anomaly detection flags, and statistical risk
          patterns derived from stored jurisdiction evidence.
        </p>
      </div>

      {/* Predictive Patterns Card */}
      <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1420] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-amber-500" />
            <h2 className="font-display font-semibold text-base text-slate-900 dark:text-white">
              Advisory Predictive Risk Patterns
            </h2>
          </div>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
            Sample Size: {analytics.predictive.sampleSize} stored reports
            {analytics.predictive.confidenceLabel ? ` · ${analytics.predictive.confidenceLabel}` : ''}
          </span>
        </div>

        {analytics.predictive.available ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-4 p-4 rounded-xl bg-slate-50 dark:bg-[#070B12] border border-slate-200 dark:border-slate-800">
              <div className="text-xs text-slate-500">Observed Peak Window</div>
              <div className="mt-1 font-mono text-lg font-bold text-amber-600 dark:text-amber-400">
                {analytics.predictive.peakWindow}
              </div>
              <p className="mt-2 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {analytics.predictive.disclaimer}
              </p>
            </div>
            <div className="lg:col-span-8 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070B12] text-slate-500 font-mono uppercase text-[11px]">
                    <th className="py-2.5 px-3">High-Risk Corridor</th>
                    <th className="py-2.5 px-3">State</th>
                    <th className="py-2.5 px-3">Dominant Violation</th>
                    <th className="py-2.5 px-3 text-right">Risk Index</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
                  {(analytics.predictive.highRiskZones || []).map((z) => (
                    <tr key={`${z.locality}-${z.state}`}>
                      <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-white">
                        {z.locality}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400">{z.state}</td>
                      <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">
                        {z.dominantViolation}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums text-rose-600 dark:text-rose-400">
                        {z.estimatedRiskIndex}/100
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="p-4 rounded-lg bg-slate-50 dark:bg-[#070B12] border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
            {analytics.predictive.disclaimer}
          </div>
        )}
      </div>

      {/* Anomaly Review + Priority Triage Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1420] p-5 space-y-3">
          <h2 className="font-display font-semibold text-base text-slate-900 dark:text-white flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-500" />
            <span>Operational Anomaly Flags</span>
          </h2>
          {dash.anomalies.length === 0 ? (
            <p className="text-xs text-slate-500">No active operational anomalies flagged.</p>
          ) : (
            dash.anomalies.map((a) => (
              <div
                key={a.id}
                className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070B12]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900 dark:text-white">
                    {a.title}
                  </span>
                  <span className="text-[10px] font-mono text-amber-600 dark:text-amber-400 font-semibold">
                    {a.severity}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{a.detail}</p>
              </div>
            ))
          )}
        </div>

        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1420] overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 className="font-display font-semibold text-base text-slate-900 dark:text-white">
              Priority Score Rankings
            </h2>
            <button
              type="button"
              onClick={() => navigate('/authority/reports')}
              className="text-xs font-medium text-amber-600 dark:text-amber-400 hover:underline"
            >
              Inspect Queue
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 font-mono uppercase text-[11px]">
                  <th className="py-2.5 px-4">Code</th>
                  <th className="py-2.5 px-4">Violation</th>
                  <th className="py-2.5 px-4">City / State</th>
                  <th className="py-2.5 px-4 text-right">Priority</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
                {dash.priorityQueue.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2.5 px-4 font-mono font-medium text-slate-900 dark:text-white">
                      {r.reportCode}
                    </td>
                    <td className="py-2.5 px-4 text-slate-700 dark:text-slate-300">
                      {getViolationMeta(r.violationCategory).label}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400">
                      {r.city}, {r.state}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono font-bold tabular-nums text-amber-600 dark:text-amber-400">
                      {r.priorityScore}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export const AuthorityHotspotMapView: React.FC = () => {
  const { authorityFetch } = useApp();
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [layer, setLayer] = useState<'hotspots' | 'reports'>('hotspots');
  const [stateFilter, setStateFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');

  useEffect(() => {
    authorityFetch<AnalyticsPayload>('/api/authority/analytics')
      .then(setData)
      .finally(() => setLoading(false));
  }, [authorityFetch]);

  const markers: MapMarkerPoint[] = useMemo(() => {
    if (!data) return [];
    if (layer === 'hotspots') {
      return data.hotspots
        .filter((h) => stateFilter === 'ALL' || h.state === stateFilter)
        .filter((h) => categoryFilter === 'ALL' || h.violationCategory === categoryFilter)
        .map((h) => ({
          id: `hs-${h.id}`,
          label: `${h.locality}, ${h.city}`,
          sublabel: `${getViolationMeta(h.violationCategory).label} · ${h.reportCount} reports`,
          status: h.riskScore >= 85 ? 'ESCALATED' : 'PENDING',
          priorityScore: h.riskScore,
          count: h.reportCount,
          latitude: h.latitude,
          longitude: h.longitude,
        }));
    }
    return data.mapPoints
      .filter((p) => stateFilter === 'ALL' || p.state === stateFilter)
      .filter((p) => categoryFilter === 'ALL' || p.violationCategory === categoryFilter)
      .map((p) => ({
        id: p.id,
        label: `${p.reportCode} · ${p.violationLabel}`,
        sublabel: `${p.address}, ${p.city}`,
        status: p.status,
        priorityScore: p.priorityScore,
        latitude: p.latitude,
        longitude: p.longitude,
      }));
  }, [data, layer, stateFilter, categoryFilter]);

  const mapCenter = useMemo(() => {
    if (stateFilter !== 'ALL' && markers.length > 0) {
      return { lat: markers[0].latitude, lng: markers[0].longitude };
    }
    return { lat: 21.5, lng: 79.0 }; // Geographic center of India showing all states & UTs
  }, [markers, stateFilter]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2.5">
            <MapIcon className="w-6 h-6 text-amber-500" />
            <span>National Traffic Hotspot Map</span>
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Interactive Google Maps &amp; OpenStreetMap geospatial clustering of verified violations
            and recurring hotspots across India.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center p-1 rounded-lg bg-slate-200/80 dark:bg-[#0D1420] border border-slate-300 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setLayer('hotspots')}
              className={`px-3 py-1 rounded text-xs font-medium whitespace-nowrap ${
                layer === 'hotspots'
                  ? 'bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Hotspot Zones
            </button>
            <button
              type="button"
              onClick={() => setLayer('reports')}
              className={`px-3 py-1 rounded text-xs font-medium whitespace-nowrap ${
                layer === 'reports'
                  ? 'bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Individual Reports
            </button>
          </div>
          <select
            aria-label="Filter map by state"
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
            className="h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1420] text-xs"
          >
            <option value="ALL">All States / UTs</option>
            {INDIA_GEOGRAPHY.map((s) => (
              <option key={s.code} value={s.name}>
                {s.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter map by violation category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1420] text-xs"
          >
            <option value="ALL">All Categories</option>
            {VIOLATION_CATEGORIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="h-[460px] rounded-xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
      ) : (
        <InteractiveMap
          center={mapCenter}
          zoom={stateFilter === 'ALL' ? 4 : 10}
          heightClass="h-[460px]"
          mode="hotspots"
          markers={markers}
        />
      )}

      {/* Hotspot Ranking Table */}
      {data && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1420] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
            <h2 className="font-display font-semibold text-sm text-slate-900 dark:text-white">
              Ranked Enforcement Hotspots ({data.hotspots.length})
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 font-mono uppercase text-[11px]">
                  <th className="py-2.5 px-4">Locality &amp; City</th>
                  <th className="py-2.5 px-4">State</th>
                  <th className="py-2.5 px-4">Primary Violation</th>
                  <th className="py-2.5 px-4 text-right">Reports</th>
                  <th className="py-2.5 px-4 text-right">Risk Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
                {data.hotspots.map((h) => (
                  <tr key={h.id}>
                    <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-white">
                      {h.locality}, {h.city}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400">{h.state}</td>
                    <td className="py-2.5 px-4 text-slate-700 dark:text-slate-300">
                      {getViolationMeta(h.violationCategory).label}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">{h.reportCount}</td>
                    <td className="py-2.5 px-4 text-right font-mono font-bold tabular-nums text-amber-600 dark:text-amber-400">
                      {h.riskScore}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export const AuthorityAnalyticsView: React.FC = () => {
  const { authorityFetch, authorityToken } = useApp();
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [tab, setTab] = useState<'state' | 'district' | 'city'>('state');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    authorityFetch<AnalyticsPayload>('/api/authority/analytics')
      .then(setData)
      .finally(() => setLoading(false));
  }, [authorityFetch]);

  const handleCsv = async () => {
    const res = await fetch('/api/authority/export/csv', {
      headers: authorityToken ? { Authorization: `Bearer ${authorityToken}` } : {},
    });
    if (!res.ok) return;
    const csv = await res.text();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'nagararaksha-regional-analytics.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  if (loading || !data) {
    return <div className="p-6 text-sm text-slate-500">Loading national analytics...</div>;
  }

  const chartData =
    tab === 'state'
      ? data.stateAnalytics.map((s) => ({ name: s.state, Total: s.total, Verified: s.verified }))
      : tab === 'district'
      ? data.districtAnalytics.map((d) => ({ name: d.district, Total: d.total, Verified: d.verified }))
      : data.cityAnalytics.map((c) => ({ name: c.city, Total: c.total, Verified: c.verified }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            State, District &amp; City Traffic Analytics
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Comparative cross-jurisdiction violation volume, verification performance, and challan
            issuance.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center p-1 rounded-lg bg-slate-200/80 dark:bg-[#0D1420] border border-slate-300 dark:border-slate-800">
            {(['state', 'district', 'city'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setTab(k)}
                className={`px-3 py-1 rounded text-xs font-medium capitalize ${
                  tab === k
                    ? 'bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {k}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={handleCsv}
            className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1420] text-xs font-medium flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>CSV</span>
          </button>
        </div>
      </div>

      {/* Comparative Chart */}
      <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1420]">
        <h2 className="font-display font-semibold text-base text-slate-900 dark:text-white mb-4 capitalize">
          {tab}-Level Volume vs Verified Enforcement
        </h2>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData.slice(0, 10)}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#94A3B8' }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#94A3B8' }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0D1420',
                  borderColor: '#334155',
                  borderRadius: 8,
                  fontSize: 12,
                  color: '#F8FAFC',
                }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="Total" fill="#F59E0B" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Verified" fill="#22C55E" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Detailed Tabular Comparison */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1420] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 font-mono uppercase text-[11px]">
                <th className="py-3 px-4 capitalize">{tab}</th>
                {tab !== 'state' && <th className="py-3 px-4">State / UT</th>}
                <th className="py-3 px-4 text-right">Total Reports</th>
                <th className="py-3 px-4 text-right">Verified</th>
                <th className="py-3 px-4 text-right">Verification %</th>
                {tab !== 'district' && <th className="py-3 px-4 text-right">Challans</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
              {tab === 'state' &&
                data.stateAnalytics.map((row) => (
                  <tr key={row.state}>
                    <td className="py-3 px-4 font-medium text-slate-900 dark:text-white">{row.state}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{row.total}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                      {row.verified}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {row.total ? Math.round((row.verified / row.total) * 100) : 0}%
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{row.fines}</td>
                  </tr>
                ))}
              {tab === 'district' &&
                data.districtAnalytics.map((row) => (
                  <tr key={`${row.district}-${row.state}`}>
                    <td className="py-3 px-4 font-medium text-slate-900 dark:text-white">{row.district}</td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-400">{row.state}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{row.total}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                      {row.verified}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {row.total ? Math.round((row.verified / row.total) * 100) : 0}%
                    </td>
                  </tr>
                ))}
              {tab === 'city' &&
                data.cityAnalytics.map((row) => (
                  <tr key={`${row.city}-${row.state}`}>
                    <td className="py-3 px-4 font-medium text-slate-900 dark:text-white">{row.city}</td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-400">{row.state}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{row.total}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                      {row.verified}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {row.total ? Math.round((row.verified / row.total) * 100) : 0}%
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{row.fines}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export const AuthorityAssistantView: React.FC = () => {
  const { authorityFetch, language } = useApp();
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<{ role: 'user' | 'assistant'; text: string }[]>([
    {
      role: 'assistant',
      text: 'Welcome to the NAGARARAKSHA Government Intelligence Assistant. Ask operational questions strictly scoped to your authorized jurisdiction data (e.g., hotspot briefing, repeat offenders, pending queue summary).',
    },
  ]);

  const quickPrompts = [
    'Summarize top enforcement hotspots and priority pending cases in my jurisdiction.',
    'List repeat offender vehicles requiring immediate patrol escalation.',
    'Prepare an executive daily traffic enforcement brief in Hindi.',
  ];

  const sendQuestion = async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed) return;
    setMessages((prev) => [...prev, { role: 'user', text: trimmed }]);
    setQuestion('');
    setLoading(true);
    try {
      const res = await authorityFetch<{ answer: string }>('/api/authority/ai/assistant', {
        method: 'POST',
        body: JSON.stringify({ question: trimmed, language }),
      });
      setMessages((prev) => [...prev, { role: 'assistant', text: res.answer }]);
    } catch (err: unknown) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: err instanceof Error ? err.message : 'Intelligence assistant failed to respond.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2.5">
          <Bot className="w-6 h-6 text-amber-500" />
          <span>Government AI Intelligence Assistant</span>
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Powered by Gemini over safe, parameterized, jurisdiction-isolated operational snapshots.
          Never generates raw SQL or accesses out-of-jurisdiction records.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {quickPrompts.map((p) => (
          <button
            key={p}
            type="button"
            disabled={loading}
            onClick={() => sendQuestion(p)}
            className="text-left px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1420] text-xs text-slate-700 dark:text-slate-300 hover:border-amber-500/60 transition-colors flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <span>{p}</span>
          </button>
        ))}
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1420] flex flex-col h-[480px]">
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] rounded-xl px-4 py-3 text-xs leading-relaxed whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 font-medium'
                    : 'bg-slate-100 dark:bg-[#131C2B] text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-800'
                }`}
              >
                {m.text}
              </div>
            </div>
          ))}
          {loading && (
            <div className="text-xs text-slate-500 font-mono">
              Analyzing authorized jurisdiction metrics with Gemini...
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendQuestion(question);
          }}
          className="p-3 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask an operational intelligence query in English, Hindi, or Telugu..."
            className="flex-1 h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B12] text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/40"
          />
          <button
            type="submit"
            disabled={loading || !question.trim()}
            className="h-10 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs flex items-center gap-1.5 disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Ask</span>
          </button>
        </form>
      </div>
    </div>
  );
};
