import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { DashboardLayout } from './components/DashboardLayout';
import { Spinner } from './components/ui';
import { useMe } from './lib/queries';
import AdminPage from './pages/AdminPage';
import AlertsPage from './pages/AlertsPage';
import FloorPlanPage from './pages/FloorPlanPage';
import HistoryPage from './pages/HistoryPage';
import LivePage from './pages/LivePage';
import LoginPage from './pages/LoginPage';
import NotFoundPage from './pages/NotFoundPage';
import OverviewPage from './pages/OverviewPage';

function ProtectedLayout() {
  const me = useMe();
  const location = useLocation();

  if (me.isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Spinner className="h-8 w-8" />
          <p className="label">Iniciando sesión segura</p>
        </div>
      </div>
    );
  }

  if (me.isError || !me.data) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  return (
    <DashboardLayout user={me.data.user}>
      <Outlet />
    </DashboardLayout>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<ProtectedLayout />}>
        <Route path="/" element={<OverviewPage />} />
        <Route path="/monitoreo" element={<LivePage />} />
        <Route path="/plano" element={<FloorPlanPage />} />
        <Route path="/historico" element={<HistoryPage />} />
        <Route path="/alertas" element={<AlertsPage />} />
        <Route path="/admin" element={<AdminPage />} />
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
