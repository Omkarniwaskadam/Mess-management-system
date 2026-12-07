import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock,
  IndianRupee,
  List,
  LogOut,
  Maximize2,
  QrCode,
  Receipt,
  X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useMemo, useState } from 'react';
import { useMess } from '../context/MessContext';
import type { MealType } from '../types/mess';
import {
  formatCurrencyINR,
  formatReadableDate,
  formatTimeFromIso,
  getLocalDateStr,
  getStudentFeeSummary,
} from '../utils/messHelpers';
import { AppFooter } from './AppFooter';

type MobileTab = 'id' | 'attendance' | 'payments';
type AttendanceView = 'calendar' | 'list';

export function StudentDashboard() {
  const { studentProfile, attendanceLogs, payments, logout, messSettings, ownerName } = useMess();
  const [mobileTab, setMobileTab] = useState<MobileTab>('id');
  const [attendanceView, setAttendanceView] = useState<AttendanceView>('calendar');
  const [selectedCalDate, setSelectedCalDate] = useState<string>(() => getLocalDateStr());
  const [enlargeQr, setEnlargeQr] = useState(false);

  const student = studentProfile;

  const studentLogs = useMemo(() => {
    if (!student) return [];
    return [...attendanceLogs]
      .filter((log) => log.studentId === student.studentId)
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }, [attendanceLogs, student]);

  const studentPayments = useMemo(() => {
    if (!student) return [];
    return [...payments]
      .filter((p) => p.studentId === student.studentId)
      .sort((a, b) => new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime());
  }, [payments, student]);

  const calendarData = useMemo(() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const startWeekday = firstDay.getDay();
    const daysInMonth = lastDay.getDate();

    const mealsByDate: Record<string, Set<MealType>> = {};
    for (const log of studentLogs) {
      if (!mealsByDate[log.date]) mealsByDate[log.date] = new Set();
      mealsByDate[log.date].add(log.meal);
    }

    const cells: Array<{ day: number | null; dateStr: string | null; meals?: Set<MealType> }> = [];
    for (let i = 0; i < startWeekday; i += 1) {
      cells.push({ day: null, dateStr: null });
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      cells.push({
        day,
        dateStr,
        meals: mealsByDate[dateStr],
      });
    }

    const monthLabel = now.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
    return { cells, monthLabel };
  }, [studentLogs]);

  const selectedDayLogs = useMemo(
    () => studentLogs.filter((l) => l.date === selectedCalDate),
    [studentLogs, selectedCalDate],
  );

  if (!student) {
    return null;
  }

  const feeSummary = getStudentFeeSummary(student, payments);
  const todayStr = getLocalDateStr();
  const todayMealsCount = studentLogs.filter((l) => l.date === todayStr).length;

  const renderStatusLabel = () => {
    if (feeSummary.status === 'Paid') {
      return (
        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Paid in Full</span>
        </span>
      );
    }
    if (feeSummary.status === 'Partial') {
      return (
        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-700">
          <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Partial Payment</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-red-700">
        <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>Unpaid Balance</span>
      </span>
    );
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      {/* Top Bar Contract: 3 zones */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex min-h-12 sm:min-h-14 max-w-7xl items-center justify-between gap-4 sm:gap-8 px-4 py-1 sm:px-6">
          <div className="min-w-0 shrink">
            <p className="truncate font-display text-base sm:text-lg font-bold tracking-tight text-slate-900">
              {messSettings.messName}
            </p>
            {ownerName && (
              <p className="truncate text-[11px] leading-tight text-slate-500 sm:text-xs">
                Owner: {ownerName}
              </p>
            )}
          </div>

          <nav className="hidden lg:flex items-center gap-6 text-sm text-slate-600">
            <a href="#mess-id" className="hover:text-slate-900 whitespace-nowrap shrink-0">
              Mess QR ID
            </a>
            <a href="#fee-status" className="hover:text-slate-900 whitespace-nowrap shrink-0">
              Fee Ledger
            </a>
            <a href="#attendance-history" className="hover:text-slate-900 whitespace-nowrap shrink-0">
              Attendance
            </a>
          </nav>

          <button
            type="button"
            onClick={() => void logout()}
            className="inline-flex min-h-[38px] sm:min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 sm:px-6 lg:py-8">
        {/* Student Page Header */}
        <div className="mb-5 flex flex-col justify-between gap-2 border-b border-slate-200 pb-4 sm:mb-6 sm:pb-5 sm:flex-row sm:items-end">
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-slate-500">
              Student Portal · {student.email}
            </p>
            <h1 className="mt-0.5 truncate font-display text-xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              {student.name}
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-sm text-slate-600 tabular-nums">
            <span>Room {student.roomNumber}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-slate-800">{student.studentId}</span>
            <span aria-hidden="true">·</span>
            <span>{todayMealsCount} / 3 meals today</span>
          </div>
        </div>

        {/* Deactivated Account Notice */}
        {!student.isActive && (
          <div
            role="alert"
            className="mb-5 flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
          >
            <AlertTriangle className="h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
            <span>This mess membership is currently deactivated.</span>
          </div>
        )}

        {/* Desktop 12-col layout + Mobile tab visibility */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          {/* Left Column: Digital Mess ID & QR Code */}
          <section
            id="mess-id"
            className={`lg:col-span-4 ${mobileTab === 'id' ? 'block space-y-4' : 'hidden lg:block'}`}
          >
            <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
                <div>
                  <h2 className="font-display text-base sm:text-lg font-bold text-slate-900">
                    Digital Mess ID
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setEnlargeQr(true)}
                  aria-label="Enlarge QR Code"
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
                >
                  <Maximize2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="mt-5 flex flex-col items-center">
                <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
                  <QRCodeSVG
                    value={student.studentId}
                    size={188}
                    level="M"
                    bgColor="#FFFFFF"
                    fgColor="#0F172A"
                  />
                </div>

                <div className="mt-4 w-full space-y-1 text-center">
                  <h3 className="font-display text-lg sm:text-xl font-bold text-slate-900">
                    {student.name}
                  </h3>
                  <p className="text-sm font-medium text-slate-600 tabular-nums">
                    Room {student.roomNumber} · <span className="font-mono text-slate-900">{student.studentId}</span>
                  </p>
                  <p className="text-xs text-slate-500 tabular-nums">
                    {student.phone}
                  </p>
                </div>

                <div className="mt-5 w-full border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={() => setEnlargeQr(true)}
                    className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
                  >
                    <Maximize2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Open Bright Scan Mode</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Mobile Quick Status Strip */}
            <button
              type="button"
              onClick={() => setMobileTab('payments')}
              className="flex min-h-[56px] w-full items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-left transition-colors hover:bg-slate-50 lg:hidden"
            >
              <div>
                <p className="text-xs text-slate-500">Monthly Mess Fee Status</p>
                <p className="mt-0.5 text-sm font-semibold text-slate-900 tabular-nums">
                  {feeSummary.status} · {formatCurrencyINR(feeSummary.pendingBalance)} due
                </p>
              </div>
              <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
            </button>
          </section>

          {/* Right Column: Fee Status + Attendance History */}
          <div className="space-y-6 lg:col-span-8">
            {/* Fee & Payment Status */}
            <section
              id="fee-status"
              className={`${mobileTab === 'payments' ? 'block' : 'hidden lg:block'}`}
            >
              <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                  <div>
                    <h2 className="font-display text-base sm:text-lg font-bold text-slate-900">
                      Monthly Fee &amp; Payment Status
                    </h2>
                  </div>
                  {renderStatusLabel()}
                </div>

                <div className="mt-4 grid grid-cols-3 gap-3 border-b border-slate-100 pb-4 sm:mt-5 sm:gap-4 sm:pb-5">
                  <div>
                    <p className="text-[11px] sm:text-xs font-medium text-slate-500">Monthly Fee</p>
                    <p className="mt-1 font-mono text-lg sm:text-2xl font-semibold text-slate-900 tabular-nums">
                      {formatCurrencyINR(feeSummary.monthlyFee)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] sm:text-xs font-medium text-slate-500">Paid</p>
                    <p className="mt-1 font-mono text-lg sm:text-2xl font-semibold text-emerald-700 tabular-nums">
                      {formatCurrencyINR(feeSummary.totalPaid)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] sm:text-xs font-medium text-slate-500">Balance</p>
                    <p
                      className={`mt-1 font-mono text-lg sm:text-2xl font-semibold tabular-nums ${
                        feeSummary.pendingBalance > 0 ? 'text-red-700' : 'text-slate-900'
                      }`}
                    >
                      {formatCurrencyINR(feeSummary.pendingBalance)}
                    </p>
                  </div>
                </div>

                {feeSummary.pendingBalance > 0 && (
                  <div className="mt-4 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs text-amber-900">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                    <p>
                      Pending balance:{' '}
                      <span className="font-mono font-semibold tabular-nums">
                        {formatCurrencyINR(feeSummary.pendingBalance)}
                      </span>
                    </p>
                  </div>
                )}

                <div className="mt-5">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Payment History ({studentPayments.length})
                  </h3>

                  {studentPayments.length === 0 ? (
                    <div className="mt-3 rounded-xl border border-dashed border-slate-200 py-8 text-center">
                      <p className="text-sm text-slate-500">No payments recorded yet.</p>
                    </div>
                  ) : (
                    <div className="mt-3 divide-y divide-slate-100">
                      {studentPayments.map((pay) => (
                        <div
                          key={pay.id}
                          className="flex items-center justify-between gap-3 py-3"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-slate-900">
                              {pay.method} Payment
                            </p>
                            <p className="truncate text-xs text-slate-500">
                              {formatReadableDate(pay.date)} · {pay.remarks}
                            </p>
                          </div>
                          <span className="font-mono text-sm font-semibold text-emerald-700 whitespace-nowrap shrink-0 tabular-nums">
                            +{formatCurrencyINR(pay.amount)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* Attendance History */}
            <section
              id="attendance-history"
              className={`${mobileTab === 'attendance' ? 'block' : 'hidden lg:block'}`}
            >
              <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <h2 className="font-display text-base sm:text-lg font-bold text-slate-900">
                      Meal Attendance History
                    </h2>
                    <p className="text-xs text-slate-500 tabular-nums">
                      {studentLogs.length} meals attended · {calendarData.monthLabel}
                    </p>
                  </div>

                  <div className="flex rounded-lg bg-slate-100 p-1">
                    <button
                      type="button"
                      onClick={() => setAttendanceView('calendar')}
                      className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                        attendanceView === 'calendar'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Calendar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setAttendanceView('list')}
                      className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                        attendanceView === 'list'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <List className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>List</span>
                    </button>
                  </div>
                </div>

                {attendanceView === 'calendar' ? (
                  <div className="mt-4">
                    <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs text-slate-500">
                      <span>B = Breakfast · L = Lunch · D = Dinner</span>
                      <span className="font-medium text-slate-700">{calendarData.monthLabel}</span>
                    </div>

                    <div className="grid grid-cols-7 gap-1 sm:gap-1.5 text-center text-[11px] font-medium text-slate-500">
                      {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((dayLetter, i) => (
                        <div key={`${dayLetter}-${i}`} className="py-1 sm:hidden">
                          {dayLetter}
                        </div>
                      ))}
                      {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((dayName) => (
                        <div key={dayName} className="hidden py-1 sm:block">
                          {dayName}
                        </div>
                      ))}
                    </div>

                    <div className="mt-1 grid grid-cols-7 gap-1 sm:gap-1.5">
                      {calendarData.cells.map((cell, idx) => {
                        if (!cell.day || !cell.dateStr) {
                          return <div key={`empty-${idx}`} className="h-12 sm:h-14 rounded-lg bg-slate-50/60" />;
                        }
                        const isToday = cell.dateStr === todayStr;
                        const isSelected = cell.dateStr === selectedCalDate;
                        const hasB = cell.meals?.has('Breakfast');
                        const hasL = cell.meals?.has('Lunch');
                        const hasD = cell.meals?.has('Dinner');
                        const anyMeal = Boolean(hasB || hasL || hasD);

                        return (
                          <button
                            key={cell.dateStr}
                            type="button"
                            onClick={() => setSelectedCalDate(cell.dateStr!)}
                            className={`flex h-12 sm:h-14 flex-col justify-between rounded-lg border p-1 sm:p-1.5 text-left transition-colors ${
                              isSelected
                                ? 'border-emerald-700 bg-emerald-50/60 ring-1 ring-emerald-700'
                                : isToday
                                ? 'border-emerald-500 bg-emerald-50/30'
                                : anyMeal
                                ? 'border-slate-200 bg-white hover:border-slate-300'
                                : 'border-slate-100 bg-slate-50/50 hover:border-slate-200'
                            }`}
                          >
                            <span
                              className={`font-mono text-[10px] sm:text-[11px] tabular-nums ${
                                isToday || isSelected ? 'font-bold text-emerald-800' : 'text-slate-600'
                              }`}
                            >
                              {cell.day}
                            </span>
                            <div className="flex items-center justify-center sm:justify-start gap-0.5 sm:gap-1 font-mono text-[9px] sm:text-[10px] font-semibold">
                              <span className={hasB ? 'text-emerald-700' : 'text-slate-300'}>B</span>
                              <span className={hasL ? 'text-emerald-700' : 'text-slate-300'}>L</span>
                              <span className={hasD ? 'text-emerald-700' : 'text-slate-300'}>D</span>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                      <p className="text-xs font-semibold text-slate-800 tabular-nums">
                        {formatReadableDate(selectedCalDate)}
                      </p>
                      {selectedDayLogs.length === 0 ? (
                        <p className="mt-1 text-xs text-slate-500">
                          No meals recorded on this date.
                        </p>
                      ) : (
                        <div className="mt-2 flex flex-wrap gap-3 text-xs">
                          {selectedDayLogs.map((l) => (
                            <span
                              key={l.id}
                              className="inline-flex items-center gap-1 font-medium text-emerald-800 tabular-nums"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span>{l.meal}</span>
                              <span className="font-mono text-slate-500">
                                ({formatTimeFromIso(l.timestamp)})
                              </span>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="mt-4">
                    {studentLogs.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-200 py-8 text-center">
                        <p className="text-sm text-slate-500">No meal scans logged yet.</p>
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {studentLogs.map((log) => (
                          <div
                            key={log.id}
                            className="flex items-center justify-between gap-4 py-3"
                          >
                            <div>
                              <p className="text-sm font-medium text-slate-900">
                                {log.meal}
                              </p>
                              <p className="text-xs text-slate-500 tabular-nums">
                                {formatReadableDate(log.date)}
                              </p>
                            </div>
                            <div className="text-right">
                              <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Present</span>
                              </span>
                              <p className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums">
                                {formatTimeFromIso(log.timestamp)}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </section>
          </div>
        </div>
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Student dashboard navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 pb-safe backdrop-blur-md lg:hidden"
      >
        <div className="grid h-14 grid-cols-3 items-center">
          <button
            type="button"
            onClick={() => setMobileTab('id')}
            className={`flex h-full min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
              mobileTab === 'id' ? 'text-emerald-700' : 'text-slate-500'
            }`}
          >
            <QrCode className="h-5 w-5" aria-hidden="true" />
            <span>Mess ID</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('attendance')}
            className={`flex h-full min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
              mobileTab === 'attendance' ? 'text-emerald-700' : 'text-slate-500'
            }`}
          >
            <CalendarDays className="h-5 w-5" aria-hidden="true" />
            <span>Attendance</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('payments')}
            className={`flex h-full min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
              mobileTab === 'payments' ? 'text-emerald-700' : 'text-slate-500'
            }`}
          >
            <Receipt className="h-5 w-5" aria-hidden="true" />
            <span>Payments</span>
          </button>
        </div>
      </nav>

      <AppFooter mobileOffsetBreakpoint="lg" />

      {/* Fullscreen High-Contrast QR Scan Modal */}
      {enlargeQr && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Enlarged QR Mess ID"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-xs"
        >
          <div className="max-h-[92dvh] w-full max-w-sm overflow-y-auto rounded-3xl bg-white p-6 text-center shadow-xl">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">
                MESS COUNTER QR
              </span>
              <button
                type="button"
                onClick={() => setEnlargeQr(false)}
                aria-label="Close enlarged QR view"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-slate-600 hover:bg-slate-100"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 flex justify-center rounded-2xl border border-slate-200 bg-white p-5">
              <QRCodeSVG
                value={student.studentId}
                size={230}
                level="M"
                bgColor="#FFFFFF"
                fgColor="#0F172A"
              />
            </div>

            <h3 className="mt-5 font-display text-2xl font-bold text-slate-900">
              {student.name}
            </h3>
            <p className="mt-1 font-mono text-base font-medium text-slate-700 tabular-nums">
              Room {student.roomNumber} · {student.studentId}
            </p>
            <p className="mt-2 inline-flex items-center gap-1 text-xs text-slate-500">
              <IndianRupee className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Fee Status: {feeSummary.status}</span>
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
