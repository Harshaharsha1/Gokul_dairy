import { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth, getHomePathForRole } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';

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
      </BrowserRouter>
    </AuthProvider>
  );
}
