import React, { useEffect, useState } from 'react';
import { Send, CheckCircle2, AlertCircle, Bell, Award, ShieldCheck } from 'lucide-react';
import { useApp, CitizenUser } from '../../context/AppContext';
import { getViolationMeta, INDIA_GEOGRAPHY } from '../../shared/indiaGeography';
import { AppLanguage } from '../../i18n/translations';

// 1. Citizen My Reports View
export const CitizenReportsListPage: React.FC = () => {
  const { citizenFetch } = useApp();
  const [reports, setReports] = useState<
    Array<{
      id: number;
      reportCode: string;
      vehicleNumber: string | null;
      noPlate: boolean;
      violationCategory: string;
      city: string;
      state: string;
      address: string;
      status: string;
      fineIssued: boolean;
      rejectionReason: string | null;
      reviewNote: string | null;
      createdAt: string;
      media: { id: number; signedUrl: string; mediaType: string; fileName: string }[];
      aiAnalysis: { evidenceQualityScore: number; neutralSummary: string | null } | null;
    }>
  >([]);
  const [filter, setFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    citizenFetch<{ reports: typeof reports }>('/api/citizen/reports')
      .then((d) => setReports(d.reports))
      .finally(() => setLoading(false));
  }, [citizenFetch]);

  const filtered = filter === 'ALL' ? reports : reports.filter((r) => r.status === filter);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">My Submitted Reports</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Track real-time verification status, challan outcomes, and officer feedback.
          </p>
        </div>
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-[#141A23] border border-slate-200 dark:border-slate-800">
          {['ALL', 'PENDING', 'VERIFIED', 'REJECTED', 'NEEDS_EVIDENCE'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                filter === st
                  ? 'bg-amber-500 text-slate-950 font-semibold'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {st.replace(/_/g, ' ')}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="text-sm text-slate-500">Loading your reports...</div>
      ) : filtered.length === 0 ? (
        <div className="p-8 rounded-2xl bg-white dark:bg-[#141A23] border border-slate-200 dark:border-slate-800 text-center text-sm text-slate-500">
          No reports matching this status filter.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((rep) => (
            <article
              key={rep.id}
              className="rounded-2xl bg-white dark:bg-[#141A23] border border-slate-200 dark:border-slate-800 p-5 flex flex-col md:flex-row gap-5"
            >
              {rep.media[0] && rep.media[0].mediaType === 'IMAGE' && (
                <img
                  src={rep.media[0].signedUrl}
                  alt={rep.reportCode}
                  referrerPolicy="no-referrer"
                  className="w-full md:w-44 h-32 object-cover rounded-xl border border-slate-200 dark:border-slate-800 shrink-0"
                />
              )}
              <div className="flex-1 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                    {rep.reportCode} · {new Date(rep.createdAt).toLocaleString('en-IN')}
                  </div>
                  <div className="text-xs font-semibold">
                    <span
                      className={
                        rep.status === 'VERIFIED'
                          ? 'text-emerald-500'
                          : rep.status === 'REJECTED'
                          ? 'text-red-500'
                          : 'text-amber-500'
                      }
                    >
                      {rep.status.replace(/_/g, ' ')}
                    </span>
                    {rep.fineIssued && <span className="text-emerald-500"> · e-Challan Recorded</span>}
                  </div>
                </div>

                <h3 className="font-display text-lg font-bold">
                  {getViolationMeta(rep.violationCategory).label}
                </h3>
                <div className="text-xs text-slate-600 dark:text-slate-300">
                  Vehicle: <span className="font-mono font-semibold">{rep.noPlate ? 'No Plate Reported' : rep.vehicleNumber}</span> · {rep.address}
                </div>
                {rep.aiAnalysis?.neutralSummary && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {rep.aiAnalysis.neutralSummary}
                  </p>
                )}
                {rep.rejectionReason && (
                  <div className="text-xs text-red-500 pt-1">
                    Rejection Reason: {rep.rejectionReason}
                  </div>
                )}
                {rep.reviewNote && (
                  <div className="text-xs text-slate-500 pt-1">Officer Note: {rep.reviewNote}</div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};

// 2. Points & Rewards View
export const CitizenRewardsPage: React.FC = () => {
  const { citizenFetch, citizenUser, setCitizenSession, citizenToken } = useApp();
  const [data, setData] = useState<{
    points: number;
    isBanned: boolean;
    catalogue: Array<{
      id: number;
      title: string;
      category: string;
      description: string;
      pointsCost: number;
      sponsorName: string;
      stockAvailable: number;
    }>;
    ledger: Array<{ id: number; delta: number; reason: string; balanceAfter: number; createdAt: string }>;
    redemptions: Array<{
      id: number;
      rewardTitle: string;
      pointsSpent: number;
      status: string;
      voucherCode: string | null;
      createdAt: string;
    }>;
  } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [redeemingId, setRedeemingId] = useState<number | null>(null);

  const load = () => {
    citizenFetch<NonNullable<typeof data>>('/api/citizen/rewards')
      .then((res) => {
        setData(res);
        if (citizenUser && citizenToken) {
          setCitizenSession(citizenToken, { ...citizenUser, points: res.points });
        }
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Failed to load rewards'));
  };

  useEffect(() => {
    load();
  }, []);

  const handleRedeem = async (rewardId: number) => {
    setError(null);
    setMessage(null);
    setRedeemingId(rewardId);
    try {
      await citizenFetch('/api/citizen/rewards/redeem', {
        method: 'POST',
        body: JSON.stringify({ rewardId }),
      });
      setMessage('Redemption requested! Pending Commissioner approval.');
      load();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Redemption failed');
    } finally {
      setRedeemingId(null);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">Points &amp; Verified Rewards</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Only department-verified, funded rewards are listed. Every point movement is audited in your ledger.
          </p>
        </div>
        <div className="px-5 py-3 rounded-xl bg-white dark:bg-[#141A23] border border-slate-200 dark:border-slate-800 text-right">
          <div className="text-xs text-slate-500">Available Balance</div>
          <div className="font-mono text-2xl font-bold text-amber-500 tabular-nums">
            {data?.points ?? citizenUser?.points ?? 0} pts
          </div>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-500 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {message && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-500 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{message}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {(data?.catalogue || []).map((item) => {
          const canAfford = (data?.points ?? 0) >= item.pointsCost && !data?.isBanned && item.stockAvailable > 0;
          return (
            <div
              key={item.id}
              className="rounded-2xl bg-white dark:bg-[#141A23] border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {item.category.replace(/_/g, ' ')} · Funded by {item.sponsorName}
                </div>
                <h3 className="font-display text-lg font-bold mt-1">{item.title}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
                  {item.description}
                </p>
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-slate-800">
                <div className="font-mono text-sm font-semibold text-amber-500 tabular-nums">
                  {item.pointsCost} pts · <span className="text-xs text-slate-500">{item.stockAvailable} left</span>
                </div>
                <button
                  type="button"
                  disabled={!canAfford || redeemingId === item.id}
                  onClick={() => void handleRedeem(item.id)}
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 text-xs font-semibold transition-colors whitespace-nowrap"
                >
                  {redeemingId === item.id ? 'Processing...' : 'Request Redemption'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Redemptions & Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-white dark:bg-[#141A23] border border-slate-200 dark:border-slate-800 p-5">
          <h2 className="font-display text-base font-bold mb-3">Redemption History</h2>
          {(data?.redemptions || []).length === 0 ? (
            <p className="text-xs text-slate-500">No reward redemptions requested yet.</p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              {data!.redemptions.map((r) => (
                <div key={r.id} className="py-3 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold">{r.rewardTitle}</div>
                    <div className="text-slate-500 mt-0.5">
                      {r.pointsSpent} pts · {r.voucherCode ? `Voucher: ${r.voucherCode}` : r.status}
                    </div>
                  </div>
                  <span
                    className={`font-semibold ${
                      r.status === 'APPROVED'
                        ? 'text-emerald-500'
                        : r.status === 'REJECTED'
                        ? 'text-red-500'
                        : 'text-amber-500'
                    }`}
                  >
                    {r.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#141A23] border border-slate-200 dark:border-slate-800 p-5">
          <h2 className="font-display text-base font-bold mb-3">Transactional Points Ledger</h2>
          {(data?.ledger || []).length === 0 ? (
            <p className="text-xs text-slate-500">Points transactions will appear here once reports are verified.</p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              {data!.ledger.map((entry) => (
                <div key={entry.id} className="py-3 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-medium">{entry.reason}</div>
                    <div className="text-slate-500">{new Date(entry.createdAt).toLocaleString('en-IN')}</div>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <div className={entry.delta >= 0 ? 'text-emerald-500 font-semibold' : 'text-red-500 font-semibold'}>
                      {entry.delta >= 0 ? `+${entry.delta}` : entry.delta} pts
                    </div>
                    <div className="text-[11px] text-slate-500">Bal: {entry.balanceAfter}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// 3. Leaderboard View
export const CitizenLeaderboardPage: React.FC = () => {
  const { citizenFetch } = useApp();
  const [stateFilter, setStateFilter] = useState('');
  const [rows, setRows] = useState<
    Array<{
      rank: number;
      displayName: string;
      city: string;
      state: string;
      points: number;
      streakDays: number;
      isCurrentUser: boolean;
    }>
  >([]);

  useEffect(() => {
    const q = stateFilter ? `?state=${encodeURIComponent(stateFilter)}` : '';
    citizenFetch<{ leaderboard: typeof rows }>(`/api/citizen/leaderboard${q}`).then((d) =>
      setRows(d.leaderboard)
    );
  }, [citizenFetch, stateFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">National Civic Leaderboard</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Anonymized rankings across India — last names masked for citizen privacy.
          </p>
        </div>
        <select
          aria-label="Filter leaderboard by state"
          value={stateFilter}
          onChange={(e) => setStateFilter(e.target.value)}
          className="px-3 py-2 rounded-xl bg-white dark:bg-[#141A23] border border-slate-200 dark:border-slate-800 text-xs"
        >
          <option value="">All India (36 States &amp; UTs)</option>
          {INDIA_GEOGRAPHY.map((s) => (
            <option key={s.code} value={s.name}>
              {s.name}
            </option>
          ))}
        </select>
      </div>

      {rows[0] && (
        <div className="p-5 rounded-2xl bg-white dark:bg-[#141A23] border border-amber-500/40 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Award className="w-7 h-7 text-amber-500 shrink-0" />
            <div>
              <div className="text-xs text-amber-500 font-medium">Current Civic Champion</div>
              <div className="font-display text-xl font-bold">{rows[0].displayName}</div>
              <div className="text-xs text-slate-500">
                {rows[0].city}, {rows[0].state} · {rows[0].streakDays}-day streak
              </div>
            </div>
          </div>
          <div className="font-mono text-2xl font-bold text-amber-500 tabular-nums">
            {rows[0].points} pts
          </div>
        </div>
      )}

      <div className="rounded-2xl bg-white dark:bg-[#141A23] border border-slate-200 dark:border-slate-800 overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
              <th className="py-3 px-4">Rank</th>
              <th className="py-3 px-4">Citizen</th>
              <th className="py-3 px-4">City / State</th>
              <th className="py-3 px-4 text-right">Streak</th>
              <th className="py-3 px-4 text-right">Points</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {rows.map((r) => (
              <tr
                key={`${r.rank}-${r.displayName}`}
                className={r.isCurrentUser ? 'bg-amber-500/10' : ''}
              >
                <td className="py-3 px-4 font-mono text-xs tabular-nums">#{r.rank}</td>
                <td className="py-3 px-4 font-medium">
                  {r.displayName} {r.isCurrentUser && <span className="text-xs text-amber-500">(You)</span>}
                </td>
                <td className="py-3 px-4 text-xs text-slate-500">
                  {r.city}, {r.state}
                </td>
                <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">{r.streakDays}d</td>
                <td className="py-3 px-4 text-right font-mono font-semibold text-amber-500 tabular-nums">
                  {r.points}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// 4. Notifications View
export const CitizenNotificationsPage: React.FC = () => {
  const { citizenFetch } = useApp();
  const [items, setItems] = useState<
    Array<{ id: number; title: string; message: string; type: string; read: boolean; createdAt: string }>
  >([]);

  const load = () => {
    citizenFetch<{ notifications: typeof items }>('/api/citizen/notifications').then((d) =>
      setItems(d.notifications)
    );
  };

  useEffect(() => {
    load();
  }, []);

  const markAllRead = async () => {
    await citizenFetch('/api/citizen/notifications/read-all', { method: 'POST' });
    load();
  };

  return (
    <div className="max-w-3xl space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-bold">Notifications</h1>
        <button
          type="button"
          onClick={() => void markAllRead()}
          className="text-xs font-medium text-amber-500 hover:underline"
        >
          Mark all read
        </button>
      </div>
      <div className="rounded-2xl bg-white dark:bg-[#141A23] border border-slate-200 dark:border-slate-800 divide-y divide-slate-200 dark:divide-slate-800">
        {items.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">No notifications yet.</div>
        ) : (
          items.map((n) => (
            <div key={n.id} className={`p-4 flex items-start gap-3 ${n.read ? 'opacity-70' : ''}`}>
              <Bell className="w-4 h-4 text-amber-500 mt-1 shrink-0" />
              <div>
                <div className="text-sm font-semibold">{n.title}</div>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{n.message}</p>
                <div className="text-[11px] text-slate-500 mt-1">
                  {new Date(n.createdAt).toLocaleString('en-IN')}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

// 5. AI Feature 8: Conversational Citizen Report Assistant
export const CitizenAiAssistantPage: React.FC = () => {
  const { citizenFetch, language } = useApp();
  const [messages, setMessages] = useState<Array<{ role: 'user' | 'assistant'; text: string }>>([
    {
      role: 'assistant',
      text: 'Namaste! Ask me which violation category fits your photo, how to capture clear number plates safely, or why a report might be rejected. I support English, Hindi, and Telugu.',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const quickPrompts = [
    'Which violation category should I select for a car parked on a footpath?',
    'How do I capture a readable number plate safely?',
    'Why was my report rejected or pending?',
    'How many points do I earn for a verified report?',
  ];

  const ask = async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed) return;
    setMessages((prev) => [...prev, { role: 'user', text: trimmed }]);
    setInput('');
    setLoading(true);
    try {
      const res = await citizenFetch<{ answer: string }>('/api/citizen/ai/assistant', {
        method: 'POST',
        body: JSON.stringify({ question: trimmed, language }),
      });
      setMessages((prev) => [...prev, { role: 'assistant', text: res.answer }]);
    } catch (e: unknown) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: e instanceof Error ? e.message : 'Unable to reach AI Guide.' },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold">Citizen AI Report Guide</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Powered by server-side Gemini AI in English, Hindi, and Telugu.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {quickPrompts.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => void ask(p)}
            className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#141A23] border border-slate-200 dark:border-slate-800 text-xs hover:border-amber-500 transition-colors text-left"
          >
            {p}
          </button>
        ))}
      </div>

      <div className="rounded-2xl bg-white dark:bg-[#141A23] border border-slate-200 dark:border-slate-800 p-5 space-y-4 min-h-[340px] max-h-[480px] overflow-y-auto">
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div
              className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm whitespace-pre-wrap leading-relaxed ${
                m.role === 'user'
                  ? 'bg-amber-500 text-slate-950 font-medium'
                  : 'bg-slate-100 dark:bg-[#0B0F14] text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-800'
              }`}
            >
              {m.text}
            </div>
          </div>
        ))}
        {loading && <div className="text-xs text-slate-500">Generating guidance...</div>}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void ask(input);
        }}
        className="flex gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about violation categories, plate photos, or report status..."
          className="flex-1 px-4 py-2.5 rounded-xl bg-white dark:bg-[#141A23] border border-slate-200 dark:border-slate-800 text-sm"
        />
        <button
          type="submit"
          disabled={loading}
          className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm inline-flex items-center gap-2"
        >
          <Send className="w-4 h-4" />
          <span>Ask</span>
        </button>
      </form>
    </div>
  );
};

// 6. Profile & DPDP Privacy Controls
export const CitizenProfilePage: React.FC = () => {
  const { citizenUser, citizenToken, setCitizenSession, citizenFetch, setLanguage } = useApp();
  const [fullName, setFullName] = useState(citizenUser?.fullName || '');
  const [phone, setPhone] = useState(citizenUser?.phone || '');
  const [stateName, setStateName] = useState(citizenUser?.state || 'Delhi (NCT)');
  const [districtName, setDistrictName] = useState(citizenUser?.district || 'New Delhi');
  const [cityName, setCityName] = useState(citizenUser?.city || 'New Delhi');
  const [lang, setLang] = useState<AppLanguage>((citizenUser?.language as AppLanguage) || 'en');
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [delReason, setDelReason] = useState('');
  const [delMsg, setDelMsg] = useState<string | null>(null);

  const stObj = INDIA_GEOGRAPHY.find((s) => s.name === stateName) || INDIA_GEOGRAPHY[0];
  const distObj = stObj.districts.find((d) => d.name === districtName) || stObj.districts[0];

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await citizenFetch<{ user: CitizenUser }>('/api/citizen/me', {
      method: 'PATCH',
      body: JSON.stringify({ fullName, phone, state: stateName, district: districtName, city: cityName, language: lang }),
    });
    if (citizenToken) setCitizenSession(citizenToken, res.user);
    setLanguage(lang);
    setSavedMsg('Profile preferences saved to PostgreSQL.');
  };

  const handleDeletion = async (e: React.FormEvent) => {
    e.preventDefault();
    await citizenFetch('/api/citizen/data-deletion', {
      method: 'POST',
      body: JSON.stringify({ reason: delReason }),
    });
    setDelMsg('DPDP Act data deletion request logged for Privacy Officer processing.');
    setDelReason('');
  };

  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="font-display text-2xl font-bold">Profile &amp; DPDP Privacy Management</h1>

      <form
        onSubmit={handleSave}
        className="rounded-2xl bg-white dark:bg-[#141A23] border border-slate-200 dark:border-slate-800 p-6 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="prof-name" className="block text-xs text-slate-500 mb-1">Full Name</label>
            <input
              id="prof-name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-300 dark:border-slate-700 text-sm"
            />
          </div>
          <div>
            <label htmlFor="prof-phone" className="block text-xs text-slate-500 mb-1">Phone</label>
            <input
              id="prof-phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-300 dark:border-slate-700 text-sm"
            />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label htmlFor="prof-state" className="block text-xs text-slate-500 mb-1">State / UT</label>
            <select
              id="prof-state"
              value={stateName}
              onChange={(e) => {
                const s = INDIA_GEOGRAPHY.find((x) => x.name === e.target.value) || INDIA_GEOGRAPHY[0];
                setStateName(s.name);
                setDistrictName(s.districts[0]?.name || '');
                setCityName(s.districts[0]?.cities[0]?.name || '');
              }}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-300 dark:border-slate-700 text-xs"
            >
              {INDIA_GEOGRAPHY.map((s) => (
                <option key={s.code} value={s.name}>{s.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="prof-dist" className="block text-xs text-slate-500 mb-1">District</label>
            <select
              id="prof-dist"
              value={districtName}
              onChange={(e) => {
                setDistrictName(e.target.value);
                const d = stObj.districts.find((x) => x.name === e.target.value);
                setCityName(d?.cities[0]?.name || '');
              }}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-300 dark:border-slate-700 text-xs"
            >
              {stObj.districts.map((d) => (
                <option key={d.name} value={d.name}>{d.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="prof-city" className="block text-xs text-slate-500 mb-1">City</label>
            <select
              id="prof-city"
              value={cityName}
              onChange={(e) => setCityName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-300 dark:border-slate-700 text-xs"
            >
              {(distObj?.cities || []).map((c) => (
                <option key={c.name} value={c.name}>{c.name}</option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label htmlFor="prof-lang" className="block text-xs text-slate-500 mb-1">Preferred Language</label>
          <select
            id="prof-lang"
            value={lang}
            onChange={(e) => setLang(e.target.value as AppLanguage)}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-300 dark:border-slate-700 text-xs"
          >
            <option value="en">English</option>
            <option value="hi">हिन्दी (Hindi)</option>
            <option value="te">తెలుగు (Telugu)</option>
          </select>
        </div>
        {savedMsg && <div className="text-xs text-emerald-500">{savedMsg}</div>}
        <button
          type="submit"
          className="px-5 py-2.5 rounded-xl bg-amber-500 text-slate-950 font-semibold text-sm"
        >
          Save Profile
        </button>
      </form>

      <form
        onSubmit={handleDeletion}
        className="rounded-2xl bg-white dark:bg-[#141A23] border border-slate-200 dark:border-slate-800 p-6 space-y-3"
      >
        <div className="flex items-center gap-2 text-sm font-semibold">
          <ShieldCheck className="w-4 h-4 text-amber-500" />
          <span>Request Personal Data Erasure (Digital Personal Data Protection Act)</span>
        </div>
        <p className="text-xs text-slate-500">
          Submit a verified erasure request. Enforcement records required by statutory law are anonymized.
        </p>
        <input
          type="text"
          required
          minLength={5}
          value={delReason}
          onChange={(e) => setDelReason(e.target.value)}
          placeholder="State reason for data deletion request"
          className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-300 dark:border-slate-700 text-sm"
        />
        {delMsg && <div className="text-xs text-emerald-500">{delMsg}</div>}
        <button
          type="submit"
          className="px-4 py-2 rounded-xl border border-red-500/50 text-red-500 text-xs font-semibold hover:bg-red-500/10"
        >
          Submit DPDP Deletion Request
        </button>
      </form>
    </div>
  );
};

// 7. Help Center & Privacy / Legal Compliance
export const CitizenHelpPage: React.FC = () => (
  <div className="max-w-3xl space-y-6">
    <h1 className="font-display text-2xl font-bold">Help Center, Privacy &amp; Legal Compliance</h1>
    <div className="rounded-2xl bg-white dark:bg-[#141A23] border border-slate-200 dark:border-slate-800 p-6 space-y-4 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
      <div>
        <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
          Human-in-the-Loop Enforcement Guarantee
        </h2>
        <p className="text-xs mt-1">
          NAGARARAKSHA uses Gemini Vision strictly to assist plate transcription, violation categorization, and quality scoring. AI never declares legal guilt or automatically issues fines—every challan requires human verification by an authorized Traffic Police Officer in the relevant Indian jurisdiction.
        </p>
      </div>
      <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
        <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
          Digital Personal Data Protection (DPDP) &amp; Evidence Safeguards
        </h2>
        <p className="text-xs mt-1">
          EXIF metadata is stripped automatically upon image upload. Private evidence files are served exclusively via short-lived signed access tokens. NAGARARAKSHA never performs facial recognition or identifies individuals in traffic media.
        </p>
      </div>
      <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
        <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
          Strike &amp; 7-Day Suspension Policy
        </h2>
        <p className="text-xs mt-1">
          Legitimate rejected reports never generate strikes. Strikes apply only to confirmed abusive or fabricated submissions. Three active strikes trigger a 7-day automatic reporting and reward suspension, reversible by a Traffic Commissioner with a recorded reason.
        </p>
      </div>
      <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
        <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
          Google Maps Platform End User Terms
        </h2>
        <p className="text-xs mt-1">
          This application integrates Google Maps Platform features and is subject to the Google Maps End User Additional Terms of Service and Google Privacy Policy. Location pin and GPS capture occur strictly with explicit, revocable user action.
        </p>
      </div>
    </div>
  </div>
);
