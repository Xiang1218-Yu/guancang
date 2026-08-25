import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import type { ReactNode } from 'react';
import Layout from './components/Layout';
import { useAuth } from './hooks/useAuth';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import ArtifactDetailPage from './pages/ArtifactDetailPage';
import AssessmentNewPage from './pages/AssessmentNewPage';
import PlanEditPage from './pages/PlanEditPage';
import ApprovalsPage from './pages/ApprovalsPage';
import MaterialsPage from './pages/MaterialsPage';
import EnvironmentPage from './pages/EnvironmentPage';
import ExportsPage from './pages/ExportsPage';

function RequireAuth({ children }: { children: ReactNode }) {
  const { token } = useAuth();
  if (!token) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route
          element={
            <RequireAuth>
              <Layout />
            </RequireAuth>
          }
        >
          <Route path="/" element={<DashboardPage />} />
          <Route path="/artifacts/:id" element={<ArtifactDetailPage />} />
          <Route path="/artifacts/:id/assessments/new" element={<AssessmentNewPage />} />
          <Route path="/plans/:id/edit" element={<PlanEditPage />} />
          <Route path="/approvals" element={<ApprovalsPage />} />
          <Route path="/materials" element={<MaterialsPage />} />
          <Route path="/environment" element={<EnvironmentPage />} />
          <Route path="/exports" element={<ExportsPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
