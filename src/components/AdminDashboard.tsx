import { BarChart3, IndianRupee, LogOut, QrCode, Users } from 'lucide-react';
import { useState } from 'react';
import { useMess } from '../context/MessContext';
import { AppFooter } from './AppFooter';
import { LiveQrScannerTab } from './admin/LiveQrScannerTab';
import { OverviewAnalyticsTab } from './admin/OverviewAnalyticsTab';
import { PaymentManagementTab } from './admin/PaymentManagementTab';
import { StudentDirectoryTab } from './admin/StudentDirectoryTab';

type AdminTab = 'scanner' | 'overview' | 'payments' | 'directory';

const ADMIN_TABS: Array<{
  id: AdminTab;
  label: string;
  shortLabel: string;
  icon: typeof QrCode;
}> = [
  { id: 'scanner', label: 'Live QR Scanner', shortLabel: 'Scanner', icon: QrCode },
  { id: 'overview', label: 'Overview & Analytics', shortLabel: 'Overview', icon: BarChart3 },
  { id: 'payments', label: 'Payment Management', shortLabel: 'Payments', icon: IndianRupee },
  { id: 'directory', label: 'Student Directory', shortLabel: 'Directory', icon: Users },
];

export function AdminDashboard() {
  const { messSettings, ownerName, logout } = useMess();
  const [activeTab, setActiveTab] = useState<AdminTab>('scanner');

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

          <nav
            aria-label="Admin dashboard tabs"
            className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            {ADMIN_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 ${
                  activeTab === tab.id
                    ? 'font-semibold text-emerald-800 underline underline-offset-8'
                    : ''
                }`}
              >
                {tab.shortLabel}
              </button>
            ))}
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
        {/* Page Heading & Tablet Segmented Switcher */}
        <div className="mb-5 flex flex-col justify-between gap-3 border-b border-slate-200 pb-4 sm:mb-6 sm:pb-5 md:flex-row md:items-end">
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-slate-500">
              Mess Owner Console{ownerName ? ` · ${ownerName}` : ''}
            </p>
            <h1 className="mt-0.5 truncate font-display text-xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              {ADMIN_TABS.find((t) => t.id === activeTab)?.label}
            </h1>
          </div>

          <div className="hidden md:flex items-center gap-1 rounded-xl bg-slate-100 p-1 lg:hidden">
            {ADMIN_TABS.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                    activeTab === tab.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{tab.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        {activeTab === 'scanner' && <LiveQrScannerTab />}
        {activeTab === 'overview' && <OverviewAnalyticsTab />}
        {activeTab === 'payments' && <PaymentManagementTab />}
        {activeTab === 'directory' && <StudentDirectoryTab />}
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile admin navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 pb-safe backdrop-blur-md md:hidden"
      >
        <div className="grid h-14 grid-cols-4 items-center">
          {ADMIN_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex h-full min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                  isActive ? 'text-emerald-700' : 'text-slate-500'
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span>{tab.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <AppFooter mobileOffsetBreakpoint="md" />
    </div>
  );
}
