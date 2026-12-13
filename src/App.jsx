import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth, getHomePathForRole } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import LoginPage from './pages/LoginPage';
import CustomerPortal from './pages/CustomerPortal';
import StaffPortal from './pages/StaffPortal';
import AdminPortal from './pages/AdminPortal';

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
      </BrowserRouter>
    </AuthProvider>
  );
}
