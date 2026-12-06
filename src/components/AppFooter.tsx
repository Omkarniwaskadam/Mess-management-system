import { useMess } from '../context/MessContext';

interface AppFooterProps {
  mobileOffsetBreakpoint?: 'none' | 'md' | 'lg';
}

export function AppFooter({ mobileOffsetBreakpoint = 'none' }: AppFooterProps) {
  const { messSettings } = useMess();

  const offsetClass =
    mobileOffsetBreakpoint === 'lg'
      ? 'mb-14 lg:mb-0'
      : mobileOffsetBreakpoint === 'md'
      ? 'mb-14 md:mb-0'
      : '';

  return (
    <footer
      className={`border-t border-slate-200 bg-white px-4 py-5 sm:px-6 ${offsetClass}`}
    >
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-2 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span className="font-medium text-slate-700">{messSettings.messName}</span>
          <span aria-hidden="true">·</span>
          <span>Hostel Mess Attendance &amp; Fee Management</span>
        </div>
        <span className="text-xs text-slate-400">
          &copy; {new Date().getFullYear()} {messSettings.messName}
        </span>
      </div>
    </footer>
  );
}
