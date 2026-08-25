import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/auth';

const navItems = [
  { to: '/', label: '总览', icon: '📊', end: true },
  { to: '/collections', label: '藏品档案', icon: '🏛️' },
  { to: '/approvals', label: '审批队列', icon: '✅' },
  { to: '/materials', label: '材料追溯', icon: '🧪' },
  { to: '/environment', label: '环境观测', icon: '🌡️' },
  { to: '/evidence', label: '证据导出', icon: '📦' },
];

const roleLabels: Record<string, string> = {
  restorer: '修复师',
  collection_manager: '藏品管理员',
  committee_member: '学术委员',
  admin: '管理员',
};

export default function Layout() {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="app-layout">
      <aside className="sidebar">
        <div className="sidebar-logo">
          <div className="sidebar-logo-icon">馆</div>
          <div>
            <div style={{ fontSize: 14 }}>馆藏修复证据</div>
            <div style={{ fontSize: 11, opacity: 0.7 }}>编排与审批系统</div>
          </div>
        </div>
        <nav className="sidebar-nav">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
            >
              <span className="nav-icon">{item.icon}</span>
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
      </aside>
      <div className="main-content">
        <header className="header">
          <div style={{ color: 'var(--color-text-muted)', fontSize: 13 }}>
            馆藏文物修复全流程证据链管理平台
          </div>
          <div className="header-user">
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontWeight: 600 }}>{user?.displayName}</div>
              <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
                {user?.roles?.map((r) => roleLabels[r] || r).join(' / ')}
              </div>
            </div>
            <div className="user-avatar">{user?.displayName?.charAt(0) || 'U'}</div>
            <button className="btn-ghost btn-sm" onClick={handleLogout}>退出</button>
          </div>
        </header>
        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
