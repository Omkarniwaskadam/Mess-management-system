export type MealType = 'Breakfast' | 'Lunch' | 'Dinner';

export type PaymentMethod = 'UPI' | 'Cash' | 'Bank Transfer';

export type PaymentStatus = 'Paid' | 'Partial' | 'Unpaid';

export type PortalRole = 'student' | 'owner';

export interface Student {
  studentId: string;
  name: string;
  roomNumber: string;
  phone: string;
  email: string;
  monthlyFee: number;
  isActive: boolean;
  isApproved: boolean;
  joinedAt: string;
  hasPassword?: boolean;
}

export interface AttendanceLog {
  id: string;
  studentId: string;
  studentName: string;
  roomNumber: string;
  date: string; // YYYY-MM-DD
  meal: MealType;
  timestamp: string;
}

export interface PaymentRecord {
  id: string;
  studentId: string;
  amount: number;
  date: string; // YYYY-MM-DD
  method: PaymentMethod;
  remarks: string;
  recordedAt: string;
}

export interface MessSettings {
  messName: string;
  defaultMonthlyFee: number;
}

export interface BootstrapStatus {
  loaded: boolean;
  messName: string;
  ownerName: string;
  defaultMonthlyFee: number;
  ownerConfigured: boolean;
  ownerNameConfigured: boolean;
  hasEnvPasscode: boolean;
}

export interface StudentFeeSummary {
  monthlyFee: number;
  totalPaid: number;
  pendingBalance: number;
  status: PaymentStatus;
}

export interface ScanResult {
  outcome: 'success' | 'duplicate' | 'not_found' | 'inactive' | 'error';
  message: string;
  student?: Student;
  meal: MealType;
  date: string;
  timestamp?: string;
  existingLogTimestamp?: string;
  feeSummary?: StudentFeeSummary;
}
