import {
  CheckCircle2,
  Pencil,
  Plus,
  QrCode,
  Search,
  Trash2,
  UserCheck,
  UserMinus,
  X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import React, { useMemo, useState } from 'react';
import { useMess } from '../../context/MessContext';
import type { Student } from '../../types/mess';
import { formatCurrencyINR } from '../../utils/messHelpers';

type DirectoryFilter = 'all' | 'active' | 'inactive' | 'pending';

export function StudentDirectoryTab() {
  const {
    students,
    messSettings,
    addStudentByAdmin,
    updateStudent,
    toggleStudentActive,
    deleteStudent,
  } = useMess();

  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<DirectoryFilter>('all');

  const [qrStudent, setQrStudent] = useState<Student | null>(null);
  const [editStudent, setEditStudent] = useState<Student | null>(null);
  const [confirmDeleteStudent, setConfirmDeleteStudent] = useState<Student | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);

  // Add form state
  const [addName, setAddName] = useState('');
  const [addRoom, setAddRoom] = useState('');
  const [addPhone, setAddPhone] = useState('');
  const [addEmail, setAddEmail] = useState('');
  const [addPassword, setAddPassword] = useState('');
  const [addFee, setAddFee] = useState(String(messSettings.defaultMonthlyFee));
  const [addError, setAddError] = useState<string | null>(null);

  // Edit form state
  const [editName, setEditName] = useState('');
  const [editRoom, setEditRoom] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editNewPassword, setEditNewPassword] = useState('');
  const [editFee, setEditFee] = useState('3000');
  const [editError, setEditError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter((s) => {
      if (filter === 'active' && (!s.isActive || !s.isApproved)) return false;
      if (filter === 'inactive' && (s.isActive || !s.isApproved)) return false;
      if (filter === 'pending' && s.isApproved) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.roomNumber.toLowerCase().includes(q) ||
        s.studentId.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q)
      );
    });
  }, [students, searchQuery, filter]);

  const handleApproveStudent = async (student: Student) => {
    setActionError(null);
    const result = await updateStudent(student.studentId, { isApproved: true });
    if (!result.ok) {
      setActionError(result.error || 'Could not approve student.');
    }
  };

  const openAddModal = () => {
    setAddName('');
    setAddRoom('');
    setAddPhone('');
    setAddEmail('');
    setAddPassword('');
    setAddFee(String(messSettings.defaultMonthlyFee));
    setAddError(null);
    setAddModalOpen(true);
  };

  const handleSaveAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setAddError(null);
    setSubmitting(true);
    try {
      const res = await addStudentByAdmin({
        name: addName,
        roomNumber: addRoom,
        phone: addPhone,
        email: addEmail,
        monthlyFee: Number(addFee) || 0,
        password: addPassword || undefined,
      });
      if (!res.ok) {
        setAddError(res.error || 'Could not add student.');
        return;
      }
      setAddModalOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  const openEditModal = (student: Student) => {
    setEditStudent(student);
    setEditName(student.name);
    setEditRoom(student.roomNumber);
    setEditPhone(student.phone);
    setEditEmail(student.email);
    setEditNewPassword('');
    setEditFee(String(student.monthlyFee));
    setEditError(null);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editStudent || submitting) return;
    if (!editName.trim() || !editRoom.trim() || !editPhone.trim()) {
      setEditError('Name, room number, and phone number are required.');
      return;
    }
    const feeNum = Number(editFee);
    if (Number.isNaN(feeNum) || feeNum < 0) {
      setEditError('Monthly fee must be a valid non-negative number.');
      return;
    }

    setEditError(null);
    setSubmitting(true);
    try {
      const res = await updateStudent(editStudent.studentId, {
        name: editName.trim(),
        roomNumber: editRoom.trim().toUpperCase(),
        phone: editPhone.trim(),
        email: editEmail.trim().toLowerCase(),
        monthlyFee: Math.round(feeNum),
        newPassword: editNewPassword || undefined,
      });
      if (!res.ok) {
        setEditError(res.error || 'Could not update student.');
        return;
      }
      setEditStudent(null);
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteStudent || submitting) return;
    setSubmitting(true);
    try {
      await deleteStudent(confirmDeleteStudent.studentId);
      setConfirmDeleteStudent(null);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {actionError && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {actionError}
        </div>
      )}
      {/* Toolbar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
        <div className="flex flex-col justify-between gap-3.5 lg:flex-row lg:items-center">
          <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1 lg:max-w-sm">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search student directory..."
                aria-label="Search student directory"
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
              />
            </div>

            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 hover:bg-emerald-800"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add Student</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 sm:flex">
            {(
              [
                { id: 'all', label: `All (${students.length})` },
                {
                  id: 'pending',
                  label: `Pending (${students.filter((s) => !s.isApproved).length})`,
                },
                {
                  id: 'active',
                  label: `Active (${students.filter((s) => s.isActive && s.isApproved).length})`,
                },
                {
                  id: 'inactive',
                  label: `Inactive (${students.filter((s) => !s.isActive && s.isApproved).length})`,
                },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={`min-h-[40px] sm:min-h-[36px] rounded-lg px-2 sm:px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  filter === item.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Desktop Directory Table */}
      <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white lg:block">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="px-5 py-3.5">Student</th>
                <th className="px-4 py-3.5">Room No.</th>
                <th className="px-4 py-3.5">Contact</th>
                <th className="px-4 py-3.5 text-right">Monthly Fee</th>
                <th className="px-4 py-3.5">Membership</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-sm text-slate-500">
                    No students found.
                  </td>
                </tr>
              ) : (
                filteredStudents.map((st) => (
                  <tr key={st.studentId} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-slate-900">{st.name}</p>
                      <p className="font-mono text-xs text-slate-500">{st.studentId}</p>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs font-medium text-slate-700">
                      {st.roomNumber}
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="text-xs text-slate-800 tabular-nums">{st.phone}</p>
                      {st.email && <p className="text-xs text-slate-500">{st.email}</p>}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-slate-700 tabular-nums">
                      {formatCurrencyINR(st.monthlyFee)}
                    </td>
                    <td className="px-4 py-3.5">
                      {!st.isApproved ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
                          <span>Pending approval</span>
                        </span>
                      ) : st.isActive ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>Active</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                          <UserMinus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>Deactivated</span>
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-2">
                        {!st.isApproved && (
                          <button
                            type="button"
                            onClick={() => void handleApproveStudent(st)}
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100"
                          >
                            <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Approve</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setQrStudent(st)}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>QR</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(st)}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void toggleStudentActive(st.studentId)}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          {!st.isApproved ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 shrink-0">
                              <span>Pending</span>
                            </span>
                          ) : st.isActive ? (
                            <>
                              <UserMinus className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
                              <span>Deactivate</span>
                            </>
                          ) : (
                            <>
                              <UserCheck className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                              <span>Reactivate</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteStudent(st)}
                          aria-label={`Remove ${st.name}`}
                          className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile & Tablet Directory Cards */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:hidden">
        {filteredStudents.length === 0 ? (
          <div className="col-span-full rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            No students found.
          </div>
        ) : (
          filteredStudents.map((st) => (
            <div
              key={st.studentId}
              className="rounded-2xl border border-slate-200 bg-white p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-display text-base font-bold text-slate-900">
                    {st.name}
                  </p>
                  <p className="text-xs text-slate-500 tabular-nums">
                    Room {st.roomNumber} · <span className="font-mono">{st.studentId}</span>
                  </p>
                </div>
                {st.isActive ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 shrink-0">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Active</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 shrink-0">
                    <UserMinus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Inactive</span>
                  </span>
                )}
              </div>

              <div className="mt-3 space-y-1 border-y border-slate-100 py-3 text-xs text-slate-600">
                <p className="tabular-nums">
                  {st.phone}
                  {st.email ? ` · ${st.email}` : ''}
                </p>
                <p className="font-mono font-medium text-slate-900 tabular-nums">
                  Monthly Fee: {formatCurrencyINR(st.monthlyFee)}
                </p>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2">
                {!st.isApproved && (
                  <button
                    type="button"
                    onClick={() => void handleApproveStudent(st)}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 hover:bg-emerald-100"
                  >
                    <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Approve</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setQrStudent(st)}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>View QR</span>
                </button>
                <button
                  type="button"
                  onClick={() => openEditModal(st)}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => void toggleStudentActive(st.studentId)}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  {st.isActive ? 'Deactivate' : 'Reactivate'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteStudent(st)}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-100"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Remove</span>
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Add Student Modal */}
      {addModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Add new student"
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
        >
          <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 pb-safe shadow-xl sm:rounded-2xl sm:p-6">
            <div className="flex items-start justify-between border-b border-slate-100 pb-4">
              <h3 className="font-display text-lg font-bold text-slate-900">
                Add Student
              </h3>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                aria-label="Close add student modal"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {addError && (
              <div
                role="alert"
                className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
              >
                {addError}
              </div>
            )}

            <form onSubmit={(e) => void handleSaveAdd(e)} className="mt-4 space-y-4">
              <div>
                <label htmlFor="add-name" className="block text-sm font-medium text-slate-700">
                  Full Name
                </label>
                <input
                  id="add-name"
                  type="text"
                  required
                  value={addName}
                  onChange={(e) => setAddName(e.target.value)}
                  className="mt-1.5 block min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="add-room" className="block text-sm font-medium text-slate-700">
                    Room Number
                  </label>
                  <input
                    id="add-room"
                    type="text"
                    required
                    value={addRoom}
                    onChange={(e) => setAddRoom(e.target.value)}
                    className="mt-1.5 block min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                  />
                </div>
                <div>
                  <label htmlFor="add-fee" className="block text-sm font-medium text-slate-700">
                    Monthly Fee (₹)
                  </label>
                  <input
                    id="add-fee"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={100000}
                    required
                    value={addFee}
                    onChange={(e) => setAddFee(e.target.value)}
                    className="mt-1.5 block min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 font-mono text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="add-phone" className="block text-sm font-medium text-slate-700">
                  Phone Number
                </label>
                <input
                  id="add-phone"
                  type="tel"
                  inputMode="tel"
                  required
                  value={addPhone}
                  onChange={(e) => setAddPhone(e.target.value)}
                  className="mt-1.5 block min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                />
              </div>

              <div>
                <label htmlFor="add-email" className="block text-sm font-medium text-slate-700">
                  Email Address (optional)
                </label>
                <input
                  id="add-email"
                  type="email"
                  value={addEmail}
                  onChange={(e) => setAddEmail(e.target.value)}
                  className="mt-1.5 block min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                />
              </div>

              <div>
                <label htmlFor="add-password" className="block text-sm font-medium text-slate-700">
                  Login Password (optional)
                </label>
                <input
                  id="add-password"
                  type="password"
                  minLength={12}
                  autoComplete="new-password"
                  value={addPassword}
                  onChange={(e) => setAddPassword(e.target.value)}
                  placeholder="Minimum 12 characters"
                  className="mt-1.5 block min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[44px] rounded-xl bg-emerald-700 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                >
                  {submitting ? 'Adding...' : 'Add Student'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View QR Modal */}
      {qrStudent && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`QR code for ${qrStudent.name}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-display text-base font-bold text-slate-900">
                Student Mess QR ID
              </h3>
              <button
                type="button"
                onClick={() => setQrStudent(null)}
                aria-label="Close QR modal"
                className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-5 flex justify-center rounded-2xl border border-slate-200 bg-white p-5">
              <QRCodeSVG
                value={qrStudent.studentId}
                size={210}
                level="M"
                bgColor="#FFFFFF"
                fgColor="#0F172A"
              />
            </div>

            <h4 className="mt-4 font-display text-xl font-bold text-slate-900">
              {qrStudent.name}
            </h4>
            <p className="mt-1 font-mono text-sm text-slate-600 tabular-nums">
              Room {qrStudent.roomNumber} · {qrStudent.studentId}
            </p>

            <div className="mt-5">
              <button
                type="button"
                onClick={() => setQrStudent(null)}
                className="min-h-[44px] w-full rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Student Details Modal */}
      {editStudent && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Edit details for ${editStudent.name}`}
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
        >
          <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 pb-safe shadow-xl sm:rounded-2xl sm:p-6">
            <div className="flex items-start justify-between border-b border-slate-100 pb-4">
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900">
                  Edit Student Details
                </h3>
                <p className="font-mono text-xs text-slate-500">
                  {editStudent.studentId}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditStudent(null)}
                aria-label="Close edit modal"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {editError && (
              <div
                role="alert"
                className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
              >
                {editError}
              </div>
            )}

            <form onSubmit={(e) => void handleSaveEdit(e)} className="mt-4 space-y-4">
              <div>
                <label htmlFor="edit-name" className="block text-sm font-medium text-slate-700">
                  Full Name
                </label>
                <input
                  id="edit-name"
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="mt-1.5 block min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="edit-room" className="block text-sm font-medium text-slate-700">
                    Room Number
                  </label>
                  <input
                    id="edit-room"
                    type="text"
                    value={editRoom}
                    onChange={(e) => setEditRoom(e.target.value)}
                    className="mt-1.5 block min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                  />
                </div>
                <div>
                  <label htmlFor="edit-fee" className="block text-sm font-medium text-slate-700">
                    Monthly Fee (₹)
                  </label>
                  <input
                    id="edit-fee"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={100000}
                    step={50}
                    value={editFee}
                    onChange={(e) => setEditFee(e.target.value)}
                    className="mt-1.5 block min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 font-mono text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="edit-phone" className="block text-sm font-medium text-slate-700">
                  Phone Number
                </label>
                <input
                  id="edit-phone"
                  type="tel"
                  inputMode="tel"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="mt-1.5 block min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                />
              </div>

              <div>
                <label htmlFor="edit-email" className="block text-sm font-medium text-slate-700">
                  Email Address
                </label>
                <input
                  id="edit-email"
                  type="email"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  className="mt-1.5 block min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                />
              </div>

              <div>
                <label htmlFor="edit-password" className="block text-sm font-medium text-slate-700">
                  New Login Password (optional)
                </label>
                <input
                  id="edit-password"
                  type="password"
                  minLength={12}
                  autoComplete="new-password"
                  value={editNewPassword}
                  onChange={(e) => setEditNewPassword(e.target.value)}
                  placeholder="Leave blank to keep existing"
                  className="mt-1.5 block min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditStudent(null)}
                  className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[44px] rounded-xl bg-emerald-700 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                >
                  {submitting ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Remove Student Modal */}
      {confirmDeleteStudent && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm remove student"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="font-display text-lg font-bold text-slate-900">
              Remove Student?
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              This will permanently remove{' '}
              <strong className="text-slate-900">{confirmDeleteStudent.name}</strong> (
              <span className="font-mono">{confirmDeleteStudent.studentId}</span>) along with their attendance and payment records.
            </p>
            <div className="mt-5 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmDeleteStudent(null)}
                className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                disabled={submitting}
                className="min-h-[44px] rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {submitting ? 'Removing...' : 'Remove'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
