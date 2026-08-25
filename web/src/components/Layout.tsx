import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useAuth } from '../auth';
import { api, ROLE_LABEL, Role } from '../api';

const NAV = [
  { to: '/', key: 'overview', label: '总览', icon: '🏛' },
  { to: '/collections', key: 'collections', label: '藏品档案', icon: '🏺' },
  { to: '/assessments', key: 'assessments', label: '状况评估', icon: '🔍' },
  { to: '/plans', key: 'plans', label: '修复计划', icon: '📋' },
  { to: '/approvals', key: 'approvals', label: '审批队列', icon: '✅' },
  { to: '/materials', key: 'materials', label: '材料追溯', icon: '🧪' },
  { to: '/environment', key: 'environment', label: '环境观测', icon: '🌡' },
  { to: '/evidence', key: 'evidence', label: '证据导出', icon: '📦' },
];

const TITLES: Record<string, string> = {
  overview: '总览',
  collections: '藏品档案',
  assessments: '状况评估',
  plans: '修复计划编制',
  approvals: '审批队列',
  materials: '材料追溯与操作日志',
  environment: '环境观测',
  evidence: '证据导出',
};

export default function Layout() {
  const { users, user, switchUser } = useAuth();
  const [pending, setPending] = useState(0);
  const location = useLocation();

  useEffect(() => {
    if (user) {
      api<Array<unknown>>('/approvals/queue').then((q) => setPending(q.length)).catch(() => {});
    }
  }, [user, location.pathname]);

  const activeKey = NAV.find((n) => (n.to === '/' ? location.pathname === '/' : location.pathname.startsWith(n.to)))?.key || 'overview';

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="title">馆藏修复证据系统</div>
          <div className="sub">证据编排 · 多角色审批 · 全程留痕</div>
        </div>
        <nav className="sidebar-nav">
          {NAV.map((n) => (
            <NavLink key={n.key} to={n.to} className={({ isActive }) => `nav-item ${isActive && n.key === activeKey ? 'active' : ''}${n.to === '/' && location.pathname === '/' ? ' active' : ''}`}>
              <span className="icon">{n.icon}</span>
              <span>{n.label}</span>
              {n.key === 'approvals' && pending > 0 && <span className="nav-badge">{pending}</span>}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-footer">修复师 · 藏品管理员 · 学术委员会协同平台</div>
      </aside>
      <div className="main">
        <header className="topbar">
          <div className="page-title">{TITLES[activeKey]}</div>
          <div className="user-switch">
            <span className={`role-chip role-${user?.role}`}>{user ? ROLE_LABEL[user.role as Role] : ''}</span>
            <label>当前身份</label>
            <select value={user?.id || ''} onChange={(e) => switchUser(e.target.value)}>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}（{ROLE_LABEL[u.role]}）
                </option>
              ))}
            </select>
          </div>
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
