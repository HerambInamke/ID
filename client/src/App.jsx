import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/Login';
import PatientDashboard from './pages/PatientDashboard';
import InsurerDashboard from './pages/InsurerDashboard';
function LoginRoute() { const { user, loading } = useAuth(); if (loading) return null; return user ? <Navigate to={user.role === 'patient' ? '/patient' : '/insurer'} replace /> : <Login />; }
export default function App() { return <Routes><Route path="/login" element={<LoginRoute />}/><Route path="/patient" element={<ProtectedRoute role="patient"><PatientDashboard /></ProtectedRoute>}/><Route path="/insurer" element={<ProtectedRoute role="insurer"><InsurerDashboard /></ProtectedRoute>}/><Route path="*" element={<Navigate to="/login" replace />}/></Routes>; }