import { Component, Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth, getHomePathForRole } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';

class AppErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
          <div className="max-w-md rounded-2xl border border-red-200 bg-white p-6 text-center shadow-sm">
            <h2 className="text-lg font-bold text-red-700">Something went wrong</h2>
            <p className="mt-2 text-xs text-slate-600">
              {this.state.error?.message || 'Unexpected UI error.'}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 rounded-xl bg-green-700 px-4 py-2 text-xs font-semibold text-white hover:bg-green-800"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const LoginPage = lazy(() => import('./pages/LoginPage'));
const CustomerPortal = lazy(() => import('./pages/CustomerPortal'));
const StaffPortal = lazy(() => import('./pages/StaffPortal'));
const AdminPortal = lazy(() => import('./pages/AdminPortal'));

function RouteLoader() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm font-semibold text-green-700">
      Loading Gokula Fresh Dairy...
    </div>
  );
}

function RootRedirect() {
  const { session, role, authLoading } = useAuth();
  if (authLoading) return null;
  if (!session || !role) return <Navigate to="/login" replace />;
  return <Navigate to={getHomePathForRole(role)} replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppErrorBoundary>
          <Suspense fallback={<RouteLoader />}>
            <Routes>
          <Route path="/login" element={<LoginPage />} />

          <Route
            path="/customer/*"
            element={
              <ProtectedRoute allowedRole="CUSTOMER">
                <CustomerPortal />
              </ProtectedRoute>
            }
          />

          <Route
            path="/staff/*"
            element={
              <ProtectedRoute allowedRole="DELIVERY_STAFF">
                <StaffPortal />
              </ProtectedRoute>
            }
          />

          <Route
            path="/admin/*"
            element={
              <ProtectedRoute allowedRole="ADMIN">
                <AdminPortal />
              </ProtectedRoute>
            }
          />

          <Route path="/" element={<RootRedirect />} />
          <Route path="*" element={<RootRedirect />} />
            </Routes>
          </Suspense>
        </AppErrorBoundary>
      </BrowserRouter>
    </AuthProvider>
  );
}
