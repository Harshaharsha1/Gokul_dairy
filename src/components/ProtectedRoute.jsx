import { Navigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth, getHomePathForRole } from '../context/AuthContext';

export default function ProtectedRoute({ allowedRole, children }) {
  const { session, role, authLoading } = useAuth();

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f6faf7]">
        <div className="flex items-center gap-3 rounded-2xl border border-emerald-100 bg-white px-6 py-4 shadow-xs">
          <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
          <span className="text-sm font-semibold text-slate-700">
            Verifying session &amp; role...
          </span>
        </div>
      </div>
    );
  }

  if (!session || !role) {
    return <Navigate to="/login" replace />;
  }

  // Strictly block access to another role's routes even via manual URL change
  if (role !== allowedRole) {
    return <Navigate to={getHomePathForRole(role)} replace />;
  }

  return children;
}
