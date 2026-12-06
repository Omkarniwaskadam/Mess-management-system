import {
  AlertTriangle,
  CheckCircle2,
  IndianRupee,
  SlidersHorizontal,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { useMess } from '../../context/MessContext';
import {
  formatCurrencyINR,
  formatReadableDate,
  formatTimeFromIso,
  getLocalDateStr,
  getPastDateStr,
  getStudentFeeSummary,
} from '../../utils/messHelpers';

export function OverviewAnalyticsTab() {
  const { students, attendanceLogs, payments, messSettings, hasEnvPasscode, updateMessSettings } = useMess();

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [formMessName, setFormMessName] = useState(messSettings.messName);
  const [formDefaultFee, setFormDefaultFee] = useState(String(messSettings.defaultMonthlyFee));
  const [formOwnerPassword, setFormOwnerPassword] = useState('');
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  const metrics = useMemo(() => {
    const activeStudents = students.filter((s) => s.isActive && s.isApproved);
    const todayStr = getLocalDateStr();
    const todayLogs = attendanceLogs.filter((l) => l.date === todayStr);

    const breakfastCount = todayLogs.filter((l) => l.meal === 'Breakfast').length;
    const lunchCount = todayLogs.filter((l) => l.meal === 'Lunch').length;
    const dinnerCount = todayLogs.filter((l) => l.meal === 'Dinner').length;

    let totalRevenue = 0;
    let totalPending = 0;
    let studentsWithDues = 0;

    for (const st of activeStudents) {
      const summary = getStudentFeeSummary(st, payments);
      totalRevenue += summary.totalPaid;
      totalPending += summary.pendingBalance;
      if (summary.pendingBalance > 0) {
        studentsWithDues += 1;
      }
    }

    return {
      activeCount: activeStudents.length,
      inactiveCount: students.length - activeStudents.length,
      todayTotal: todayLogs.length,
      breakfastCount,
      lunchCount,
      dinnerCount,
      totalRevenue,
      totalPending,
      studentsWithDues,
    };
  }, [students, attendanceLogs, payments]);

  const dailyBreakdown = useMemo(() => {
    const days = [3, 2, 1, 0].map((daysAgo) => {
      const dateStr = getPastDateStr(daysAgo);
      const dayLogs = attendanceLogs.filter((l) => l.date === dateStr);
      const b = dayLogs.filter((l) => l.meal === 'Breakfast').length;
      const l = dayLogs.filter((l) => l.meal === 'Lunch').length;
      const d = dayLogs.filter((l) => l.meal === 'Dinner').length;
      const label =
        daysAgo === 0 ? 'Today' : daysAgo === 1 ? 'Yesterday' : formatReadableDate(dateStr);
      return { dateStr, label, b, l, d, total: b + l + d };
    });
    const maxTotal = Math.max(1, ...days.map((d) => d.total));
    return { days, maxTotal };
  }, [attendanceLogs]);

  const recentFeed = useMemo(() => {
    return [...attendanceLogs]
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 12);
  }, [attendanceLogs]);

  const openSettings = () => {
    setFormMessName(messSettings.messName);
    setFormDefaultFee(String(messSettings.defaultMonthlyFee));
    setFormOwnerPassword('');
    setSettingsError(null);
    setSettingsOpen(true);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsError(null);
    setSavingSettings(true);
    try {
      const res = await updateMessSettings(
        formMessName,
        Number(formDefaultFee) || 0,
        formOwnerPassword || undefined,
      );
      if (!res.ok) {
        setSettingsError(res.error || 'Could not save settings.');
        return;
      }
      setSettingsOpen(false);
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Settings Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3.5 sm:px-6">
        <div className="text-xs text-slate-600 tabular-nums">
          Default Monthly Fee:{' '}
          <span className="font-mono font-semibold text-slate-900">
            {formatCurrencyINR(messSettings.defaultMonthlyFee)}
          </span>
        </div>
        <button
          type="button"
          onClick={openSettings}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Mess Settings</span>
        </button>
      </div>

      {/* 4 Summary KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500">
            <span className="truncate">Active Students</span>
            <Users className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {metrics.activeCount}
          </p>
          <p className="mt-1 text-[11px] sm:text-xs text-slate-500 tabular-nums">
            {metrics.inactiveCount > 0
              ? `${metrics.inactiveCount} deactivated`
              : 'All enrolled active'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500">
            <span className="truncate">Today&apos;s Meals</span>
            <Utensils className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {metrics.todayTotal}
          </p>
          <p className="mt-1 text-[11px] sm:text-xs text-slate-600 tabular-nums">
            B: {metrics.breakfastCount} · L: {metrics.lunchCount} · D: {metrics.dinnerCount}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500">
            <span className="truncate">Collected (Month)</span>
            <IndianRupee className="h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-2xl sm:text-3xl font-bold text-emerald-700 tabular-nums">
            {formatCurrencyINR(metrics.totalRevenue)}
          </p>
          <p className="mt-1 text-[11px] sm:text-xs text-slate-500">
            UPI, Cash &amp; Bank
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500">
            <span className="truncate">Pending Dues</span>
            <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" aria-hidden="true" />
          </div>
          <p
            className={`mt-2 font-mono text-2xl sm:text-3xl font-bold tabular-nums ${
              metrics.totalPending > 0 ? 'text-red-700' : 'text-slate-900'
            }`}
          >
            {formatCurrencyINR(metrics.totalPending)}
          </p>
          <p className="mt-1 text-[11px] sm:text-xs text-slate-500 tabular-nums">
            {metrics.studentsWithDues} student{metrics.studentsWithDues === 1 ? '' : 's'} due
          </p>
        </div>
      </div>

      {/* 2-Column Analytics + Recent Scan Feed */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-5">
          <div className="border-b border-slate-100 pb-4">
            <h2 className="font-display text-base font-bold text-slate-900">
              4-Day Meal Volume
            </h2>
            <p className="text-xs text-slate-500">
              Meals served by Breakfast, Lunch, and Dinner
            </p>
          </div>

          <div className="mt-5 space-y-4">
            {dailyBreakdown.days.map((day) => {
              const widthPct = Math.round((day.total / dailyBreakdown.maxTotal) * 100);
              return (
                <div key={day.dateStr} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-800">{day.label}</span>
                    <span className="font-mono text-slate-600 tabular-nums">
                      {day.total} meals (B {day.b} · L {day.l} · D {day.d})
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-emerald-700 transition-all"
                      style={{ width: `${Math.max(day.total > 0 ? 6 : 0, widthPct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Recent QR Scan Activity
              </h2>
            </div>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {attendanceLogs.length} logs
            </span>
          </div>

          {recentFeed.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              No meal scans recorded yet.
            </div>
          ) : (
            <div className="mt-2 divide-y divide-slate-100">
              {recentFeed.map((log) => {
                const st = students.find((s) => s.studentId === log.studentId);
                const fee = st ? getStudentFeeSummary(st, payments) : null;
                return (
                  <div
                    key={log.id}
                    className="flex items-center justify-between gap-4 py-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-medium text-slate-900">
                          {st ? st.name : log.studentName || log.studentId}
                        </p>
                        {fee && fee.pendingBalance > 0 && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 tabular-nums">
                            <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span>Due {formatCurrencyINR(fee.pendingBalance)}</span>
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 tabular-nums">
                        Room {st ? st.roomNumber : log.roomNumber} · {log.meal} · {formatReadableDate(log.date)}
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Marked</span>
                      </span>
                      <p className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums">
                        {formatTimeFromIso(log.timestamp)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Mess Settings Modal */}
      {settingsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mess Settings"
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
        >
          <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 pb-safe shadow-xl sm:rounded-2xl sm:p-6">
            <div className="flex items-start justify-between border-b border-slate-100 pb-4">
              <h3 className="font-display text-lg font-bold text-slate-900">
                Mess Settings
              </h3>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                aria-label="Close settings"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {settingsError && (
              <div
                role="alert"
                className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
              >
                {settingsError}
              </div>
            )}

            <form onSubmit={(e) => void handleSaveSettings(e)} className="mt-4 space-y-4">
              <div>
                <label htmlFor="mess-name" className="block text-sm font-medium text-slate-700">
                  Mess / Hostel Name
                </label>
                <input
                  id="mess-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={formMessName}
                  onChange={(e) => setFormMessName(e.target.value)}
                  className="mt-1.5 block min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                />
              </div>

              <div>
                <label htmlFor="default-fee" className="block text-sm font-medium text-slate-700">
                  Default Monthly Fee (₹)
                </label>
                <input
                  id="default-fee"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={100000}
                  required
                  value={formDefaultFee}
                  onChange={(e) => setFormDefaultFee(e.target.value)}
                  className="mt-1.5 block min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 font-mono text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                />
              </div>

              {!hasEnvPasscode && (
                <div>
                  <label htmlFor="new-owner-pw" className="block text-sm font-medium text-slate-700">
                    New Owner Password (12+ characters, optional)
                  </label>
                  <input
                    id="new-owner-pw"
                    type="password"
                    minLength={12}
                    autoComplete="new-password"
                    value={formOwnerPassword}
                    onChange={(e) => setFormOwnerPassword(e.target.value)}
                    placeholder="Leave blank to keep existing"
                    className="mt-1.5 block min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                  />
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setSettingsOpen(false)}
                  className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="min-h-[44px] rounded-xl bg-emerald-700 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                >
                  {savingSettings ? 'Saving...' : 'Save Settings'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
