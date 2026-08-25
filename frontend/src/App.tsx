import { useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from './store/auth';
import Layout from './components/Layout';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import CollectionsPage from './pages/CollectionsPage';
import CollectionDetailPage from './pages/CollectionDetailPage';
import PlanEditorPage from './pages/PlanEditorPage';
import ApprovalQueuePage from './pages/ApprovalQueuePage';
import MaterialsPage from './pages/MaterialsPage';
import EnvironmentPage from './pages/EnvironmentPage';
import EvidenceExportPage from './pages/EvidenceExportPage';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, token } = useAuthStore();
  if (!token || !user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

export default function App() {
  const init = useAuthStore((s) => s.init);

  useEffect(() => {
    init();
  }, [init]);

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route path="collections" element={<CollectionsPage />} />
        <Route path="collections/:id" element={<CollectionDetailPage />} />
        <Route path="plans/:id" element={<PlanEditorPage />} />
        <Route path="plans/new" element={<PlanEditorPage />} />
        <Route path="approvals" element={<ApprovalQueuePage />} />
        <Route path="materials" element={<MaterialsPage />} />
        <Route path="environment" element={<EnvironmentPage />} />
        <Route path="evidence" element={<EvidenceExportPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
