import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

type MealType = 'Breakfast' | 'Lunch' | 'Dinner';
type PaymentMethod = 'UPI' | 'Cash' | 'Bank Transfer';
type PaymentStatus = 'Paid' | 'Partial' | 'Unpaid';

interface PasswordAuth {
  salt: string;
  hash: string;
}

interface StoredStudent {
  studentId: string;
  name: string;
  roomNumber: string;
  phone: string;
  email: string;
  monthlyFee: number;
  isActive: boolean;
  isApproved: boolean;
  joinedAt: string;
  passwordAuth: PasswordAuth | null;
}

interface PublicStudent {
  studentId: string;
  name: string;
  roomNumber: string;
  phone: string;
  email: string;
  monthlyFee: number;
  isActive: boolean;
  isApproved: boolean;
  joinedAt: string;
  hasPassword: boolean;
}

interface StoredAttendanceLog {
  id: string;
  studentId: string;
  studentName: string;
  roomNumber: string;
  date: string;
  meal: MealType;
  timestamp: string;
}

interface StoredPaymentRecord {
  id: string;
  studentId: string;
  amount: number;
  date: string;
  method: PaymentMethod;
  remarks: string;
  recordedAt: string;
}

interface MessSettings {
  messName: string;
  defaultMonthlyFee: number;
}

interface MessDatabase {
  ownerAuth: PasswordAuth | null;
  ownerName: string;
  messSettings: MessSettings;
  students: StoredStudent[];
  attendanceLogs: StoredAttendanceLog[];
  payments: StoredPaymentRecord[];
}

interface TokenPayload {
  role: 'owner' | 'student';
  studentId?: string;
  exp: number;
}

interface AuthenticatedRequest extends Request {
  auth?: TokenPayload;
}

const PORT = Number(process.env.PORT) || 3000;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MIN_PASSWORD_LENGTH = 12;
const configuredSessionSecret = (process.env.SESSION_SECRET || '').trim();
if (process.env.NODE_ENV === 'production' && configuredSessionSecret.length < 32) {
  throw new Error('Production requires a SESSION_SECRET with at least 32 characters.');
}
const SIGNING_SECRET =
  configuredSessionSecret || crypto.randomBytes(32).toString('hex');

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'mess-db.json');

if (!DB_FILE.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid database storage path configuration.');
}

const VALID_MEALS = new Set<MealType>(['Breakfast', 'Lunch', 'Dinner']);
const VALID_METHODS = new Set<PaymentMethod>(['UPI', 'Cash', 'Bank Transfer']);
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function createDefaultDb(): MessDatabase {
  return {
    ownerAuth: null,
    ownerName: '',
    messSettings: {
      messName: 'Hostel Mess',
      defaultMonthlyFee: 3000,
    },
    students: [],
    attendanceLogs: [],
    payments: [],
  };
}

function loadDatabase(): MessDatabase {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DB_FILE)) {
    const initial = createDefaultDb();
    saveDatabase(initial);
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<MessDatabase>;
    return {
      ownerAuth: parsed.ownerAuth ?? null,
      ownerName:
        typeof parsed.ownerName === 'string' &&
        parsed.ownerName.trim().length >= 2 &&
        parsed.ownerName.trim().length <= 100
          ? parsed.ownerName.trim()
          : '',
      messSettings: {
        messName:
          typeof parsed.messSettings?.messName === 'string' &&
          parsed.messSettings.messName.trim().length >= 2
            ? parsed.messSettings.messName.trim()
            : 'Hostel Mess',
        defaultMonthlyFee:
          typeof parsed.messSettings?.defaultMonthlyFee === 'number' &&
          parsed.messSettings.defaultMonthlyFee >= 0
            ? Math.round(parsed.messSettings.defaultMonthlyFee)
            : 3000,
      },
      students: Array.isArray(parsed.students)
        ? parsed.students.map((student) => ({
            ...student,
            isApproved: typeof student.isApproved === 'boolean' ? student.isApproved : true,
          }))
        : [],
      attendanceLogs: Array.isArray(parsed.attendanceLogs) ? parsed.attendanceLogs : [],
      payments: Array.isArray(parsed.payments) ? parsed.payments : [],
    };
  } catch (err) {
    console.error('Failed to read the existing database file; refusing to replace it.', err);
    throw err;
  }
}

function saveDatabase(db: MessDatabase): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpFile = path.join(DATA_DIR, `.mess-db.${crypto.randomUUID()}.tmp`);
  if (!tmpFile.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid temporary file path.');
  }
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpFile, DB_FILE);
}

const db: MessDatabase = loadDatabase();

function hashPassword(password: string): PasswordAuth {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPasswordHash(password: string, auth: PasswordAuth): boolean {
  try {
    const derived = crypto.scryptSync(password, auth.salt, 64);
    const expected = Buffer.from(auth.hash, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function constantTimeCompareStrings(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const digestB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

function getEnvOwnerPasscode(): string {
  return (process.env.MESS_OWNER_PASSCODE || '').trim();
}

function isOwnerConfigured(): boolean {
  return getEnvOwnerPasscode().length > 0 || db.ownerAuth !== null;
}

function signToken(payload: Omit<TokenPayload, 'exp'>): string {
  const fullPayload: TokenPayload = {
    ...payload,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SIGNING_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SIGNING_SECRET)
    .update(encoded)
    .digest('base64url');

  const bufA = Buffer.from(providedSig, 'utf8');
  const bufB = Buffer.from(expectedSig, 'utf8');
  if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp <= Date.now()) {
      return null;
    }
    if (parsed.role !== 'owner' && parsed.role !== 'student') {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || typeof header !== 'string') return null;
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  return match ? match[1].trim() : null;
}

function requireOwner(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const payload = verifyToken(token);
  if (!payload || payload.role !== 'owner') {
    res.status(403).json({ error: 'Mess owner access required.' });
    return;
  }
  req.auth = payload;
  next();
}

function requireStudent(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const payload = verifyToken(token);
  if (!payload || payload.role !== 'student' || !payload.studentId) {
    res.status(403).json({ error: 'Student access required.' });
    return;
  }
  const student = db.students.find((s) => s.studentId === payload.studentId);
  if (!student) {
    res.status(401).json({ error: 'Student account no longer exists.' });
    return;
  }
  if (!student.isApproved || !student.isActive) {
    res.status(403).json({ error: 'Student account is pending approval or inactive.' });
    return;
  }
  req.auth = payload;
  next();
}

function sanitizeStudent(student: StoredStudent): PublicStudent {
  return {
    studentId: student.studentId,
    name: student.name,
    roomNumber: student.roomNumber,
    phone: student.phone,
    email: student.email,
    monthlyFee: student.monthlyFee,
    isActive: student.isActive,
    isApproved: student.isApproved,
    joinedAt: student.joinedAt,
    hasPassword: student.passwordAuth !== null,
  };
}

function generateStudentId(): string {
  let candidate = '';
  let attempts = 0;
  do {
    const suffix = String(crypto.randomInt(100000, 999999));
    candidate = `HMS-${suffix}`;
    attempts += 1;
  } while (
    db.students.some((s) => s.studentId === candidate) &&
    attempts < 25
  );
  return candidate;
}

function getLocalDateStr(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function extractStudentIdFromQr(rawText: string): string {
  const trimmed = rawText.trim();
  if (!trimmed) return '';
  try {
    const parsed = JSON.parse(trimmed) as { studentId?: unknown };
    if (parsed && typeof parsed.studentId === 'string') {
      return parsed.studentId.trim().toUpperCase();
    }
  } catch {
    // Plain Student_ID string
  }
  return trimmed.toUpperCase();
}

function computeFeeSummary(student: StoredStudent) {
  const totalPaid = db.payments
    .filter((p) => p.studentId === student.studentId)
    .reduce((sum, p) => sum + p.amount, 0);
  const pendingBalance = Math.max(0, student.monthlyFee - totalPaid);
  let status: PaymentStatus = 'Unpaid';
  if (pendingBalance === 0 && student.monthlyFee > 0) {
    status = 'Paid';
  } else if (totalPaid > 0) {
    status = 'Partial';
  }
  return {
    monthlyFee: student.monthlyFee,
    totalPaid,
    pendingBalance,
    status,
  };
}

async function startServer() {
  const envOwnerPasscode = getEnvOwnerPasscode();
  if (process.env.NODE_ENV === 'production') {
    if (envOwnerPasscode && envOwnerPasscode.length < MIN_PASSWORD_LENGTH) {
      throw new Error(`Production MESS_OWNER_PASSCODE must be at least ${MIN_PASSWORD_LENGTH} characters.`);
    }
    if (!db.ownerAuth && !envOwnerPasscode) {
      throw new Error('Production requires MESS_OWNER_PASSCODE before first launch to prevent owner account takeover.');
    }
  }

  const app = express();
  app.disable('x-powered-by');
  if (process.env.NODE_ENV === 'production') {
    app.set('trust proxy', 1);
  }
  app.use(express.json({ limit: '100kb' }));

  const ownerLoginRateLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    message: { error: 'Too many sign-in attempts. Try again in 15 minutes.' },
  });
  const studentLoginRateLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    message: { error: 'Too many sign-in attempts. Try again in 15 minutes.' },
  });
  const registrationRateLimit = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 10,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Too many registration attempts. Try again in an hour.' },
  });

  // Public bootstrap details used by the sign-in screen banner.
  app.get('/api/bootstrap-status', (_req, res) => {
    res.json({
      messName: db.messSettings.messName,
      ownerName: db.ownerName,
      defaultMonthlyFee: db.messSettings.defaultMonthlyFee,
      ownerConfigured: isOwnerConfigured(),
      ownerNameConfigured: db.ownerName.length >= 2,
      hasEnvPasscode: getEnvOwnerPasscode().length > 0,
    });
  });

  // First-run owner password setup (locks itself permanently once set)
  app.post('/api/auth/owner/setup', ownerLoginRateLimit, (req, res) => {
    if (isOwnerConfigured()) {
      res.status(403).json({ error: 'Owner password is already configured.' });
      return;
    }

    const body = req.body as {
      password?: unknown;
      ownerName?: unknown;
      messName?: unknown;
      defaultMonthlyFee?: unknown;
    };
    const password = typeof body.password === 'string' ? body.password : '';
    const ownerName = typeof body.ownerName === 'string' ? body.ownerName.trim() : '';
    const messNameRaw = typeof body.messName === 'string' ? body.messName.trim() : '';
    const feeRaw = Number(body.defaultMonthlyFee);

    if (password.length < MIN_PASSWORD_LENGTH || password.length > 128) {
      res.status(400).json({ error: `Owner password must be between ${MIN_PASSWORD_LENGTH} and 128 characters.` });
      return;
    }

    if (ownerName.length < 2 || ownerName.length > 100) {
      res.status(400).json({ error: 'Owner name must be between 2 and 100 characters.' });
      return;
    }
    if (messNameRaw.length < 2 || messNameRaw.length > 80) {
      res.status(400).json({ error: 'Mess name must be between 2 and 80 characters.' });
      return;
    }

    db.ownerName = ownerName;
    db.messSettings.messName = messNameRaw;
    if (!Number.isNaN(feeRaw) && feeRaw >= 0 && feeRaw <= 100000) {
      db.messSettings.defaultMonthlyFee = Math.round(feeRaw);
    }

    db.ownerAuth = hashPassword(password);
    saveDatabase(db);

    const token = signToken({ role: 'owner' });
    res.status(201).json({
      token,
      role: 'owner',
      ownerName: db.ownerName,
      messSettings: db.messSettings,
      hasEnvPasscode: false,
    });
  });

  // Owner sign in
  app.post('/api/auth/owner/login', ownerLoginRateLimit, (req, res) => {
    const body = req.body as {
      password?: unknown;
      ownerName?: unknown;
      messName?: unknown;
    };
    const password = typeof body.password === 'string' ? body.password : '';
    if (!password) {
      res.status(400).json({ error: 'Please enter the owner password.' });
      return;
    }

    const envPasscode = getEnvOwnerPasscode();
    let valid = false;

    if (envPasscode.length > 0) {
      valid = constantTimeCompareStrings(password, envPasscode);
    } else if (db.ownerAuth) {
      valid = verifyPasswordHash(password, db.ownerAuth);
    } else {
      res.status(403).json({ error: 'Owner account has not been set up yet.' });
      return;
    }

    if (!valid) {
      res.status(401).json({ error: 'Incorrect owner password.' });
      return;
    }

    if (!db.ownerName) {
      const ownerName = typeof body.ownerName === 'string' ? body.ownerName.trim() : '';
      const messName = typeof body.messName === 'string' ? body.messName.trim() : '';
      if (ownerName.length < 2 || ownerName.length > 100) {
        res.status(400).json({ error: 'Owner name must be between 2 and 100 characters.' });
        return;
      }
      if (messName.length < 2 || messName.length > 80) {
        res.status(400).json({ error: 'Mess name must be between 2 and 80 characters.' });
        return;
      }
      db.ownerName = ownerName;
      db.messSettings.messName = messName;
      saveDatabase(db);
    }

    const token = signToken({ role: 'owner' });
    res.json({
      token,
      role: 'owner',
      ownerName: db.ownerName,
      messSettings: db.messSettings,
      hasEnvPasscode: envPasscode.length > 0,
    });
  });

  // Student self-registration
  app.post('/api/auth/student/register', registrationRateLimit, (req, res) => {
    const body = req.body as {
      name?: unknown;
      roomNumber?: unknown;
      phone?: unknown;
      email?: unknown;
      password?: unknown;
    };

    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const roomNumber = typeof body.roomNumber === 'string' ? body.roomNumber.trim().toUpperCase() : '';
    const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (name.length < 2 || name.length > 100) {
      res.status(400).json({ error: 'Full name must be between 2 and 100 characters.' });
      return;
    }
    if (roomNumber.length < 1 || roomNumber.length > 20) {
      res.status(400).json({ error: 'Room number is required (up to 20 characters).' });
      return;
    }
    if (phone.length < 7 || phone.length > 20) {
      res.status(400).json({ error: 'Please enter a valid phone number.' });
      return;
    }
    if (!EMAIL_REGEX.test(email) || email.length > 150) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH || password.length > 128) {
      res.status(400).json({ error: `Password must be between ${MIN_PASSWORD_LENGTH} and 128 characters.` });
      return;
    }

    if (db.students.some((s) => s.email && s.email === email)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const newStudent: StoredStudent = {
      studentId: generateStudentId(),
      name,
      roomNumber,
      phone,
      email,
      monthlyFee: db.messSettings.defaultMonthlyFee,
      isActive: true,
      isApproved: false,
      joinedAt: new Date().toISOString(),
      passwordAuth: hashPassword(password),
    };

    db.students.push(newStudent);
    saveDatabase(db);

    res.status(202).json({
      pendingApproval: true,
      student: sanitizeStudent(newStudent),
    });
  });

  // Student sign in (by email or Student ID + password)
  app.post('/api/auth/student/login', studentLoginRateLimit, (req, res) => {
    const body = req.body as { identifier?: unknown; password?: unknown };
    const identifier = typeof body.identifier === 'string' ? body.identifier.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!identifier || !password) {
      res.status(400).json({ error: 'Email or Student ID and password are required.' });
      return;
    }

    const normalizedEmail = identifier.toLowerCase();
    const normalizedId = identifier.toUpperCase();

    const student = db.students.find(
      (s) => (s.email && s.email === normalizedEmail) || s.studentId === normalizedId,
    );

    if (!student) {
      res.status(401).json({ error: 'Invalid credentials.' });
      return;
    }

    if (!student.passwordAuth) {
      res.status(403).json({
        error: 'Password not set for this ID yet. Ask the mess owner to set your login password.',
      });
      return;
    }
    if (!student.isApproved) {
      res.status(403).json({ error: 'Your registration is awaiting mess owner approval.' });
      return;
    }
    if (!student.isActive) {
      res.status(403).json({ error: 'Your student account is inactive. Contact the mess owner.' });
      return;
    }

    if (!verifyPasswordHash(password, student.passwordAuth)) {
      res.status(401).json({ error: 'Invalid credentials.' });
      return;
    }

    const token = signToken({ role: 'student', studentId: student.studentId });
    res.json({
      token,
      role: 'student',
      student: sanitizeStudent(student),
      messSettings: db.messSettings,
    });
  });

  // Authenticated student's own dashboard data (strictly scoped)
  app.get('/api/student/me', requireStudent, (req: AuthenticatedRequest, res) => {
    const studentId = req.auth!.studentId!;
    const student = db.students.find((s) => s.studentId === studentId);
    if (!student) {
      res.status(404).json({ error: 'Student profile not found.' });
      return;
    }

    const attendanceLogs = db.attendanceLogs
      .filter((log) => log.studentId === studentId)
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    const payments = db.payments
      .filter((pay) => pay.studentId === studentId)
      .sort((a, b) => new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime());

    res.json({
      student: sanitizeStudent(student),
      attendanceLogs,
      payments,
      messSettings: db.messSettings,
    });
  });

  // Owner dashboard snapshot
  app.get('/api/admin/dashboard', requireOwner, (_req, res) => {
    const students = [...db.students]
      .sort((a, b) => new Date(b.joinedAt).getTime() - new Date(a.joinedAt).getTime())
      .map(sanitizeStudent);

    const attendanceLogs = [...db.attendanceLogs].sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
    );

    const payments = [...db.payments].sort(
      (a, b) => new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime(),
    );

    res.json({
      students,
      attendanceLogs,
      payments,
      messSettings: db.messSettings,
      hasEnvPasscode: getEnvOwnerPasscode().length > 0,
    });
  });

  // Owner: Mark meal attendance from QR scan or manual Student ID
  app.post('/api/admin/attendance', requireOwner, (req, res) => {
    const body = req.body as { rawCode?: unknown; meal?: unknown; date?: unknown };
    const rawCode = typeof body.rawCode === 'string' ? body.rawCode : '';
    const meal = typeof body.meal === 'string' ? body.meal : '';
    const clientDate =
      typeof body.date === 'string' && DATE_REGEX.test(body.date)
        ? body.date
        : getLocalDateStr();

    if (!VALID_MEALS.has(meal as MealType)) {
      res.status(400).json({ error: 'Invalid meal type.' });
      return;
    }
    const typedMeal = meal as MealType;
    const studentId = extractStudentIdFromQr(rawCode);

    if (!studentId) {
      res.json({
        outcome: 'not_found',
        message: 'Empty or unreadable QR / Student ID.',
        meal: typedMeal,
        date: clientDate,
      });
      return;
    }

    const student = db.students.find((s) => s.studentId === studentId);
    if (!student) {
      res.json({
        outcome: 'not_found',
        message: `No registered student found for ID "${studentId}".`,
        meal: typedMeal,
        date: clientDate,
      });
      return;
    }

    if (!student.isActive || !student.isApproved) {
      res.json({
        outcome: 'inactive',
        message: `${student.name} (${student.studentId}) is inactive or awaiting approval.`,
        student: sanitizeStudent(student),
        meal: typedMeal,
        date: clientDate,
      });
      return;
    }

    const existing = db.attendanceLogs.find(
      (log) => log.studentId === studentId && log.date === clientDate && log.meal === typedMeal,
    );

    if (existing) {
      res.json({
        outcome: 'duplicate',
        message: `Already marked for ${typedMeal} today`,
        student: sanitizeStudent(student),
        meal: typedMeal,
        date: clientDate,
        existingLogTimestamp: existing.timestamp,
        feeSummary: computeFeeSummary(student),
      });
      return;
    }

    const nowIso = new Date().toISOString();
    const newLog: StoredAttendanceLog = {
      id: `ATT-${crypto.randomUUID().slice(0, 12)}`,
      studentId: student.studentId,
      studentName: student.name,
      roomNumber: student.roomNumber,
      date: clientDate,
      meal: typedMeal,
      timestamp: nowIso,
    };

    db.attendanceLogs.unshift(newLog);
    saveDatabase(db);

    res.status(201).json({
      outcome: 'success',
      message: `${student.name} marked for ${typedMeal}.`,
      student: sanitizeStudent(student),
      meal: typedMeal,
      date: clientDate,
      timestamp: nowIso,
      feeSummary: computeFeeSummary(student),
      log: newLog,
    });
  });

  // Owner: Record student fee payment
  app.post('/api/admin/payments', requireOwner, (req, res) => {
    const body = req.body as {
      studentId?: unknown;
      amount?: unknown;
      date?: unknown;
      method?: unknown;
      remarks?: unknown;
    };

    const studentId = typeof body.studentId === 'string' ? body.studentId.trim().toUpperCase() : '';
    const amount = Number(body.amount);
    const date = typeof body.date === 'string' ? body.date.trim() : '';
    const method = typeof body.method === 'string' ? body.method : '';
    const remarksRaw = typeof body.remarks === 'string' ? body.remarks.trim() : '';

    const student = db.students.find((s) => s.studentId === studentId);
    if (!student) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0 || amount > 100000) {
      res.status(400).json({ error: 'Payment amount must be between ₹1 and ₹1,00,000.' });
      return;
    }
    if (!DATE_REGEX.test(date)) {
      res.status(400).json({ error: 'Valid payment date (YYYY-MM-DD) is required.' });
      return;
    }
    if (!VALID_METHODS.has(method as PaymentMethod)) {
      res.status(400).json({ error: 'Invalid payment method.' });
      return;
    }

    const newPayment: StoredPaymentRecord = {
      id: `PAY-${crypto.randomUUID().slice(0, 12)}`,
      studentId: student.studentId,
      amount: Math.round(amount),
      date,
      method: method as PaymentMethod,
      remarks: (remarksRaw || 'Mess Fee Payment').slice(0, 200),
      recordedAt: new Date().toISOString(),
    };

    db.payments.unshift(newPayment);
    saveDatabase(db);

    res.status(201).json({ payment: newPayment });
  });

  // Owner: Enroll walk-in student
  app.post('/api/admin/students', requireOwner, (req, res) => {
    const body = req.body as {
      name?: unknown;
      roomNumber?: unknown;
      phone?: unknown;
      email?: unknown;
      monthlyFee?: unknown;
      password?: unknown;
    };

    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const roomNumber = typeof body.roomNumber === 'string' ? body.roomNumber.trim().toUpperCase() : '';
    const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const monthlyFee = Number(body.monthlyFee);
    const password = typeof body.password === 'string' ? body.password : '';

    if (name.length < 2 || name.length > 100) {
      res.status(400).json({ error: 'Student name must be between 2 and 100 characters.' });
      return;
    }
    if (roomNumber.length < 1 || roomNumber.length > 20) {
      res.status(400).json({ error: 'Room number is required.' });
      return;
    }
    if (phone.length < 7 || phone.length > 20) {
      res.status(400).json({ error: 'Valid phone number is required.' });
      return;
    }
    if (email && (!EMAIL_REGEX.test(email) || email.length > 150)) {
      res.status(400).json({ error: 'Please enter a valid email address or leave blank.' });
      return;
    }
    if (email && db.students.some((s) => s.email === email)) {
      res.status(409).json({ error: 'Another student already uses this email address.' });
      return;
    }
    if (Number.isNaN(monthlyFee) || monthlyFee < 0 || monthlyFee > 100000) {
      res.status(400).json({ error: 'Monthly fee must be between ₹0 and ₹1,00,000.' });
      return;
    }
    if (password && (password.length < MIN_PASSWORD_LENGTH || password.length > 128)) {
      res.status(400).json({
        error: `If provided, student password must be between ${MIN_PASSWORD_LENGTH} and 128 characters.`,
      });
      return;
    }

    const newStudent: StoredStudent = {
      studentId: generateStudentId(),
      name,
      roomNumber,
      phone,
      email,
      monthlyFee: Math.round(monthlyFee),
      isActive: true,
      isApproved: true,
      joinedAt: new Date().toISOString(),
      passwordAuth: password ? hashPassword(password) : null,
    };

    db.students.unshift(newStudent);
    saveDatabase(db);

    res.status(201).json({ student: sanitizeStudent(newStudent) });
  });

  // Owner: Edit student details or active status
  app.patch('/api/admin/students/:studentId', requireOwner, (req, res) => {
    const targetId = String(req.params.studentId || '').trim().toUpperCase();
    const student = db.students.find((s) => s.studentId === targetId);
    if (!student) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }

    const body = req.body as {
      name?: unknown;
      roomNumber?: unknown;
      phone?: unknown;
      email?: unknown;
      monthlyFee?: unknown;
      isActive?: unknown;
      isApproved?: unknown;
      newPassword?: unknown;
    };

    if (typeof body.name === 'string') {
      const n = body.name.trim();
      if (n.length < 2 || n.length > 100) {
        res.status(400).json({ error: 'Name must be between 2 and 100 characters.' });
        return;
      }
      student.name = n;
    }
    if (typeof body.roomNumber === 'string') {
      const r = body.roomNumber.trim().toUpperCase();
      if (r.length < 1 || r.length > 20) {
        res.status(400).json({ error: 'Room number is required.' });
        return;
      }
      student.roomNumber = r;
    }
    if (typeof body.phone === 'string') {
      const p = body.phone.trim();
      if (p.length < 7 || p.length > 20) {
        res.status(400).json({ error: 'Valid phone number is required.' });
        return;
      }
      student.phone = p;
    }
    if (typeof body.email === 'string') {
      const em = body.email.trim().toLowerCase();
      if (em && (!EMAIL_REGEX.test(em) || em.length > 150)) {
        res.status(400).json({ error: 'Invalid email address.' });
        return;
      }
      if (em && db.students.some((s) => s.studentId !== targetId && s.email === em)) {
        res.status(409).json({ error: 'Another student already uses this email address.' });
        return;
      }
      student.email = em;
    }
    if (body.monthlyFee !== undefined) {
      const fee = Number(body.monthlyFee);
      if (Number.isNaN(fee) || fee < 0 || fee > 100000) {
        res.status(400).json({ error: 'Monthly fee must be between ₹0 and ₹1,00,000.' });
        return;
      }
      student.monthlyFee = Math.round(fee);
    }
    if (typeof body.isActive === 'boolean') {
      student.isActive = body.isActive;
    }
    if (body.isApproved !== undefined) {
      if (typeof body.isApproved !== 'boolean') {
        res.status(400).json({ error: 'Approval status must be true or false.' });
        return;
      }
      student.isApproved = body.isApproved;
    }
    if (typeof body.newPassword === 'string' && body.newPassword.length > 0) {
      if (body.newPassword.length < MIN_PASSWORD_LENGTH || body.newPassword.length > 128) {
        res.status(400).json({
          error: `Password must be between ${MIN_PASSWORD_LENGTH} and 128 characters.`,
        });
        return;
      }
      student.passwordAuth = hashPassword(body.newPassword);
    }

    saveDatabase(db);
    res.json({ student: sanitizeStudent(student) });
  });

  // Owner: Delete student and cascade logs/payments
  app.delete('/api/admin/students/:studentId', requireOwner, (req, res) => {
    const targetId = String(req.params.studentId || '').trim().toUpperCase();
    const index = db.students.findIndex((s) => s.studentId === targetId);
    if (index === -1) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }

    db.students.splice(index, 1);
    db.attendanceLogs = db.attendanceLogs.filter((l) => l.studentId !== targetId);
    db.payments = db.payments.filter((p) => p.studentId !== targetId);
    saveDatabase(db);

    res.json({ ok: true });
  });

  // Owner: Update mess settings (and optionally owner password if not locked by env var)
  app.patch('/api/admin/settings', requireOwner, (req, res) => {
    const body = req.body as {
      messName?: unknown;
      defaultMonthlyFee?: unknown;
      newOwnerPassword?: unknown;
    };

    const messName = typeof body.messName === 'string' ? body.messName.trim() : '';
    const defaultMonthlyFee = Number(body.defaultMonthlyFee);
    const newOwnerPassword = typeof body.newOwnerPassword === 'string' ? body.newOwnerPassword : '';

    if (messName.length < 2 || messName.length > 80) {
      res.status(400).json({ error: 'Mess name must be between 2 and 80 characters.' });
      return;
    }
    if (Number.isNaN(defaultMonthlyFee) || defaultMonthlyFee < 0 || defaultMonthlyFee > 100000) {
      res.status(400).json({ error: 'Default monthly fee must be between ₹0 and ₹1,00,000.' });
      return;
    }

    if (newOwnerPassword) {
      if (getEnvOwnerPasscode().length > 0) {
        res.status(400).json({
          error: 'Owner password is managed by MESS_OWNER_PASSCODE environment variable.',
        });
        return;
      }
      if (newOwnerPassword.length < MIN_PASSWORD_LENGTH || newOwnerPassword.length > 128) {
        res.status(400).json({
          error: `New owner password must be between ${MIN_PASSWORD_LENGTH} and 128 characters.`,
        });
        return;
      }
      db.ownerAuth = hashPassword(newOwnerPassword);
    }

    db.messSettings = {
      messName,
      defaultMonthlyFee: Math.round(defaultMonthlyFee),
    };
    saveDatabase(db);

    res.json({ messSettings: db.messSettings });
  });

  // Unknown API routes return JSON 404
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MessLedger server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
