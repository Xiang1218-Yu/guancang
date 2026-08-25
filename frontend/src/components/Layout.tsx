import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { ROLE_LABELS } from '../constants';

const NAV_ITEMS = [
  { to: '/', label: '总览', end: true },
  { to: '/approvals', label: '审批队列' },
  { to: '/materials', label: '材料追溯' },
  { to: '/environment', label: '环境观测' },
  { to: '/exports', label: '证据导出' },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="brand-seal">馆</div>
          <div>
            <div className="brand-title">馆藏修复证据</div>
            <div className="brand-sub">编排与审批系统</div>
          </div>
        </div>
        <nav className="sidebar-nav">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-footer">博物馆藏品保护修复</div>
      </aside>
      <div className="main">
        <header className="topbar">
          <div className="topbar-title">馆藏修复证据编排与审批系统</div>
          <div className="topbar-user">
            <span className="user-name">{user?.displayName}</span>
            {user && <span className={`badge role-badge role-${user.role.toLowerCase()}`}>{ROLE_LABELS[user.role]}</span>}
            <button className="btn btn-ghost btn-sm" onClick={handleLogout}>
              退出
            </button>
          </div>
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
