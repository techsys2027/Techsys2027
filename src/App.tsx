import { Suspense, lazy, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Film } from 'lucide-react';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { ToastProvider } from './components/Toast';
import { CustomCursor } from './components/CustomCursor';
import { GlobalLoader } from './components/GlobalLoader';
import { ReelsUploadModal } from './components/ReelsUploadModal';
import { HomePage } from './pages/HomePage';

// Code-split admin & role portals so public homepage loads dramatically faster
const AdminLoginPage = lazy(() =>
  import('./pages/AdminLoginPage').then((m) => ({ default: m.AdminLoginPage }))
);
const AdminDashboard = lazy(() =>
  import('./pages/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);
const EventPortalPage = lazy(() =>
  import('./pages/EventPortalPage').then((m) => ({ default: m.EventPortalPage }))
);
const PrizePortalPage = lazy(() =>
  import('./pages/PrizePortalPage').then((m) => ({ default: m.PrizePortalPage }))
);
const RegistrationPortalPage = lazy(() =>
  import('./pages/RegistrationPortalPage').then((m) => ({
    default: m.RegistrationPortalPage,
  }))
);

function RouteSpinner() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-black text-white">
      <div className="h-10 w-10 animate-spin rounded-full border-2 border-white/15 border-t-[#10E86B]" />
    </div>
  );
}

function ProtectedPortalRoute() {
  const { admin, loading } = useAuth();
  if (loading) return <RouteSpinner />;
  if (!admin) return <Navigate to="/admin/login" replace />;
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

function FloatingCornerActions() {
  const { pathname } = useLocation();
  const [reelsOpen, setReelsOpen] = useState(false);
  if (pathname.startsWith('/admin')) return null;
  return (
    <>
      <button
        type="button"
        onClick={() => setReelsOpen(true)}
        aria-label="Upload Reel"
        className="fixed bottom-16 right-4 z-[90] inline-flex items-center gap-2 rounded-full border border-[#C9A44C]/55 bg-[#0c1411]/95 px-4 py-2 text-[11px] font-semibold text-[#f3dca0] shadow-[0_8px_28px_rgba(0,0,0,0.55),0_0_20px_-8px_rgba(201,164,76,0.55)] backdrop-blur-md transition duration-200 hover:-translate-y-0.5 hover:border-[#10E86B]/70 hover:bg-[#111e18] hover:text-white"
      >
        <Film className="h-3.5 w-3.5 text-[#10E86B]" />
        <span>Upload Reel</span>
      </button>
      <a
        href="https://inovexa-technologies.netlify.app/"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Powered by Inovexa Technologies"
        className="fixed bottom-4 right-4 z-[90] inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#0f171a]/95 px-3.5 py-2 text-[11px] font-medium text-[#d7e0e3] shadow-[0_8px_28px_rgba(0,0,0,0.45)] backdrop-blur-md transition duration-200 hover:-translate-y-0.5 hover:border-[#10E86B]/60 hover:bg-[#131d21] hover:text-white"
      >
        <span className="h-2 w-2 rounded-full bg-[#10E86B] shadow-[0_0_8px_#10E86B]" />
        <span>
          Powered by <strong className="font-semibold text-white">Inovexa Technologies</strong>
        </span>
      </a>
      <ReelsUploadModal open={reelsOpen} onClose={() => setReelsOpen(false)} />
    </>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <GlobalLoader />
          <CursorGate />
          <FloatingCornerActions />
          <Suspense fallback={<RouteSpinner />}>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/admin/login" element={<AdminLoginPage />} />
              <Route path="/admin" element={<ProtectedPortalRoute />} />
              <Route path="/admin/*" element={<ProtectedPortalRoute />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
