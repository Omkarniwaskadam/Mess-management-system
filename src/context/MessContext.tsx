import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type {
  AttendanceLog,
  BootstrapStatus,
  MealType,
  MessSettings,
  PaymentMethod,
  PaymentRecord,
  PortalRole,
  ScanResult,
  Student,
} from '../types/mess';
import { getLocalDateStr } from '../utils/messHelpers';

interface AuthSession {
  role: PortalRole;
  token: string;
}

interface ActionResult {
  ok: boolean;
  error?: string;
  student?: Student;
}

interface MessContextValue {
  bootstrapStatus: BootstrapStatus;
  session: AuthSession | null;
  portalRole: PortalRole;
  setPortalRole: (role: PortalRole) => void;
  isAdmin: boolean;
  studentProfile: Student | null;
  students: Student[];
  attendanceLogs: AttendanceLog[];
  payments: PaymentRecord[];
  messSettings: MessSettings;
  ownerName: string;
  hasEnvPasscode: boolean;
  loadingData: boolean;
  refreshBootstrap: () => Promise<void>;
  refreshSessionData: () => Promise<void>;
  setupOwner: (input: {
    password: string;
    ownerName: string;
    messName?: string;
    defaultMonthlyFee?: number;
  }) => Promise<ActionResult>;
  loginOwner: (input: { password: string; ownerName?: string; messName?: string }) => Promise<ActionResult>;
  registerStudent: (input: {
    name: string;
    roomNumber: string;
    phone: string;
    email: string;
    password: string;
  }) => Promise<ActionResult>;
  loginStudent: (input: { identifier: string; password: string }) => Promise<ActionResult>;
  logout: () => void;
  markAttendance: (rawCode: string, meal: MealType) => Promise<ScanResult>;
  recordPayment: (input: {
    studentId: string;
    amount: number;
    date: string;
    method: PaymentMethod;
    remarks: string;
  }) => Promise<ActionResult>;
  addStudentByAdmin: (input: {
    name: string;
    roomNumber: string;
    phone: string;
    email?: string;
    monthlyFee: number;
    password?: string;
  }) => Promise<ActionResult>;
  updateStudent: (
    studentId: string,
    updates: Partial<
      Pick<Student, 'name' | 'roomNumber' | 'phone' | 'email' | 'monthlyFee' | 'isActive' | 'isApproved'>
    > & {
      newPassword?: string;
    },
  ) => Promise<ActionResult>;
  toggleStudentActive: (studentId: string) => Promise<void>;
  deleteStudent: (studentId: string) => Promise<void>;
  updateMessSettings: (
    messName: string,
    defaultMonthlyFee: number,
    newOwnerPassword?: string,
  ) => Promise<ActionResult>;
}

const DEFAULT_SETTINGS: MessSettings = {
  messName: 'Hostel Mess',
  defaultMonthlyFee: 3000,
};

const MessContext = createContext<MessContextValue | null>(null);

async function parseJsonSafe<T>(res: Response): Promise<T & { error?: string }> {
  try {
    return (await res.json()) as T & { error?: string };
  } catch {
    return {} as T & { error?: string };
  }
}

export function MessProvider({ children }: { children: React.ReactNode }) {
  const [bootstrapStatus, setBootstrapStatus] = useState<BootstrapStatus>({
    loaded: false,
    messName: DEFAULT_SETTINGS.messName,
    ownerName: '',
    defaultMonthlyFee: DEFAULT_SETTINGS.defaultMonthlyFee,
    ownerConfigured: true,
    ownerNameConfigured: false,
    hasEnvPasscode: false,
  });

  const [session, setSession] = useState<AuthSession | null>(null);
  const tokenRef = useRef<string | null>(null);

  const [portalRole, setPortalRole] = useState<PortalRole>('student');
  const [studentProfile, setStudentProfile] = useState<Student | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [attendanceLogs, setAttendanceLogs] = useState<AttendanceLog[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [messSettings, setMessSettings] = useState<MessSettings>(DEFAULT_SETTINGS);
  const [ownerName, setOwnerName] = useState('');
  const [hasEnvPasscode, setHasEnvPasscode] = useState(false);
  const [loadingData, setLoadingData] = useState(false);

  const clearSessionState = useCallback(() => {
    tokenRef.current = null;
    setSession(null);
    setStudentProfile(null);
    setStudents([]);
    setAttendanceLogs([]);
    setPayments([]);
  }, []);

  const refreshBootstrap = useCallback(async () => {
    try {
      const res = await fetch('/api/bootstrap-status', { cache: 'no-store' });
      if (!res.ok) {
        setBootstrapStatus((prev) => ({ ...prev, loaded: true }));
        return;
      }
      const data = await parseJsonSafe<{
        messName: string;
        ownerName: string;
        defaultMonthlyFee: number;
        ownerConfigured: boolean;
        ownerNameConfigured: boolean;
        hasEnvPasscode: boolean;
      }>(res);
      const nextSettings: MessSettings = {
        messName: data.messName || DEFAULT_SETTINGS.messName,
        defaultMonthlyFee:
          typeof data.defaultMonthlyFee === 'number'
            ? data.defaultMonthlyFee
            : DEFAULT_SETTINGS.defaultMonthlyFee,
      };
      setMessSettings(nextSettings);
      setOwnerName(data.ownerName || '');
      setHasEnvPasscode(Boolean(data.hasEnvPasscode));
      setBootstrapStatus({
        loaded: true,
        messName: nextSettings.messName,
        ownerName: data.ownerName || '',
        defaultMonthlyFee: nextSettings.defaultMonthlyFee,
        ownerConfigured: Boolean(data.ownerConfigured),
        ownerNameConfigured: Boolean(data.ownerNameConfigured),
        hasEnvPasscode: Boolean(data.hasEnvPasscode),
      });
    } catch {
      setBootstrapStatus((prev) => ({ ...prev, loaded: true }));
    }
  }, []);

  useEffect(() => {
    void refreshBootstrap();
  }, [refreshBootstrap]);

  const fetchWithAuth = useCallback(
    async (url: string, init?: RequestInit): Promise<Response> => {
      const token = tokenRef.current;
      const headers = new Headers(init?.headers || {});
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      if (init?.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      const response = await fetch(url, { ...init, headers, cache: 'no-store' });
      if (response.status === 401) {
        clearSessionState();
      }
      return response;
    },
    [clearSessionState],
  );

  const refreshSessionData = useCallback(async () => {
    if (!session || !tokenRef.current) return;

    if (session.role === 'owner') {
      const res = await fetchWithAuth('/api/admin/dashboard');
      if (!res.ok) return;
      const data = await parseJsonSafe<{
        students: Student[];
        attendanceLogs: AttendanceLog[];
        payments: PaymentRecord[];
        messSettings: MessSettings;
        hasEnvPasscode: boolean;
      }>(res);
      setStudents(data.students || []);
      setAttendanceLogs(data.attendanceLogs || []);
      setPayments(data.payments || []);
      if (data.messSettings) setMessSettings(data.messSettings);
      setHasEnvPasscode(Boolean(data.hasEnvPasscode));
      return;
    }

    if (session.role === 'student') {
      const res = await fetchWithAuth('/api/student/me');
      if (!res.ok) return;
      const data = await parseJsonSafe<{
        student: Student;
        attendanceLogs: AttendanceLog[];
        payments: PaymentRecord[];
        messSettings: MessSettings;
      }>(res);
      if (data.student) setStudentProfile(data.student);
      setAttendanceLogs(data.attendanceLogs || []);
      setPayments(data.payments || []);
      if (data.messSettings) setMessSettings(data.messSettings);
    }
  }, [session, fetchWithAuth]);

  useEffect(() => {
    if (!session) return;
    setLoadingData(true);
    void refreshSessionData().finally(() => setLoadingData(false));

    const timer = window.setInterval(() => {
      void refreshSessionData();
    }, 15000);

    const handleFocus = () => {
      void refreshSessionData();
    };
    window.addEventListener('focus', handleFocus);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', handleFocus);
    };
  }, [session, refreshSessionData]);

  const setupOwner = useCallback(
    async (input: {
      password: string;
      ownerName: string;
      messName?: string;
      defaultMonthlyFee?: number;
    }): Promise<ActionResult> => {
      try {
        const res = await fetch('/api/auth/owner/setup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
        });
        const data = await parseJsonSafe<{
          token: string;
          ownerName: string;
          messSettings: MessSettings;
          hasEnvPasscode: boolean;
        }>(res);

        if (!res.ok || !data.token) {
          return { ok: false, error: data.error || 'Could not configure owner password.' };
        }

        tokenRef.current = data.token;
        setPortalRole('owner');
        setSession({ role: 'owner', token: data.token });
        setOwnerName(data.ownerName);
        if (data.messSettings) setMessSettings(data.messSettings);
        setHasEnvPasscode(Boolean(data.hasEnvPasscode));
        setBootstrapStatus((prev) => ({
          ...prev,
          ownerConfigured: true,
          ownerNameConfigured: true,
          ownerName: data.ownerName,
          messName: data.messSettings?.messName || prev.messName,
          defaultMonthlyFee: data.messSettings?.defaultMonthlyFee ?? prev.defaultMonthlyFee,
        }));
        return { ok: true };
      } catch {
        return { ok: false, error: 'Network error while configuring owner account.' };
      }
    },
    [],
  );

  const loginOwner = useCallback(async (input: {
    password: string;
    ownerName?: string;
    messName?: string;
  }): Promise<ActionResult> => {
    try {
      const res = await fetch('/api/auth/owner/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      const data = await parseJsonSafe<{
        token: string;
        ownerName: string;
        messSettings: MessSettings;
        hasEnvPasscode: boolean;
      }>(res);

      if (!res.ok || !data.token) {
        return { ok: false, error: data.error || 'Sign-in failed.' };
      }

      tokenRef.current = data.token;
      setPortalRole('owner');
      setSession({ role: 'owner', token: data.token });
      setOwnerName(data.ownerName);
      if (data.messSettings) setMessSettings(data.messSettings);
      setBootstrapStatus((prev) => ({
        ...prev,
        ownerConfigured: true,
        ownerNameConfigured: true,
        ownerName: data.ownerName,
        messName: data.messSettings?.messName || prev.messName,
        defaultMonthlyFee: data.messSettings?.defaultMonthlyFee ?? prev.defaultMonthlyFee,
      }));
      setHasEnvPasscode(Boolean(data.hasEnvPasscode));
      return { ok: true };
    } catch {
      return { ok: false, error: 'Network error while signing in.' };
    }
  }, []);

  const registerStudent = useCallback(
    async (input: {
      name: string;
      roomNumber: string;
      phone: string;
      email: string;
      password: string;
    }): Promise<ActionResult> => {
      try {
        const res = await fetch('/api/auth/student/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
        });
        const data = await parseJsonSafe<{ pendingApproval?: boolean; student?: Student }>(res);

        if (!res.ok || res.status !== 202 || !data.pendingApproval || !data.student) {
          return { ok: false, error: data.error || 'Could not create student account.' };
        }

        return { ok: true, student: data.student };
      } catch {
        return { ok: false, error: 'Network error during registration.' };
      }
    },
    [],
  );

  const loginStudent = useCallback(
    async (input: { identifier: string; password: string }): Promise<ActionResult> => {
      try {
        const res = await fetch('/api/auth/student/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
        });
        const data = await parseJsonSafe<{
          token: string;
          student: Student;
          messSettings: MessSettings;
        }>(res);

        if (!res.ok || !data.token || !data.student) {
          return { ok: false, error: data.error || 'Invalid credentials.' };
        }

        tokenRef.current = data.token;
        setPortalRole('student');
        setStudentProfile(data.student);
        if (data.messSettings) setMessSettings(data.messSettings);
        setSession({ role: 'student', token: data.token });
        return { ok: true };
      } catch {
        return { ok: false, error: 'Network error while signing in.' };
      }
    },
    [],
  );

  const logout = useCallback(() => {
    clearSessionState();
    void refreshBootstrap();
  }, [clearSessionState, refreshBootstrap]);

  const markAttendance = useCallback(
    async (rawCode: string, meal: MealType): Promise<ScanResult> => {
      const todayStr = getLocalDateStr();
      try {
        const res = await fetchWithAuth('/api/admin/attendance', {
          method: 'POST',
          body: JSON.stringify({ rawCode, meal, date: todayStr }),
        });
        const data = await parseJsonSafe<ScanResult>(res);
        if (!res.ok) {
          return {
            outcome: 'error',
            message: data.error || 'Failed to record attendance.',
            meal,
            date: todayStr,
          };
        }
        if (data.outcome === 'success') {
          await refreshSessionData();
        }
        return data;
      } catch {
        return {
          outcome: 'error',
          message: 'Network error while marking attendance.',
          meal,
          date: todayStr,
        };
      }
    },
    [fetchWithAuth, refreshSessionData],
  );

  const recordPayment = useCallback(
    async (input: {
      studentId: string;
      amount: number;
      date: string;
      method: PaymentMethod;
      remarks: string;
    }): Promise<ActionResult> => {
      try {
        const res = await fetchWithAuth('/api/admin/payments', {
          method: 'POST',
          body: JSON.stringify(input),
        });
        const data = await parseJsonSafe<{ payment: PaymentRecord }>(res);
        if (!res.ok) {
          return { ok: false, error: data.error || 'Could not record payment.' };
        }
        await refreshSessionData();
        return { ok: true };
      } catch {
        return { ok: false, error: 'Network error while saving payment.' };
      }
    },
    [fetchWithAuth, refreshSessionData],
  );

  const addStudentByAdmin = useCallback(
    async (input: {
      name: string;
      roomNumber: string;
      phone: string;
      email?: string;
      monthlyFee: number;
      password?: string;
    }): Promise<ActionResult> => {
      try {
        const res = await fetchWithAuth('/api/admin/students', {
          method: 'POST',
          body: JSON.stringify(input),
        });
        const data = await parseJsonSafe<{ student: Student }>(res);
        if (!res.ok) {
          return { ok: false, error: data.error || 'Could not add student.' };
        }
        await refreshSessionData();
        return { ok: true };
      } catch {
        return { ok: false, error: 'Network error while adding student.' };
      }
    },
    [fetchWithAuth, refreshSessionData],
  );

  const updateStudent = useCallback(
    async (
      studentId: string,
      updates: Partial<
        Pick<Student, 'name' | 'roomNumber' | 'phone' | 'email' | 'monthlyFee' | 'isActive' | 'isApproved'>
      > & {
        newPassword?: string;
      },
    ): Promise<ActionResult> => {
      try {
        const res = await fetchWithAuth(`/api/admin/students/${encodeURIComponent(studentId)}`, {
          method: 'PATCH',
          body: JSON.stringify(updates),
        });
        const data = await parseJsonSafe<{ student: Student }>(res);
        if (!res.ok) {
          return { ok: false, error: data.error || 'Could not update student.' };
        }
        await refreshSessionData();
        return { ok: true };
      } catch {
        return { ok: false, error: 'Network error while updating student.' };
      }
    },
    [fetchWithAuth, refreshSessionData],
  );

  const toggleStudentActive = useCallback(
    async (studentId: string) => {
      const target = students.find((s) => s.studentId === studentId);
      if (!target) return;
      await updateStudent(studentId, { isActive: !target.isActive });
    },
    [students, updateStudent],
  );

  const deleteStudent = useCallback(
    async (studentId: string) => {
      const res = await fetchWithAuth(`/api/admin/students/${encodeURIComponent(studentId)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        await refreshSessionData();
      }
    },
    [fetchWithAuth, refreshSessionData],
  );

  const updateMessSettings = useCallback(
    async (
      messName: string,
      defaultMonthlyFee: number,
      newOwnerPassword?: string,
    ): Promise<ActionResult> => {
      try {
        const res = await fetchWithAuth('/api/admin/settings', {
          method: 'PATCH',
          body: JSON.stringify({ messName, defaultMonthlyFee, newOwnerPassword }),
        });
        const data = await parseJsonSafe<{ messSettings: MessSettings }>(res);
        if (!res.ok) {
          return { ok: false, error: data.error || 'Could not save settings.' };
        }
        if (data.messSettings) {
          setMessSettings(data.messSettings);
          setBootstrapStatus((prev) => ({
            ...prev,
            messName: data.messSettings.messName,
            defaultMonthlyFee: data.messSettings.defaultMonthlyFee,
          }));
        }
        return { ok: true };
      } catch {
        return { ok: false, error: 'Network error while saving settings.' };
      }
    },
    [fetchWithAuth],
  );

  return (
    <MessContext.Provider
      value={{
        bootstrapStatus,
        session,
        portalRole,
        setPortalRole,
        isAdmin: session?.role === 'owner',
        studentProfile,
        students,
        attendanceLogs,
        payments,
        messSettings,
        ownerName,
        hasEnvPasscode,
        loadingData,
        refreshBootstrap,
        refreshSessionData,
        setupOwner,
        loginOwner,
        registerStudent,
        loginStudent,
        logout,
        markAttendance,
        recordPayment,
        addStudentByAdmin,
        updateStudent,
        toggleStudentActive,
        deleteStudent,
        updateMessSettings,
      }}
    >
      {children}
    </MessContext.Provider>
  );
}

export function useMess() {
  const ctx = useContext(MessContext);
  if (!ctx) {
    throw new Error('useMess must be used inside a MessProvider');
  }
  return ctx;
}
