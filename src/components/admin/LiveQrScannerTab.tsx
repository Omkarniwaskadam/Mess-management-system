import { Html5Qrcode } from 'html5-qrcode';
import {
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  Keyboard,
  RefreshCw,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMess } from '../../context/MessContext';
import type { MealType, ScanResult } from '../../types/mess';
import {
  formatCurrencyINR,
  formatTimeFromIso,
  getCurrentMealByTime,
  getLocalDateStr,
  playScanSound,
} from '../../utils/messHelpers';

const MEALS: MealType[] = ['Breakfast', 'Lunch', 'Dinner'];
const SCANNER_ELEMENT_ID = 'mess-qr-reader';

export function LiveQrScannerTab() {
  const { students, attendanceLogs, markAttendance } = useMess();

  const [selectedMeal, setSelectedMeal] = useState<MealType>(() => getCurrentMealByTime());
  const [manualId, setManualId] = useState('');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [processingScan, setProcessingScan] = useState(false);
  const [lastResult, setLastResult] = useState<ScanResult | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameras, setCameras] = useState<Array<{ id: string; label: string }>>([]);
  const [activeCameraId, setActiveCameraId] = useState<string | null>(null);

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const lastScannedRef = useRef<{ code: string; at: number }>({ code: '', at: 0 });
  const selectedMealRef = useRef<MealType>(selectedMeal);
  const soundEnabledRef = useRef<boolean>(soundEnabled);
  const processingRef = useRef<boolean>(false);

  useEffect(() => {
    selectedMealRef.current = selectedMeal;
  }, [selectedMeal]);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  const handleProcessScan = useCallback(
    async (rawCode: string, fromCamera: boolean) => {
      const now = Date.now();
      if (processingRef.current) return;
      if (
        fromCamera &&
        lastScannedRef.current.code === rawCode &&
        now - lastScannedRef.current.at < 2800
      ) {
        return;
      }
      if (fromCamera) {
        lastScannedRef.current = { code: rawCode, at: now };
      }

      processingRef.current = true;
      setProcessingScan(true);
      try {
        const result = await markAttendance(rawCode, selectedMealRef.current);
        setLastResult(result);

        if (soundEnabledRef.current) {
          if (result.outcome === 'success') {
            playScanSound('success');
          } else if (result.outcome === 'duplicate') {
            playScanSound('duplicate');
          } else {
            playScanSound('error');
          }
        }
      } finally {
        processingRef.current = false;
        setProcessingScan(false);
      }
    },
    [markAttendance],
  );

  const stopCamera = useCallback(async () => {
    const instance = scannerRef.current;
    scannerRef.current = null;
    if (instance) {
      try {
        if (instance.isScanning) {
          await instance.stop();
        }
        instance.clear();
      } catch {
        // Ignore cleanup errors
      }
    }
    setCameraActive(false);
    setCameraStarting(false);
  }, []);

  const startCamera = useCallback(
    async (preferredCameraId?: string) => {
      setCameraError(null);
      setCameraStarting(true);

      await stopCamera();

      try {
        const availableCameras = await Html5Qrcode.getCameras();
        if (!availableCameras || availableCameras.length === 0) {
          setCameraError('No camera device detected.');
          setCameraStarting(false);
          return;
        }

        setCameras(availableCameras.map((c) => ({ id: c.id, label: c.label || 'Camera' })));

        const backCam = availableCameras.find((c) =>
          /back|rear|environment/i.test(c.label),
        );
        const chosenId =
          preferredCameraId || (backCam ? backCam.id : availableCameras[0].id);
        setActiveCameraId(chosenId);

        const qrInstance = new Html5Qrcode(SCANNER_ELEMENT_ID);
        scannerRef.current = qrInstance;

        await qrInstance.start(
          chosenId,
          {
            fps: 10,
            qrbox: { width: 210, height: 210 },
            aspectRatio: 1.0,
          },
          (decodedText) => {
            void handleProcessScan(decodedText, true);
          },
          () => {
            // Frame scan miss
          },
        );

        setCameraActive(true);
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Camera access was denied or unavailable.';
        setCameraError(message);
        await stopCamera();
      } finally {
        setCameraStarting(false);
      }
    },
    [handleProcessScan, stopCamera],
  );

  useEffect(() => {
    return () => {
      void stopCamera();
    };
  }, [stopCamera]);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualId.trim()) return;
    void handleProcessScan(manualId.trim(), false);
    setManualId('');
  };

  const handleSwitchCamera = () => {
    if (cameras.length < 2) return;
    const currentIdx = cameras.findIndex((c) => c.id === activeCameraId);
    const nextCam = cameras[(currentIdx + 1) % cameras.length];
    void startCamera(nextCam.id);
  };

  const todayStr = getLocalDateStr();
  const mealCheckInsToday = useMemo(() => {
    return attendanceLogs
      .filter((log) => log.date === todayStr && log.meal === selectedMeal)
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }, [attendanceLogs, todayStr, selectedMeal]);

  const activeStudentsCount = useMemo(
    () => students.filter((s) => s.isActive && s.isApproved).length,
    [students],
  );

  return (
    <div className="space-y-5">
      {/* Meal Selector & Controls Header */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
        <div className="flex flex-col justify-between gap-3.5 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold text-slate-900">
              Meal Counter Check-In
            </h2>
          </div>

          <div className="flex items-center justify-between gap-2.5 sm:justify-end">
            <div className="flex flex-1 items-center gap-2 sm:flex-initial">
              <label htmlFor="meal-selector" className="text-xs font-medium text-slate-600 whitespace-nowrap">
                Meal:
              </label>
              <select
                id="meal-selector"
                value={selectedMeal}
                onChange={(e) => {
                  setSelectedMeal(e.target.value as MealType);
                  setLastResult(null);
                }}
                className="min-h-[44px] w-full sm:w-auto rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
              >
                {MEALS.map((meal) => (
                  <option key={meal} value={meal}>
                    {meal}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => setSoundEnabled((prev) => !prev)}
              aria-label={soundEnabled ? 'Mute scan sound' : 'Enable scan sound'}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 transition-colors hover:bg-slate-100"
            >
              {soundEnabled ? (
                <Volume2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
              ) : (
                <VolumeX className="h-4 w-4 text-slate-400" aria-hidden="true" />
              )}
              <span>{soundEnabled ? 'Sound On' : 'Muted'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Scanner Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start lg:gap-6">
        {/* 1. Camera Scanner */}
        <div className="order-1 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 lg:col-span-6 lg:col-start-1 lg:row-start-1">
          <div className="flex items-center justify-between gap-2.5 border-b border-slate-100 pb-3.5">
            <div className="min-w-0">
              <h3 className="font-display text-base font-bold text-slate-900">
                Camera QR Scanner
              </h3>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {cameraActive && cameras.length > 1 && (
                <button
                  type="button"
                  onClick={handleSwitchCamera}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Flip</span>
                </button>
              )}
              {!cameraActive ? (
                <button
                  type="button"
                  onClick={() => void startCamera()}
                  disabled={cameraStarting}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white whitespace-nowrap transition-colors hover:bg-emerald-800 disabled:opacity-60"
                >
                  <Camera className="h-4 w-4" aria-hidden="true" />
                  <span>{cameraStarting ? 'Starting...' : 'Start Camera'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void stopCamera()}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 whitespace-nowrap transition-colors hover:bg-red-100"
                >
                  <CameraOff className="h-4 w-4" aria-hidden="true" />
                  <span>Stop</span>
                </button>
              )}
            </div>
          </div>

          <div className="mt-4">
            <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-900">
              <div
                id={SCANNER_ELEMENT_ID}
                className={`w-full ${cameraActive ? 'min-h-[240px] sm:min-h-[280px]' : 'h-0 overflow-hidden'}`}
              />

              {!cameraActive && (
                <div className="flex min-h-[190px] sm:min-h-[240px] flex-col items-center justify-center p-5 text-center text-slate-300">
                  <Camera className="h-9 w-9 text-slate-400" aria-hidden="true" />
                  <p className="mt-2.5 text-sm font-medium text-white">
                    {cameraStarting ? 'Requesting camera...' : 'Camera paused'}
                  </p>
                </div>
              )}
            </div>

            {cameraError && (
              <div
                role="alert"
                className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs text-amber-900"
              >
                {cameraError}
              </div>
            )}
          </div>
        </div>

        {/* 2. Verification Result */}
        <div className="order-2 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 lg:col-span-6 lg:col-start-7 lg:row-start-1">
          <h3 className="font-display text-base font-bold text-slate-900">
            Verification Result
          </h3>

          {!lastResult ? (
            <div className="mt-3.5 rounded-xl border border-dashed border-slate-200 py-8 sm:py-10 text-center">
              <p className="text-sm font-medium text-slate-600">
                Ready for {selectedMeal}
              </p>
            </div>
          ) : lastResult.outcome === 'success' && lastResult.student ? (
            <div
              role="status"
              className="mt-3.5 rounded-xl border border-emerald-300 bg-emerald-50 p-4 sm:p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5 text-emerald-800">
                  <CheckCircle2 className="h-6 w-6 shrink-0" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-bold">Attendance Marked</p>
                    <p className="text-xs text-emerald-700 tabular-nums">
                      {lastResult.meal} · {formatTimeFromIso(lastResult.timestamp || '')}
                    </p>
                  </div>
                </div>
                <span className="font-mono text-xs font-semibold text-emerald-800">
                  {lastResult.student.studentId}
                </span>
              </div>

              <div className="mt-3.5 border-t border-emerald-200/80 pt-3">
                <p className="font-display text-xl font-bold text-slate-900">
                  {lastResult.student.name}
                </p>
                <p className="mt-0.5 text-sm font-medium text-slate-700 tabular-nums">
                  Room {lastResult.student.roomNumber}
                </p>
              </div>

              {lastResult.feeSummary && lastResult.feeSummary.pendingBalance > 0 && (
                <div className="mt-3.5 flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                  <span>
                    Pending balance:{' '}
                    <strong className="font-mono tabular-nums">
                      {formatCurrencyINR(lastResult.feeSummary.pendingBalance)}
                    </strong>{' '}
                    ({lastResult.feeSummary.status})
                  </span>
                </div>
              )}
            </div>
          ) : lastResult.outcome === 'duplicate' && lastResult.student ? (
            <div
              role="alert"
              className="mt-3.5 rounded-xl border border-amber-300 bg-amber-50 p-4 sm:p-5"
            >
              <div className="flex items-start gap-3 text-amber-900">
                <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-amber-700" aria-hidden="true" />
                <div>
                  <p className="text-sm font-bold">
                    Already marked for {lastResult.meal} today
                  </p>
                  <p className="mt-1 text-sm font-semibold text-slate-900">
                    {lastResult.student.name} · Room {lastResult.student.roomNumber}
                  </p>
                  <p className="mt-0.5 text-xs text-amber-800 tabular-nums">
                    Marked at {formatTimeFromIso(lastResult.existingLogTimestamp || '')} · {lastResult.student.studentId}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div
              role="alert"
              className="mt-3.5 rounded-xl border border-red-300 bg-red-50 p-4 sm:p-5"
            >
              <div className="flex items-start gap-3 text-red-900">
                <XCircle className="mt-0.5 h-6 w-6 shrink-0 text-red-700" aria-hidden="true" />
                <div>
                  <p className="text-sm font-bold">Scan Rejected</p>
                  <p className="mt-1 text-xs text-red-800">{lastResult.message}</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 3. Manual Student_ID Fallback */}
        <div className="order-3 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 lg:col-span-6 lg:col-start-1 lg:row-start-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Keyboard className="h-4 w-4 text-slate-600" aria-hidden="true" />
            <h3>Manual Student ID Entry</h3>
          </div>

          <form onSubmit={handleManualSubmit} className="mt-3 flex flex-col gap-2.5 sm:flex-row">
            <input
              type="text"
              value={manualId}
              onChange={(e) => setManualId(e.target.value)}
              placeholder="Student ID (e.g. HMS-...)"
              aria-label="Manual Student ID"
              className="min-h-[44px] flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
            />
            <button
              type="submit"
              disabled={processingScan}
              className="min-h-[44px] rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white whitespace-nowrap shrink-0 transition-colors hover:bg-slate-800 disabled:opacity-60"
            >
              {processingScan ? 'Marking...' : `Mark ${selectedMeal}`}
            </button>
          </form>
        </div>

        {/* 4. Today's Selected Meal Check-ins */}
        <div className="order-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 lg:col-span-6 lg:col-start-7 lg:row-start-2">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">
                Today&apos;s {selectedMeal} Headcount
              </h3>
            </div>
            <span className="font-mono text-lg font-bold text-emerald-700 tabular-nums">
              {mealCheckInsToday.length} / {activeStudentsCount}
            </span>
          </div>

          {mealCheckInsToday.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">
              No check-ins for {selectedMeal} today.
            </p>
          ) : (
            <div className="mt-2 divide-y divide-slate-100">
              {mealCheckInsToday.map((log) => {
                const st = students.find((s) => s.studentId === log.studentId);
                return (
                  <div
                    key={log.id}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {st ? st.name : log.studentName || log.studentId}
                      </p>
                      <p className="text-xs text-slate-500 tabular-nums">
                        Room {st ? st.roomNumber : log.roomNumber} · {log.studentId}
                      </p>
                    </div>
                    <span className="font-mono text-xs text-slate-600 tabular-nums shrink-0">
                      {formatTimeFromIso(log.timestamp)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
