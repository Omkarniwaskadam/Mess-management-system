import { AdminDashboard } from './components/AdminDashboard';
import { AuthScreen } from './components/AuthScreen';
import { ErrorBoundary } from './components/ErrorBoundary';
import { StudentDashboard } from './components/StudentDashboard';
import { MessProvider, useMess } from './context/MessContext';

function AppRouter() {
  const { bootstrapStatus, session, isAdmin, studentProfile } = useMess();

  if (!bootstrapStatus.loaded) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
        <p className="text-sm font-medium text-slate-600">Loading MessLedger...</p>
      </div>
    );
  }

  if (!session) {
    return <AuthScreen />;
  }

  if (session.role === 'owner' && isAdmin) {
    return <AdminDashboard />;
  }

  if (session.role === 'student' && studentProfile) {
    return <StudentDashboard />;
  }

  return <AuthScreen />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <MessProvider>
        <AppRouter />
      </MessProvider>
    </ErrorBoundary>
  );
}
