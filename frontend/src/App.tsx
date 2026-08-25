import { Navigate, Route, Routes, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from './auth';
import { LABELS } from './api';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Collections from './pages/Collections';
import CollectionDetail from './pages/CollectionDetail';
import Assessment from './pages/Assessment';
import PlanEditor from './pages/PlanEditor';
import Approvals from './pages/Approvals';
import Materials from './pages/Materials';
import Environment from './pages/Environment';
import Evidence from './pages/Evidence';

const NAV = [
  { to: '/', label: '总览', ic: '▤', end: true },
  { to: '/collections', label: '藏品档案', ic: '▦' },
  { to: '/assessment', label: '状况评估', ic: '◈' },
  { to: '/plans', label: '计划编辑', ic: '✎' },
  { to: '/approvals', label: '审批队列', ic: '✓' },
  { to: '/materials', label: '材料追溯', ic: '⚗' },
  { to: '/environment', label: '环境观测', ic: '☀' },
  { to: '/evidence', label: '证据导出', ic: '⎙' },
];

function Shell() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <h1>馆藏修复证据系统</h1>
          <p>Conservation Evidence Orchestration</p>
        </div>
        <nav className="nav">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => (isActive ? 'active' : '')}>
              <span className="ic">{n.ic}</span>
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="userbox">
          <div className="name">{user?.displayName}</div>
          <div className="role">{LABELS.role[user?.role || '']}</div>
          <button onClick={() => { logout(); nav('/login'); }}>退出登录</button>
        </div>
      </aside>
      <main className="main">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/collections" element={<Collections />} />
          <Route path="/collections/:id" element={<CollectionDetail />} />
          <Route path="/assessment" element={<Assessment />} />
          <Route path="/plans" element={<PlanEditor />} />
          <Route path="/approvals" element={<Approvals />} />
          <Route path="/materials" element={<Materials />} />
          <Route path="/environment" element={<Environment />} />
          <Route path="/evidence" element={<Evidence />} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </main>
    </div>
  );
}

export default function App() {
  const { user } = useAuth();
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" /> : <Login />} />
      <Route path="/*" element={user ? <Shell /> : <Navigate to="/login" />} />
    </Routes>
  );
}
