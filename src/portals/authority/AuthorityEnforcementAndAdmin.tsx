import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertOctagon,
  Building2,
  CheckCircle2,
  Gift,
  IndianRupee,
  MapPin,
  RotateCcw,
  Save,
  ScrollText,
  Settings,
  ShieldAlert,
  UserPlus,
  XCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getViolationMeta, INDIA_GEOGRAPHY, VIOLATION_CATEGORIES } from '../../shared/indiaGeography';

// 1. Repeat Offenders (Authority-Only)
export const AuthorityRepeatOffendersView: React.FC = () => {
  const { authorityFetch } = useApp();
  const [vehicles, setVehicles] = useState<
    {
      id: number;
      plateNumber: string;
      verifiedViolationCount: number;
      totalFinesAmount: number;
      lastState: string | null;
      lastCity: string | null;
      lastIncidentAt: string | null;
      isRepeatOffender: boolean;
    }[]
  >([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    authorityFetch<{ vehicles: typeof vehicles }>('/api/authority/repeat-offenders')
      .then((res) => setVehicles(res.vehicles))
      .finally(() => setLoading(false));
  }, [authorityFetch]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2.5">
          <AlertOctagon className="w-6 h-6 text-rose-500" />
          <span>Repeat Offender Vehicle Registry</span>
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Restricted enforcement registry tracking vehicles with multiple officer-verified traffic
          violations. Never exposed on public or citizen endpoints.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1420] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 font-mono uppercase text-[11px]">
                <th className="py-3 px-4">Registration Plate</th>
                <th className="py-3 px-4">Last Observed Jurisdiction</th>
                <th className="py-3 px-4 text-right">Verified Incidents</th>
                <th className="py-3 px-4 text-right">Total Challans (INR)</th>
                <th className="py-3 px-4 text-right">Classification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">
                    Loading vehicle records...
                  </td>
                </tr>
              ) : vehicles.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">
                    No verified vehicle records in your jurisdiction.
                  </td>
                </tr>
              ) : (
                vehicles.map((v) => (
                  <tr key={v.id}>
                    <td className="py-3 px-4 font-mono font-bold text-slate-900 dark:text-white">
                      {v.plateNumber}
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-400">
                      {v.lastCity || '—'}, {v.lastState || '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums">
                      {v.verifiedViolationCount}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      ₹{v.totalFinesAmount.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-[11px] font-semibold">
                      {v.isRepeatOffender ? (
                        <span className="text-rose-600 dark:text-rose-400">REPEAT OFFENDER</span>
                      ) : (
                        <span className="text-slate-500">SINGLE RECORD</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// 2. Fine Management & Reversal
export const AuthorityFinesView: React.FC = () => {
  const { authorityFetch } = useApp();
  const [finesList, setFinesList] = useState<
    {
      id: number;
      challanNumber: string;
      vehicleNumber: string;
      violationCategory: string;
      amountInr: number;
      legalSection: string;
      jurisdictionCity: string;
      jurisdictionState: string;
      status: string;
      reversalReason: string | null;
      issuedAt: string;
    }[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [reverseId, setReverseId] = useState<number | null>(null);
  const [reason, setReason] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authorityFetch<{ fines: typeof finesList }>('/api/authority/fines');
      setFinesList(res.fines);
    } finally {
      setLoading(false);
    }
  }, [authorityFetch]);

  useEffect(() => {
    load();
  }, [load]);

  const handleReverse = async (id: number) => {
    setFeedback(null);
    try {
      await authorityFetch(`/api/authority/fines/${id}/reverse`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      });
      setReverseId(null);
      setReason('');
      setFeedback('Challan reversed and logged in the audit ledger.');
      await load();
    } catch (err: unknown) {
      setFeedback(err instanceof Error ? err.message : 'Unable to reverse challan.');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2.5">
          <IndianRupee className="w-6 h-6 text-amber-500" />
          <span>Fine &amp; E-Challan Management</span>
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Motor Vehicles Act challans issued within your jurisdiction with audited legal reversal
          controls.
        </p>
      </div>

      {feedback && (
        <div className="p-3 rounded-lg border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-950/30 text-xs text-amber-900 dark:text-amber-200">
          {feedback}
        </div>
      )}

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1420] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 font-mono uppercase text-[11px]">
                <th className="py-3 px-4">Challan #</th>
                <th className="py-3 px-4">Vehicle</th>
                <th className="py-3 px-4">Violation &amp; Section</th>
                <th className="py-3 px-4 text-right">Amount</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    Loading challans...
                  </td>
                </tr>
              ) : finesList.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    No challans issued yet.
                  </td>
                </tr>
              ) : (
                finesList.map((f) => (
                  <React.Fragment key={f.id}>
                    <tr>
                      <td className="py-3 px-4 font-mono font-semibold text-slate-900 dark:text-white">
                        {f.challanNumber}
                      </td>
                      <td className="py-3 px-4 font-mono">{f.vehicleNumber}</td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-800 dark:text-slate-200">
                          {getViolationMeta(f.violationCategory).label}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500">
                          {f.legalSection} · {f.jurisdictionCity}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold tabular-nums">
                        ₹{f.amountInr.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] font-semibold">
                        <span
                          className={
                            f.status === 'REVERSED'
                              ? 'text-slate-500 line-through'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }
                        >
                          {f.status}
                        </span>
                        {f.reversalReason && (
                          <div className="text-[10px] text-slate-500 font-sans">
                            {f.reversalReason}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {f.status !== 'REVERSED' && (
                          <button
                            type="button"
                            onClick={() => {
                              setReverseId(reverseId === f.id ? null : f.id);
                              setReason('');
                            }}
                            className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline"
                          >
                            <RotateCcw className="w-3 h-3" />
                            Reverse
                          </button>
                        )}
                      </td>
                    </tr>
                    {reverseId === f.id && (
                      <tr className="bg-slate-50 dark:bg-[#070B12]">
                        <td colSpan={6} className="p-3">
                          <div className="flex flex-col sm:flex-row items-center gap-2">
                            <input
                              type="text"
                              value={reason}
                              onChange={(e) => setReason(e.target.value)}
                              placeholder="Enter mandatory legal reversal reason (min 5 chars)..."
                              className="flex-1 w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1420] text-xs"
                            />
                            <button
                              type="button"
                              disabled={reason.trim().length < 5}
                              onClick={() => handleReverse(f.id)}
                              className="h-9 px-3.5 rounded-lg bg-rose-600 text-white text-xs font-semibold disabled:opacity-40 whitespace-nowrap"
                            >
                              Confirm Reversal
                            </button>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// 3. Strikes & Ban Management
export const AuthorityBansView: React.FC = () => {
  const { authorityFetch } = useApp();
  const [bansList, setBansList] = useState<
    {
      id: number;
      userId: number;
      reason: string;
      startsAt: string;
      expiresAt: string;
      active: boolean;
      reversalReason: string | null;
      citizenName: string;
      citizenCity: string;
      citizenState: string;
      strikeCount: number;
    }[]
  >([]);
  const [strikesList, setStrikesList] = useState<
    {
      id: number;
      userId: number;
      reason: string;
      reversed: boolean;
      createdAt: string;
      citizenName: string;
    }[]
  >([]);
  const [reverseId, setReverseId] = useState<number | null>(null);
  const [reason, setReason] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await authorityFetch<{ bans: typeof bansList; strikes: typeof strikesList }>(
      '/api/authority/bans'
    );
    setBansList(res.bans);
    setStrikesList(res.strikes);
  }, [authorityFetch]);

  useEffect(() => {
    load();
  }, [load]);

  const handleLiftBan = async (id: number) => {
    setFeedback(null);
    try {
      await authorityFetch(`/api/authority/bans/${id}/reverse`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      });
      setReverseId(null);
      setReason('');
      setFeedback('Citizen suspension lifted and logged in audit trail.');
      await load();
    } catch (err: unknown) {
      setFeedback(err instanceof Error ? err.message : 'Unable to lift ban.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2.5">
          <ShieldAlert className="w-6 h-6 text-amber-500" />
          <span>Citizen Strikes &amp; 7-Day Ban Management</span>
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          3 confirmed abusive-submission strikes trigger a 7-day suspension. Commissioners can
          reverse bans with a mandatory documented justification.
        </p>
      </div>

      {feedback && (
        <div className="p-3 rounded-lg border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-950/30 text-xs text-amber-900 dark:text-amber-200">
          {feedback}
        </div>
      )}

      {/* Active & Historical Bans */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1420] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 font-display font-semibold text-sm">
          Suspensions ({bansList.length})
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 font-mono uppercase text-[11px]">
                <th className="py-3 px-4">Citizen</th>
                <th className="py-3 px-4">Reason</th>
                <th className="py-3 px-4">Expires</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
              {bansList.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-500">
                    No active or historical bans recorded.
                  </td>
                </tr>
              ) : (
                bansList.map((b) => (
                  <React.Fragment key={b.id}>
                    <tr>
                      <td className="py-3 px-4 font-medium text-slate-900 dark:text-white">
                        {b.citizenName}
                        <div className="text-[11px] text-slate-500">
                          {b.citizenCity}, {b.citizenState} · {b.strikeCount} strikes
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{b.reason}</td>
                      <td className="py-3 px-4 font-mono text-[11px]">
                        {new Date(b.expiresAt).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] font-semibold">
                        {b.active ? (
                          <span className="text-rose-600 dark:text-rose-400">ACTIVE BAN</span>
                        ) : (
                          <span className="text-emerald-600 dark:text-emerald-400">REVERSED</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {b.active && (
                          <button
                            type="button"
                            onClick={() => {
                              setReverseId(reverseId === b.id ? null : b.id);
                              setReason('');
                            }}
                            className="text-xs font-semibold text-amber-600 dark:text-amber-400 hover:underline"
                          >
                            Lift Ban
                          </button>
                        )}
                      </td>
                    </tr>
                    {reverseId === b.id && (
                      <tr className="bg-slate-50 dark:bg-[#070B12]">
                        <td colSpan={5} className="p-3">
                          <div className="flex flex-col sm:flex-row items-center gap-2">
                            <input
                              type="text"
                              value={reason}
                              onChange={(e) => setReason(e.target.value)}
                              placeholder="Commissioner justification for lifting suspension..."
                              className="flex-1 w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1420] text-xs"
                            />
                            <button
                              type="button"
                              disabled={reason.trim().length < 5}
                              onClick={() => handleLiftBan(b.id)}
                              className="h-9 px-3.5 rounded-lg bg-amber-500 text-slate-950 text-xs font-semibold disabled:opacity-40 whitespace-nowrap"
                            >
                              Confirm Reversal
                            </button>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Strike Log */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1420] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 font-display font-semibold text-sm">
          Recent Abuse Strike Ledger ({strikesList.length})
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 font-mono uppercase text-[11px]">
                <th className="py-2.5 px-4">Citizen</th>
                <th className="py-2.5 px-4">Reason</th>
                <th className="py-2.5 px-4">Issued At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
              {strikesList.length === 0 ? (
                <tr>
                  <td colSpan={3} className="py-6 text-center text-slate-500">
                    No citizen abuse strikes issued.
                  </td>
                </tr>
              ) : (
                strikesList.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2.5 px-4 font-medium">{s.citizenName}</td>
                    <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">{s.reason}</td>
                    <td className="py-2.5 px-4 font-mono text-[11px] text-slate-500">
                      {new Date(s.createdAt).toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// 4. Reward Approvals
export const AuthorityRewardApprovalsView: React.FC = () => {
  const { authorityFetch } = useApp();
  const [rows, setRows] = useState<
    {
      id: number;
      citizenName: string;
      citizenCity: string;
      citizenState: string;
      rewardTitle: string;
      rewardCategory: string;
      pointsSpent: number;
      status: string;
      voucherCode: string | null;
      createdAt: string;
    }[]
  >([]);
  const [feedback, setFeedback] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await authorityFetch<{ redemptions: typeof rows }>('/api/authority/redemptions');
    setRows(res.redemptions);
  }, [authorityFetch]);

  useEffect(() => {
    load();
  }, [load]);

  const review = async (id: number, decision: 'APPROVED' | 'REJECTED') => {
    setFeedback(null);
    try {
      const res = await authorityFetch<{ voucherCode?: string | null }>(
        `/api/authority/redemptions/${id}/review`,
        {
          method: 'POST',
          body: JSON.stringify({
            decision,
            note: decision === 'APPROVED' ? 'Verified civic contribution' : 'Eligibility check failed',
          }),
        }
      );
      setFeedback(
        decision === 'APPROVED'
          ? `Redemption approved. Voucher generated: ${res.voucherCode}`
          : 'Redemption declined and citizen points automatically refunded.'
      );
      await load();
    } catch (err: unknown) {
      setFeedback(err instanceof Error ? err.message : 'Unable to review redemption.');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2.5">
          <Gift className="w-6 h-6 text-amber-500" />
          <span>Citizen Reward Redemption Approvals</span>
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Approve funded government civic rewards to generate voucher codes or decline to refund
          points automatically.
        </p>
      </div>

      {feedback && (
        <div className="p-3 rounded-lg border border-emerald-300 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/30 text-xs text-emerald-900 dark:text-emerald-200">
          {feedback}
        </div>
      )}

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1420] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 font-mono uppercase text-[11px]">
                <th className="py-3 px-4">Citizen</th>
                <th className="py-3 px-4">Reward</th>
                <th className="py-3 px-4 text-right">Points</th>
                <th className="py-3 px-4">Status / Voucher</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">
                    No reward redemption requests submitted yet.
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id}>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900 dark:text-white">
                        {r.citizenName}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {r.citizenCity}, {r.citizenState}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium">{r.rewardTitle}</div>
                      <div className="text-[11px] text-slate-500">{r.rewardCategory}</div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{r.pointsSpent}</td>
                    <td className="py-3 px-4 font-mono text-[11px]">
                      <span
                        className={
                          r.status === 'APPROVED'
                            ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                            : r.status === 'REJECTED'
                            ? 'text-rose-600 dark:text-rose-400 font-semibold'
                            : 'text-amber-600 dark:text-amber-400 font-semibold'
                        }
                      >
                        {r.status}
                      </span>
                      {r.voucherCode && (
                        <div className="text-[11px] text-slate-500">{r.voucherCode}</div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {r.status === 'PENDING' && (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => review(r.id, 'APPROVED')}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 text-white text-xs font-medium"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => review(r.id, 'REJECTED')}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-rose-600 text-white text-xs font-medium"
                          >
                            <XCircle className="w-3 h-3" />
                            Decline
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// 5. Immutable Audit Logs
export const AuthorityAuditLogsView: React.FC = () => {
  const { authorityFetch } = useApp();
  const [logs, setLogs] = useState<
    {
      id: number;
      actorRole: string;
      action: string;
      entityType: string;
      entityId: string | null;
      detailsJson: Record<string, unknown> | null;
      ipAddress: string | null;
      createdAt: string;
    }[]
  >([]);

  useEffect(() => {
    authorityFetch<{ logs: typeof logs }>('/api/authority/audit-logs').then((r) => setLogs(r.logs));
  }, [authorityFetch]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2.5">
          <ScrollText className="w-6 h-6 text-amber-500" />
          <span>Immutable Enforcement &amp; Security Audit Ledger</span>
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Chronological record of authentication events, blocked unauthorized access attempts,
          enforcement actions, challans, reversals, and administrative changes.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1420] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 font-mono uppercase text-[11px]">
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4">Action</th>
                <th className="py-3 px-4">Actor Role</th>
                <th className="py-3 px-4">Entity</th>
                <th className="py-3 px-4">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="py-2.5 px-4 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                    {new Date(l.createdAt).toLocaleString('en-IN')}
                  </td>
                  <td className="py-2.5 px-4 font-mono font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                    {l.action}
                  </td>
                  <td className="py-2.5 px-4 font-mono text-[11px] text-amber-600 dark:text-amber-400">
                    {l.actorRole}
                  </td>
                  <td className="py-2.5 px-4 font-mono text-[11px]">
                    {l.entityType} {l.entityId ? `· ${l.entityId}` : ''}
                  </td>
                  <td className="py-2.5 px-4 font-mono text-[11px] text-slate-500 max-w-xs truncate">
                    {l.detailsJson ? JSON.stringify(l.detailsJson) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// 6. Administration Views: Departments, Officers, Jurisdictions, System Settings
export const AuthorityAdminView: React.FC<{
  section: 'departments' | 'officers' | 'jurisdictions' | 'settings';
}> = ({ section }) => {
  const { authorityFetch, authorityOfficer } = useApp();
  const isAdmin =
    authorityOfficer?.role === 'NATIONAL_ADMIN' || authorityOfficer?.role === 'STATE_ADMIN';

  const [departmentsList, setDepartmentsList] = useState<
    { id: number; name: string; code: string; state: string; city: string | null; jurisdictionLevel: string }[]
  >([]);
  const [jurisdictionsList, setJurisdictionsList] = useState<
    { id: number; name: string; code: string; level: string; state: string | null; city: string | null }[]
  >([]);
  const [officersList, setOfficersList] = useState<
    {
      id: number;
      fullName: string;
      email: string;
      role: string;
      badgeNumber: string | null;
      state: string;
      city: string;
      jurisdictionLevel: string | null;
    }[]
  >([]);
  const [tariffs, setTariffs] = useState<Record<string, { amountInr: number; legalSection: string }>>({});

  // Form fields
  const [deptForm, setDeptForm] = useState({
    name: '',
    code: '',
    state: INDIA_GEOGRAPHY[0].name,
    city: '',
    jurisdictionLevel: 'CITY',
    contactEmail: '',
  });
  const [jurForm, setJurForm] = useState({
    name: '',
    code: '',
    level: 'CITY',
    state: INDIA_GEOGRAPHY[0].name,
    city: '',
  });
  const [offForm, setOffForm] = useState({
    fullName: '',
    email: '',
    password: '',
    role: 'CITY_OFFICER',
    badgeNumber: '',
    designation: 'Traffic Enforcement Officer',
    state: INDIA_GEOGRAPHY[0].name,
    district: INDIA_GEOGRAPHY[0].districts[0]?.name || '',
    city: INDIA_GEOGRAPHY[0].districts[0]?.cities[0]?.name || '',
  });
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    const [d, j, o, s] = await Promise.all([
      authorityFetch<{ departments: typeof departmentsList }>('/api/authority/departments'),
      authorityFetch<{ jurisdictions: typeof jurisdictionsList }>('/api/authority/jurisdictions'),
      authorityFetch<{ officers: typeof officersList }>('/api/authority/officers'),
      authorityFetch<{ settings: Record<string, unknown> }>('/api/authority/settings'),
    ]);
    setDepartmentsList(d.departments);
    setJurisdictionsList(j.jurisdictions);
    setOfficersList(o.officers);
    const stored = (s.settings?.violation_fine_tariffs || {}) as Record<
      string,
      { amountInr: number; legalSection: string }
    >;
    const merged: Record<string, { amountInr: number; legalSection: string }> = {};
    for (const c of VIOLATION_CATEGORIES) {
      merged[c.code] = stored[c.code] || {
        amountInr: c.defaultFineInr,
        legalSection: c.legalSection,
      };
    }
    setTariffs(merged);
  }, [authorityFetch]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const submitDept = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await authorityFetch('/api/authority/departments', {
        method: 'POST',
        body: JSON.stringify(deptForm),
      });
      setDeptForm({ ...deptForm, name: '', code: '', city: '', contactEmail: '' });
      setFeedback('Traffic department created.');
      await loadData();
    } catch (err: unknown) {
      setFeedback(err instanceof Error ? err.message : 'Unable to create department.');
    }
  };

  const submitJur = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await authorityFetch('/api/authority/jurisdictions', {
        method: 'POST',
        body: JSON.stringify(jurForm),
      });
      setJurForm({ ...jurForm, name: '', code: '', city: '' });
      setFeedback('Jurisdiction mapping created.');
      await loadData();
    } catch (err: unknown) {
      setFeedback(err instanceof Error ? err.message : 'Unable to create jurisdiction.');
    }
  };

  const submitOfficer = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await authorityFetch('/api/authority/officers', {
        method: 'POST',
        body: JSON.stringify(offForm),
      });
      setOffForm({ ...offForm, fullName: '', email: '', password: '', badgeNumber: '' });
      setFeedback('Authorized traffic officer provisioned.');
      await loadData();
    } catch (err: unknown) {
      setFeedback(err instanceof Error ? err.message : 'Unable to provision officer.');
    }
  };

  const saveTariffs = async () => {
    setFeedback(null);
    try {
      await authorityFetch('/api/authority/settings/tariffs', {
        method: 'PUT',
        body: JSON.stringify({ tariffs }),
      });
      setFeedback('Motor Vehicles Act fine tariffs updated and audited.');
    } catch (err: unknown) {
      setFeedback(err instanceof Error ? err.message : 'Failed to save tariffs.');
    }
  };

  return (
    <div className="space-y-6">
      {feedback && (
        <div className="p-3 rounded-lg border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-950/30 text-xs text-amber-900 dark:text-amber-200">
          {feedback}
        </div>
      )}

      {section === 'departments' && (
        <>
          <div>
            <h1 className="font-display text-2xl font-bold flex items-center gap-2.5 text-slate-900 dark:text-white">
              <Building2 className="w-6 h-6 text-amber-500" />
              <span>Department Management</span>
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Manage National, State, District, and Municipal Traffic Police Departments.
            </p>
          </div>

          {isAdmin && (
            <form
              onSubmit={submitDept}
              className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1420] grid grid-cols-1 md:grid-cols-6 gap-3"
            >
              <input
                required
                placeholder="Department Name"
                value={deptForm.name}
                onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })}
                className="md:col-span-2 h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B12] text-xs"
              />
              <input
                required
                placeholder="Code (e.g. BLR-TP)"
                value={deptForm.code}
                onChange={(e) => setDeptForm({ ...deptForm, code: e.target.value })}
                className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B12] text-xs font-mono"
              />
              <select
                value={deptForm.state}
                onChange={(e) => setDeptForm({ ...deptForm, state: e.target.value })}
                className="h-9 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B12] text-xs"
              >
                {INDIA_GEOGRAPHY.map((s) => (
                  <option key={s.code} value={s.name}>
                    {s.name}
                  </option>
                ))}
              </select>
              <select
                value={deptForm.jurisdictionLevel}
                onChange={(e) => setDeptForm({ ...deptForm, jurisdictionLevel: e.target.value })}
                className="h-9 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B12] text-xs"
              >
                <option value="CITY">CITY</option>
                <option value="DISTRICT">DISTRICT</option>
                <option value="STATE">STATE</option>
                <option value="NATIONAL">NATIONAL</option>
              </select>
              <button
                type="submit"
                className="h-9 px-4 rounded-lg bg-amber-500 text-slate-950 font-semibold text-xs"
              >
                Add Department
              </button>
            </form>
          )}

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1420] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 font-mono uppercase text-[11px]">
                  <th className="py-3 px-4">Code</th>
                  <th className="py-3 px-4">Department</th>
                  <th className="py-3 px-4">State</th>
                  <th className="py-3 px-4">Level</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
                {departmentsList.map((d) => (
                  <tr key={d.id}>
                    <td className="py-3 px-4 font-mono font-semibold">{d.code}</td>
                    <td className="py-3 px-4 font-medium">{d.name}</td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-400">{d.state}</td>
                    <td className="py-3 px-4 font-mono text-amber-600 dark:text-amber-400">
                      {d.jurisdictionLevel}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {section === 'officers' && (
        <>
          <div>
            <h1 className="font-display text-2xl font-bold flex items-center gap-2.5 text-slate-900 dark:text-white">
              <UserPlus className="w-6 h-6 text-amber-500" />
              <span>Officer Provisioning &amp; Roster</span>
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Provision authorized traffic police officers and commissioners. Public
              self-registration is permanently disabled.
            </p>
          </div>

          {isAdmin ? (
            <form
              onSubmit={submitOfficer}
              className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1420] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
            >
              <input
                required
                placeholder="Full Name"
                value={offForm.fullName}
                onChange={(e) => setOffForm({ ...offForm, fullName: e.target.value })}
                className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B12] text-xs"
              />
              <input
                required
                type="email"
                placeholder="Official Email"
                value={offForm.email}
                onChange={(e) => setOffForm({ ...offForm, email: e.target.value })}
                className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B12] text-xs"
              />
              <input
                required
                placeholder="Badge Number (e.g. MH-MUM-104)"
                value={offForm.badgeNumber}
                onChange={(e) => setOffForm({ ...offForm, badgeNumber: e.target.value })}
                className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B12] text-xs font-mono"
              />
              <input
                required
                type="password"
                minLength={8}
                placeholder="Initial Password (8+ chars)"
                value={offForm.password}
                onChange={(e) => setOffForm({ ...offForm, password: e.target.value })}
                className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B12] text-xs"
              />
              <select
                value={offForm.role}
                onChange={(e) => setOffForm({ ...offForm, role: e.target.value })}
                className="h-9 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B12] text-xs"
              >
                <option value="CITY_OFFICER">City Officer</option>
                <option value="DISTRICT_OFFICER">District Officer</option>
                <option value="STATE_ADMIN">State Administrator</option>
                <option value="NATIONAL_ADMIN">National Administrator</option>
              </select>
              <select
                value={offForm.state}
                onChange={(e) => setOffForm({ ...offForm, state: e.target.value })}
                className="h-9 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B12] text-xs"
              >
                {INDIA_GEOGRAPHY.map((s) => (
                  <option key={s.code} value={s.name}>
                    {s.name}
                  </option>
                ))}
              </select>
              <input
                placeholder="Assigned City"
                value={offForm.city}
                onChange={(e) => setOffForm({ ...offForm, city: e.target.value })}
                className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B12] text-xs"
              />
              <button
                type="submit"
                className="h-9 px-4 rounded-lg bg-amber-500 text-slate-950 font-semibold text-xs"
              >
                Provision Officer
              </button>
            </form>
          ) : (
            <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs text-slate-500">
              Only State and National Administrators can provision new traffic officers.
            </div>
          )}

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1420] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 font-mono uppercase text-[11px]">
                  <th className="py-3 px-4">Badge</th>
                  <th className="py-3 px-4">Officer</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Jurisdiction</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
                {officersList.map((o) => (
                  <tr key={o.id}>
                    <td className="py-3 px-4 font-mono font-semibold">{o.badgeNumber || '—'}</td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900 dark:text-white">{o.fullName}</div>
                      <div className="text-[11px] text-slate-500">{o.email}</div>
                    </td>
                    <td className="py-3 px-4 font-mono text-amber-600 dark:text-amber-400">
                      {o.role}
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-400">
                      {o.jurisdictionLevel} · {o.city}, {o.state}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {section === 'jurisdictions' && (
        <>
          <div>
            <h1 className="font-display text-2xl font-bold flex items-center gap-2.5 text-slate-900 dark:text-white">
              <MapPin className="w-6 h-6 text-amber-500" />
              <span>National Jurisdiction Hierarchy</span>
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Geographic data-isolation boundaries across India → State → District → City.
            </p>
          </div>

          {isAdmin && (
            <form
              onSubmit={submitJur}
              className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1420] grid grid-cols-1 md:grid-cols-6 gap-3"
            >
              <input
                required
                placeholder="Jurisdiction Name"
                value={jurForm.name}
                onChange={(e) => setJurForm({ ...jurForm, name: e.target.value })}
                className="md:col-span-2 h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B12] text-xs"
              />
              <input
                required
                placeholder="Code (e.g. JUR-PUNE)"
                value={jurForm.code}
                onChange={(e) => setJurForm({ ...jurForm, code: e.target.value })}
                className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B12] text-xs font-mono"
              />
              <select
                value={jurForm.level}
                onChange={(e) => setJurForm({ ...jurForm, level: e.target.value })}
                className="h-9 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B12] text-xs"
              >
                <option value="CITY">CITY</option>
                <option value="DISTRICT">DISTRICT</option>
                <option value="STATE">STATE</option>
                <option value="NATIONAL">NATIONAL</option>
              </select>
              <select
                value={jurForm.state}
                onChange={(e) => setJurForm({ ...jurForm, state: e.target.value })}
                className="h-9 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B12] text-xs"
              >
                {INDIA_GEOGRAPHY.map((s) => (
                  <option key={s.code} value={s.name}>
                    {s.name}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="h-9 px-4 rounded-lg bg-amber-500 text-slate-950 font-semibold text-xs"
              >
                Add Mapping
              </button>
            </form>
          )}

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1420] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 font-mono uppercase text-[11px]">
                  <th className="py-3 px-4">Code</th>
                  <th className="py-3 px-4">Name</th>
                  <th className="py-3 px-4">Level</th>
                  <th className="py-3 px-4">State / City</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
                {jurisdictionsList.map((j) => (
                  <tr key={j.id}>
                    <td className="py-3 px-4 font-mono font-semibold">{j.code}</td>
                    <td className="py-3 px-4 font-medium">{j.name}</td>
                    <td className="py-3 px-4 font-mono text-amber-600 dark:text-amber-400">
                      {j.level}
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-400">
                      {j.city ? `${j.city}, ` : ''}
                      {j.state || 'All India'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {section === 'settings' && (
        <>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl font-bold flex items-center gap-2.5 text-slate-900 dark:text-white">
                <Settings className="w-6 h-6 text-amber-500" />
                <span>System Settings &amp; Motor Vehicles Act Tariffs</span>
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                Configure standard statutory e-challan fine amounts and legal sections across all
                traffic violation categories.
              </p>
            </div>
            {isAdmin && (
              <button
                type="button"
                onClick={saveTariffs}
                className="h-9 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs flex items-center gap-1.5 self-start sm:self-auto"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save Fine Tariffs</span>
              </button>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1420] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 font-mono uppercase text-[11px]">
                  <th className="py-3 px-4">Violation Category</th>
                  <th className="py-3 px-4">Legal Section (MV Act)</th>
                  <th className="py-3 px-4 text-right">Standard Fine (INR)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
                {VIOLATION_CATEGORIES.map((c) => {
                  const row = tariffs[c.code] || {
                    amountInr: c.defaultFineInr,
                    legalSection: c.legalSection,
                  };
                  return (
                    <tr key={c.code}>
                      <td className="py-3 px-4 font-medium text-slate-900 dark:text-white">
                        {c.label}
                      </td>
                      <td className="py-3 px-4">
                        <input
                          type="text"
                          disabled={!isAdmin}
                          value={row.legalSection}
                          onChange={(e) =>
                            setTariffs({
                              ...tariffs,
                              [c.code]: { ...row, legalSection: e.target.value },
                            })
                          }
                          className="w-full max-w-xs h-8 px-2.5 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B12] font-mono text-xs disabled:opacity-60"
                        />
                      </td>
                      <td className="py-3 px-4 text-right">
                        <input
                          type="number"
                          min={100}
                          disabled={!isAdmin}
                          value={row.amountInr}
                          onChange={(e) =>
                            setTariffs({
                              ...tariffs,
                              [c.code]: { ...row, amountInr: Number(e.target.value) || 0 },
                            })
                          }
                          className="w-28 h-8 px-2.5 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B12] font-mono text-xs text-right tabular-nums disabled:opacity-60"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
};
