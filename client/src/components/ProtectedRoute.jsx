import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ role, children }) {
  const { user, loading } = useAuth();

  if (loading) return <div className="route-loading">Loading your session…</div>;
  if (!user || (role && user.role !== role)) return <Navigate to="/login" replace />;

  return children;
}