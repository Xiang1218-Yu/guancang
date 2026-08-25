import React from 'react';
import ReactDOM from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { AuthProvider } from './auth';
import Layout from './components/Layout';
import OverviewPage from './pages/OverviewPage';
import CollectionsPage from './pages/CollectionsPage';
import CollectionDetailPage from './pages/CollectionDetailPage';
import AssessmentsPage from './pages/AssessmentsPage';
import PlansPage from './pages/PlansPage';
import PlanEditorPage from './pages/PlanEditorPage';
import ApprovalsPage from './pages/ApprovalsPage';
import MaterialsPage from './pages/MaterialsPage';
import EnvironmentPage from './pages/EnvironmentPage';
import EvidencePage from './pages/EvidencePage';
import './index.css';

const router = createBrowserRouter([
  {
    path: '/',
    element: <Layout />,
    children: [
      { index: true, element: <OverviewPage /> },
      { path: 'collections', element: <CollectionsPage /> },
      { path: 'collections/:id', element: <CollectionDetailPage /> },
      { path: 'assessments', element: <AssessmentsPage /> },
      { path: 'plans', element: <PlansPage /> },
      { path: 'plans/new', element: <PlanEditorPage /> },
      { path: 'plans/:id', element: <PlanEditorPage /> },
      { path: 'approvals', element: <ApprovalsPage /> },
      { path: 'materials', element: <MaterialsPage /> },
      { path: 'environment', element: <EnvironmentPage /> },
      { path: 'evidence', element: <EvidencePage /> },
    ],
  },
]);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  </React.StrictMode>,
);
