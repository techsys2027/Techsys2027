import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { ToastProvider } from './components/Toast';
import { CustomCursor } from './components/CustomCursor';
import { HomePage } from './pages/HomePage';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { AdminDashboard } from './pages/AdminDashboard';
import { EventPortalPage } from './pages/EventPortalPage';
import { PrizePortalPage } from './pages/PrizePortalPage';
import { RegistrationPortalPage } from './pages/RegistrationPortalPage';

function ProtectedPortalRoute() {
  const { admin, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-black text-white">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-white/15 border-t-[#10E86B]" />
      </div>
    );
  }
  if (!admin) {
    return <Navigate to="/admin/login" replace />;
  }
  if (admin.role === 'event_coordinator') return <EventPortalPage />;
  if (admin.role === 'prize_distributor') return <PrizePortalPage />;
  if (admin.role === 'registration') return <RegistrationPortalPage />;
  return <AdminDashboard />;
}

function CursorGate() {
  const { pathname } = useLocation();
  if (pathname.startsWith('/admin')) return null;
  return <CustomCursor />;
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <CursorGate />
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/admin/login" element={<AdminLoginPage />} />
            <Route path="/admin" element={<ProtectedPortalRoute />} />
            <Route path="/admin/*" element={<ProtectedPortalRoute />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
