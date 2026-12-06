import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  IndianRupee,
  Search,
  X,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { useMess } from '../../context/MessContext';
import type { PaymentMethod, PaymentStatus, Student } from '../../types/mess';
import {
  formatCurrencyINR,
  getLocalDateStr,
  getStudentFeeSummary,
} from '../../utils/messHelpers';

type StatusFilter = 'All' | PaymentStatus;

export function PaymentManagementTab() {
  const { students, payments, recordPayment } = useMess();

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All');

  const [modalStudent, setModalStudent] = useState<Student | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(() => getLocalDateStr());
  const [payMethod, setPayMethod] = useState<PaymentMethod>('UPI');
  const [payRemarks, setPayRemarks] = useState('');
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [successToast, setSuccessToast] = useState<string | null>(null);

  const enrichedRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students
      .filter((s) => s.isActive && s.isApproved)
      .map((student) => ({
        student,
        summary: getStudentFeeSummary(student, payments),
      }))
      .filter(({ student, summary }) => {
        if (statusFilter !== 'All' && summary.status !== statusFilter) {
          return false;
        }
        if (!q) return true;
        return (
          student.name.toLowerCase().includes(q) ||
          student.roomNumber.toLowerCase().includes(q) ||
          student.studentId.toLowerCase().includes(q)
        );
      });
  }, [students, payments, searchQuery, statusFilter]);

  const openPaymentModal = (student: Student) => {
    const summary = getStudentFeeSummary(student, payments);
    setModalStudent(student);
    setPayAmount(summary.pendingBalance > 0 ? String(summary.pendingBalance) : '1000');
    setPayDate(getLocalDateStr());
    setPayMethod('UPI');
    setPayRemarks('');
    setModalError(null);
  };

  const handleSavePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalStudent || saving) return;
    const numericAmount = Number(payAmount);
    if (!numericAmount || numericAmount <= 0 || Number.isNaN(numericAmount)) {
      setModalError('Please enter a valid payment amount greater than ₹0.');
      return;
    }
    if (!payDate) {
      setModalError('Please select a payment date.');
      return;
    }

    setSaving(true);
    setModalError(null);
    try {
      const res = await recordPayment({
        studentId: modalStudent.studentId,
        amount: numericAmount,
        date: payDate,
        method: payMethod,
        remarks: payRemarks,
      });

      if (!res.ok) {
        setModalError(res.error || 'Could not record payment.');
        return;
      }

      setSuccessToast(
        `Recorded ${formatCurrencyINR(numericAmount)} (${payMethod}) for ${modalStudent.name}`,
      );
      setModalStudent(null);
      setTimeout(() => setSuccessToast(null), 4000);
    } finally {
      setSaving(false);
    }
  };

  const renderStatus = (status: PaymentStatus) => {
    if (status === 'Paid') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Paid</span>
        </span>
      );
    }
    if (status === 'Partial') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
          <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Partial</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Unpaid</span>
      </span>
    );
  };

  return (
    <div className="space-y-5">
      {successToast && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />
            <span>{successToast}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessToast(null)}
            aria-label="Dismiss notification"
            className="text-emerald-800 hover:text-emerald-950"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Search & Status Filter Toolbar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
        <div className="flex flex-col justify-between gap-3.5 lg:flex-row lg:items-center">
          <div className="relative flex-1 lg:max-w-sm">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name, room, or Student ID..."
              aria-label="Search students for payments"
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
            />
          </div>

          <div className="grid grid-cols-4 gap-1 rounded-xl bg-slate-100 p-1 sm:flex">
            {(['All', 'Paid', 'Partial', 'Unpaid'] as StatusFilter[]).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`min-h-[40px] sm:min-h-[36px] rounded-lg px-2 sm:px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  statusFilter === status
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Desktop Table */}
      <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white md:block">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="px-5 py-3.5">Student</th>
                <th className="px-4 py-3.5">Room No.</th>
                <th className="px-4 py-3.5 text-right">Monthly Fee</th>
                <th className="px-4 py-3.5 text-right">Amount Paid</th>
                <th className="px-4 py-3.5 text-right">Pending Balance</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {enrichedRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-sm text-slate-500">
                    No matching students found.
                  </td>
                </tr>
              ) : (
                enrichedRows.map(({ student, summary }) => (
                  <tr key={student.studentId} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-slate-900">{student.name}</p>
                      <p className="font-mono text-xs text-slate-500">{student.studentId}</p>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs font-medium text-slate-700">
                      {student.roomNumber}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-slate-700 tabular-nums">
                      {formatCurrencyINR(summary.monthlyFee)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono font-medium text-emerald-700 tabular-nums">
                      {formatCurrencyINR(summary.totalPaid)}
                    </td>
                    <td
                      className={`px-4 py-3.5 text-right font-mono font-semibold tabular-nums ${
                        summary.pendingBalance > 0 ? 'text-red-700' : 'text-slate-600'
                      }`}
                    >
                      {formatCurrencyINR(summary.pendingBalance)}
                    </td>
                    <td className="px-4 py-3.5">{renderStatus(summary.status)}</td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => openPaymentModal(student)}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white whitespace-nowrap transition-colors hover:bg-emerald-800"
                      >
                        <IndianRupee className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Record Payment</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile Cards */}
      <div className="space-y-3 md:hidden">
        {enrichedRows.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            No matching students found.
          </div>
        ) : (
          enrichedRows.map(({ student, summary }) => (
            <div
              key={student.studentId}
              className="rounded-2xl border border-slate-200 bg-white p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-display text-base font-bold text-slate-900">
                    {student.name}
                  </p>
                  <p className="text-xs text-slate-500 tabular-nums">
                    Room {student.roomNumber} · <span className="font-mono">{student.studentId}</span>
                  </p>
                </div>
                {renderStatus(summary.status)}
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 border-y border-slate-100 py-3 text-xs">
                <div>
                  <span className="text-slate-500">Fee</span>
                  <p className="mt-0.5 font-mono font-medium text-slate-900 tabular-nums">
                    {formatCurrencyINR(summary.monthlyFee)}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">Paid</span>
                  <p className="mt-0.5 font-mono font-medium text-emerald-700 tabular-nums">
                    {formatCurrencyINR(summary.totalPaid)}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">Balance</span>
                  <p
                    className={`mt-0.5 font-mono font-semibold tabular-nums ${
                      summary.pendingBalance > 0 ? 'text-red-700' : 'text-slate-900'
                    }`}
                  >
                    {formatCurrencyINR(summary.pendingBalance)}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => openPaymentModal(student)}
                className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                <IndianRupee className="h-4 w-4" aria-hidden="true" />
                <span>Record Payment</span>
              </button>
            </div>
          ))
        )}
      </div>

      {/* Record Payment Modal */}
      {modalStudent && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Record payment for ${modalStudent.name}`}
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
        >
          <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 pb-safe shadow-xl sm:rounded-2xl sm:p-6">
            <div className="flex items-start justify-between border-b border-slate-100 pb-4">
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900">
                  Record Mess Payment
                </h3>
                <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                  {modalStudent.name} · Room {modalStudent.roomNumber} · {modalStudent.studentId}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalStudent(null)}
                aria-label="Close payment modal"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {(() => {
              const summary = getStudentFeeSummary(modalStudent, payments);
              return (
                <div className="mt-4 flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 text-xs">
                  <span className="text-slate-600">Current Pending Balance</span>
                  <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                    {formatCurrencyINR(summary.pendingBalance)}
                  </span>
                </div>
              );
            })()}

            {modalError && (
              <div
                role="alert"
                className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
              >
                {modalError}
              </div>
            )}

            <form onSubmit={(e) => void handleSavePayment(e)} className="mt-4 space-y-4">
              <div>
                <label htmlFor="pay-amount" className="block text-sm font-medium text-slate-700">
                  Amount (₹)
                </label>
                <input
                  id="pay-amount"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={100000}
                  step={1}
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="mt-1.5 block min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 font-mono text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="pay-date" className="block text-sm font-medium text-slate-700">
                    Payment Date
                  </label>
                  <input
                    id="pay-date"
                    type="date"
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className="mt-1.5 block min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                  />
                </div>
                <div>
                  <label htmlFor="pay-method" className="block text-sm font-medium text-slate-700">
                    Payment Method
                  </label>
                  <select
                    id="pay-method"
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                    className="mt-1.5 block min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                  >
                    <option value="UPI">UPI</option>
                    <option value="Cash">Cash</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="pay-remarks" className="block text-sm font-medium text-slate-700">
                  Remarks (optional)
                </label>
                <input
                  id="pay-remarks"
                  type="text"
                  maxLength={200}
                  value={payRemarks}
                  onChange={(e) => setPayRemarks(e.target.value)}
                  placeholder="Receipt or transaction note"
                  className="mt-1.5 block min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalStudent(null)}
                  className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[44px] rounded-xl bg-emerald-700 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                >
                  {saving ? 'Saving...' : 'Save Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
