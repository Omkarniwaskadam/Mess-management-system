import type { MealType, PaymentRecord, PaymentStatus, Student, StudentFeeSummary } from '../types/mess';

export function getLocalDateStr(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getPastDateStr(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return getLocalDateStr(d);
}

export function getCurrentMealByTime(date: Date = new Date()): MealType {
  const hour = date.getHours();
  const minutes = date.getMinutes();
  const totalMinutes = hour * 60 + minutes;

  // Breakfast: 05:00 - 10:59
  if (totalMinutes >= 5 * 60 && totalMinutes < 11 * 60) {
    return 'Breakfast';
  }
  // Lunch: 11:00 - 16:29
  if (totalMinutes >= 11 * 60 && totalMinutes < 16 * 60 + 30) {
    return 'Lunch';
  }
  // Dinner: 16:30 - 04:59
  return 'Dinner';
}

export function formatCurrencyINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatReadableDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const dateObj = new Date(y, m - 1, d);
  return dateObj.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatTimeFromIso(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function getStudentFeeSummary(
  student: Student,
  payments: PaymentRecord[],
): StudentFeeSummary {
  const totalPaid = payments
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

export function extractStudentIdFromQr(rawText: string): string {
  const trimmed = rawText.trim();
  if (!trimmed) return '';
  try {
    const parsed = JSON.parse(trimmed);
    if (parsed && typeof parsed.studentId === 'string') {
      return parsed.studentId.trim().toUpperCase();
    }
  } catch {
    // Plain Student_ID string
  }
  return trimmed.toUpperCase();
}

export function playScanSound(kind: 'success' | 'duplicate' | 'error'): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playTone = (freq: number, startOffset: number, duration: number, type: OscillatorType = 'sine') => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.14, now + startOffset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
    };

    if (kind === 'success') {
      playTone(660, 0, 0.11, 'sine');
      playTone(880, 0.1, 0.18, 'sine');
    } else if (kind === 'duplicate') {
      playTone(440, 0, 0.12, 'triangle');
      playTone(440, 0.15, 0.14, 'triangle');
    } else {
      playTone(260, 0, 0.22, 'sawtooth');
    }
  } catch {
    // Ignore audio context restrictions
  }
}
