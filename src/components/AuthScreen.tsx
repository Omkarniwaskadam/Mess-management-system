import { ArrowRight, Eye, EyeOff, KeyRound, QrCode, ShieldCheck, UserCheck, Utensils } from 'lucide-react';
import React, { useRef, useState } from 'react';
import { useMess } from '../context/MessContext';
import type { PortalRole } from '../types/mess';
import { AppFooter } from './AppFooter';

type StudentAuthMode = 'login' | 'register';

type PasswordFieldProps = {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  autoComplete: 'current-password' | 'new-password';
  minLength?: number;
};

function PasswordField({
  id,
  label,
  value,
  onChange,
  placeholder,
  autoComplete,
  minLength,
}: PasswordFieldProps) {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-slate-700">
        {label}
      </label>
      <div className="relative mt-1.5">
        <input
          id={id}
          type={showPassword ? 'text' : 'password'}
          required
          minLength={minLength}
          autoComplete={autoComplete}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          className="block min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 pr-11 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
        />
        <button
          type="button"
          onClick={() => setShowPassword((visible) => !visible)}
          className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-xl text-slate-500 transition-colors hover:text-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700/40"
          aria-label={`${showPassword ? 'Hide' : 'Show'} ${label}`}
          aria-pressed={showPassword}
        >
          {showPassword ? (
            <EyeOff className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Eye className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>
    </div>
  );
}

export function AuthScreen() {
  const {
    bootstrapStatus,
    portalRole,
    setPortalRole,
    setupOwner,
    loginOwner,
    registerStudent,
    loginStudent,
    messSettings,
    ownerName,
  } = useMess();

  const [studentMode, setStudentMode] = useState<StudentAuthMode>('login');
  const cardRef = useRef<HTMLDivElement | null>(null);

  // Student Login
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Student Registration
  const [regName, setRegName] = useState('');
  const [regRoom, setRegRoom] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');

  // Owner Auth (Login / Initial Setup)
  const [ownerNameInput, setOwnerNameInput] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [setupPassword, setSetupPassword] = useState('');
  const [setupConfirm, setSetupConfirm] = useState('');
  const [setupMessName, setSetupMessName] = useState(messSettings.messName);
  const [setupMonthlyFee, setSetupMonthlyFee] = useState(String(messSettings.defaultMonthlyFee));

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  const handleRoleSwitch = (nextRole: PortalRole) => {
    setPortalRole(nextRole);
    setFormError(null);
    setFormSuccess(null);
  };

  const handleStudentLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setFormError(null);
    setSubmitting(true);
    try {
      const res = await loginStudent({
        identifier: loginIdentifier,
        password: loginPassword,
      });
      if (!res.ok) {
        setFormError(res.error || 'Could not sign in.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleStudentRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setFormError(null);
    setFormSuccess(null);
    setSubmitting(true);
    try {
      const res = await registerStudent({
        name: regName,
        roomNumber: regRoom,
        phone: regPhone,
        email: regEmail,
        password: regPassword,
      });
      if (!res.ok) {
        setFormError(res.error || 'Could not register.');
      } else {
        setLoginIdentifier(regEmail);
        setStudentMode('login');
        setFormSuccess(
          `Registration submitted${res.student?.studentId ? ` for Mess ID ${res.student.studentId}` : ''}. The mess owner must approve your account before you can sign in.`,
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleOwnerLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setFormError(null);
    setSubmitting(true);
    try {
      const res = await loginOwner({
        password: ownerPassword,
        ownerName: ownerNameInput,
        messName: setupMessName,
      });
      if (!res.ok) {
        setFormError(res.error || 'Incorrect password.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleOwnerSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setFormError(null);
    if (setupPassword.length < 12) {
      setFormError('Password must be at least 12 characters.');
      return;
    }
    if (setupPassword !== setupConfirm) {
      setFormError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await setupOwner({
        password: setupPassword,
        ownerName: ownerNameInput,
        messName: setupMessName,
        defaultMonthlyFee: Number(setupMonthlyFee) || 0,
      });
      if (!res.ok) {
        setFormError(res.error || 'Could not complete setup.');
      }
    } finally {
      setSubmitting(false);
    }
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

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => handleRoleSwitch('student')}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 ${
                portalRole === 'student' ? 'text-emerald-800 underline underline-offset-4' : ''
              }`}
            >
              Student Portal
            </button>
            <button
              type="button"
              onClick={() => handleRoleSwitch('owner')}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 ${
                portalRole === 'owner' ? 'text-emerald-800 underline underline-offset-4' : ''
              }`}
            >
              Mess Owner
            </button>
          </nav>

          <button
            type="button"
            onClick={() => cardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
            className="inline-flex min-h-[38px] sm:min-h-[40px] items-center gap-2 rounded-lg bg-emerald-700 px-3.5 sm:px-4 py-1.5 sm:py-2 text-xs font-medium text-white whitespace-nowrap shrink-0 transition-colors hover:bg-emerald-800"
          >
            Sign In
          </button>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-7xl flex-1 items-center px-4 py-6 sm:px-6 lg:py-12">
        <div className="grid w-full grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
          {/* Brand Summary Column */}
          <div className="order-2 flex flex-col justify-center space-y-6 lg:order-1 lg:col-span-6">
            <div className="space-y-3">
              <p className="text-xs sm:text-sm font-medium text-emerald-800">
                Hostel Mess Management
              </p>
              <h1
                className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-4xl lg:text-[2.75rem] lg:leading-[1.12]"
                style={{ textWrap: 'balance' }}
              >
                Digital Mess IDs, Instant Meal Check-In, and Clear Fee Ledgers.
              </h1>
              <p className="max-w-xl text-sm sm:text-base leading-relaxed text-slate-600">
                Scannable student QR passes, meal-by-meal attendance tracking, and monthly fee management synchronized across counter and student devices.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 border-t border-slate-200 pt-5 sm:grid-cols-3">
              <div>
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <QrCode className="h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />
                  <span>Digital QR ID</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Unique member pass for Breakfast, Lunch, and Dinner check-ins.
                </p>
              </div>
              <div>
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Utensils className="h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />
                  <span>Live Headcount</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Meal-by-meal counts and automatic duplicate scan protection.
                </p>
              </div>
              <div>
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <ShieldCheck className="h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />
                  <span>Fee Ledger</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Monthly balances and UPI, Cash, or Bank payment records.
                </p>
              </div>
            </div>
          </div>

          {/* Auth Card Column */}
          <div ref={cardRef} className="order-1 lg:order-2 lg:col-span-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-8">
              {/* Role Tabs */}
              <div
                role="tablist"
                aria-label="Portal role selection"
                className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1.5"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={portalRole === 'student'}
                  onClick={() => handleRoleSwitch('student')}
                  className={`flex min-h-[44px] items-center justify-center gap-2 rounded-lg px-2.5 py-2 text-xs sm:text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 ${
                    portalRole === 'student'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <UserCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Student Portal</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={portalRole === 'owner'}
                  onClick={() => handleRoleSwitch('owner')}
                  className={`flex min-h-[44px] items-center justify-center gap-2 rounded-lg px-2.5 py-2 text-xs sm:text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 ${
                    portalRole === 'owner'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Mess Owner</span>
                </button>
              </div>

              {formError && (
                <div
                  role="alert"
                  className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                >
                  {formError}
                </div>
              )}
              {formSuccess && (
                <div
                  role="status"
                  className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
                >
                  {formSuccess}
                </div>
              )}

              {portalRole === 'student' ? (
                <div className="mt-6">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-4">
                    <h2 className="font-display text-xl font-bold text-slate-900">
                      {studentMode === 'login' ? 'Student Sign In' : 'New Student Registration'}
                    </h2>

                    <div className="flex rounded-lg bg-slate-100 p-1">
                      <button
                        type="button"
                        onClick={() => {
                          setStudentMode('login');
                          setFormError(null);
                          setFormSuccess(null);
                        }}
                        className={`min-h-[34px] rounded-md px-3 text-xs font-medium transition-colors ${
                          studentMode === 'login'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Sign In
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setStudentMode('register');
                          setFormError(null);
                          setFormSuccess(null);
                        }}
                        className={`min-h-[34px] rounded-md px-3 text-xs font-medium transition-colors ${
                          studentMode === 'register'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Register
                      </button>
                    </div>
                  </div>

                  {studentMode === 'login' ? (
                    <form onSubmit={(e) => void handleStudentLogin(e)} className="mt-5 space-y-4">
                      <div>
                        <label htmlFor="student-identifier" className="block text-sm font-medium text-slate-700">
                          Email or Student ID
                        </label>
                        <input
                          id="student-identifier"
                          type="text"
                          required
                          autoComplete="username"
                          value={loginIdentifier}
                          onChange={(e) => setLoginIdentifier(e.target.value)}
                          placeholder="student@email.com or HMS-..."
                          className="mt-1.5 block min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                        />
                      </div>

                      <PasswordField
                        id="student-password"
                        label="Password"
                        value={loginPassword}
                        onChange={setLoginPassword}
                        placeholder="Enter your password"
                        autoComplete="current-password"
                      />

                      <button
                        type="submit"
                        disabled={submitting}
                        className="mt-2 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 disabled:opacity-60"
                      >
                        <span>{submitting ? 'Signing In...' : 'Sign In'}</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </form>
                  ) : (
                    <form onSubmit={(e) => void handleStudentRegister(e)} className="mt-5 space-y-4">
                      <div>
                        <label htmlFor="reg-name" className="block text-sm font-medium text-slate-700">
                          Full Name
                        </label>
                        <input
                          id="reg-name"
                          type="text"
                          required
                          minLength={2}
                          maxLength={100}
                          autoComplete="name"
                          value={regName}
                          onChange={(e) => setRegName(e.target.value)}
                          placeholder="Enter full name"
                          className="mt-1.5 block min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                        />
                      </div>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                          <label htmlFor="reg-room" className="block text-sm font-medium text-slate-700">
                            Hostel Room Number
                          </label>
                          <input
                            id="reg-room"
                            type="text"
                            required
                            maxLength={20}
                            value={regRoom}
                            onChange={(e) => setRegRoom(e.target.value)}
                            placeholder="e.g. 64"
                            className="mt-1.5 block min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                          />
                        </div>
                        <div>
                          <label htmlFor="reg-phone" className="block text-sm font-medium text-slate-700">
                            Phone Number
                          </label>
                          <input
                            id="reg-phone"
                            type="tel"
                            inputMode="tel"
                            required
                            autoComplete="tel"
                            value={regPhone}
                            onChange={(e) => setRegPhone(e.target.value)}
                            placeholder="10-digit mobile number"
                            className="mt-1.5 block min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                          />
                        </div>
                      </div>

                      <div>
                        <label htmlFor="reg-email" className="block text-sm font-medium text-slate-700">
                          Email Address
                        </label>
                        <input
                          id="reg-email"
                          type="email"
                          required
                          autoComplete="email"
                          value={regEmail}
                          onChange={(e) => setRegEmail(e.target.value)}
                          placeholder="student@email.com"
                          className="mt-1.5 block min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                        />
                      </div>

                      <PasswordField
                        id="reg-password"
                        label="Password"
                        value={regPassword}
                        onChange={setRegPassword}
                        placeholder="Minimum 12 characters"
                        autoComplete="new-password"
                        minLength={12}
                      />

                      <button
                        type="submit"
                        disabled={submitting}
                        className="mt-2 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 disabled:opacity-60"
                      >
                        <span>{submitting ? 'Submitting Request...' : 'Submit Registration Request'}</span>
                        <QrCode className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </form>
                  )}
                </div>
              ) : !bootstrapStatus.ownerConfigured ? (
                <div className="mt-6">
                  <div className="border-b border-slate-200 pb-4">
                    <h2 className="font-display text-xl font-bold text-slate-900">
                      Set Owner Password
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Create the Mess Owner password to lock administration controls.
                    </p>
                  </div>

                  <form onSubmit={(e) => void handleOwnerSetup(e)} className="mt-5 space-y-4">
                    <div>
                      <label htmlFor="setup-owner-name" className="block text-sm font-medium text-slate-700">
                        Mess Owner Name
                      </label>
                      <input
                        id="setup-owner-name"
                        type="text"
                        required
                        minLength={2}
                        maxLength={100}
                        autoComplete="name"
                        value={ownerNameInput}
                        onChange={(e) => setOwnerNameInput(e.target.value)}
                        placeholder="Enter your name"
                        className="mt-1.5 block min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                      />
                    </div>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="setup-mess-name" className="block text-sm font-medium text-slate-700">
                          Mess / Hostel Name
                        </label>
                        <input
                          id="setup-mess-name"
                          type="text"
                          required
                          minLength={2}
                          maxLength={80}
                          value={setupMessName}
                          onChange={(e) => setSetupMessName(e.target.value)}
                          className="mt-1.5 block min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                        />
                      </div>
                      <div>
                        <label htmlFor="setup-fee" className="block text-sm font-medium text-slate-700">
                          Monthly Fee (₹)
                        </label>
                        <input
                          id="setup-fee"
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={100000}
                          required
                          value={setupMonthlyFee}
                          onChange={(e) => setSetupMonthlyFee(e.target.value)}
                          className="mt-1.5 block min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 font-mono text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                        />
                      </div>
                    </div>

                    <PasswordField
                      id="setup-owner-pw"
                      label="Owner Password"
                      value={setupPassword}
                      onChange={setSetupPassword}
                      placeholder="Minimum 12 characters"
                      autoComplete="new-password"
                      minLength={12}
                    />

                    <PasswordField
                      id="setup-owner-confirm"
                      label="Confirm Password"
                      value={setupConfirm}
                      onChange={setSetupConfirm}
                      placeholder="Re-enter owner password"
                      autoComplete="new-password"
                      minLength={12}
                    />

                    <button
                      type="submit"
                      disabled={submitting}
                      className="mt-2 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-60"
                    >
                      <KeyRound className="h-4 w-4" aria-hidden="true" />
                      <span>{submitting ? 'Saving...' : 'Save Password & Open Dashboard'}</span>
                    </button>
                  </form>
                </div>
              ) : (
                <div className="mt-6">
                  <div className="border-b border-slate-200 pb-4">
                    <h2 className="font-display text-xl font-bold text-slate-900">
                      Mess Owner Sign In
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Live QR scanner, headcount analytics, payments, and student directory
                    </p>
                  </div>

                  <form onSubmit={(e) => void handleOwnerLogin(e)} className="mt-5 space-y-4">
                    {!bootstrapStatus.ownerNameConfigured && (
                      <>
                        <div>
                          <label htmlFor="login-owner-name" className="block text-sm font-medium text-slate-700">
                            Mess Owner Name
                          </label>
                          <input
                            id="login-owner-name"
                            type="text"
                            required
                            minLength={2}
                            maxLength={100}
                            autoComplete="name"
                            value={ownerNameInput}
                            onChange={(e) => setOwnerNameInput(e.target.value)}
                            placeholder="Enter your name"
                            className="mt-1.5 block min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                          />
                        </div>
                        <div>
                          <label htmlFor="login-mess-name" className="block text-sm font-medium text-slate-700">
                            Mess / Hostel Name
                          </label>
                          <input
                            id="login-mess-name"
                            type="text"
                            required
                            minLength={2}
                            maxLength={80}
                            value={setupMessName}
                            onChange={(e) => setSetupMessName(e.target.value)}
                            placeholder="Enter mess or hostel name"
                            className="mt-1.5 block min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                          />
                        </div>
                      </>
                    )}
                    <PasswordField
                      id="owner-password"
                      label="Owner Password"
                      value={ownerPassword}
                      onChange={setOwnerPassword}
                      placeholder="Enter mess owner password"
                      autoComplete="current-password"
                    />

                    <button
                      type="submit"
                      disabled={submitting}
                      className="flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-60"
                    >
                      <span>{submitting ? 'Verifying...' : 'Open Owner Console'}</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </form>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      <AppFooter />
    </div>
  );
}
