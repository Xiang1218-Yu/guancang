import { useState } from 'react';
import { useAuth } from '../auth';

const DEMO = [
  { u: 'restorer', label: '修复师 林修远' },
  { u: 'manager', label: '藏品管理员 苏文清' },
  { u: 'committee', label: '学术委员会 陈学者' },
];

export default function Login() {
  const { login } = useAuth();
  const [username, setUsername] = useState('restorer');
  const [password, setPassword] = useState('pass123');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setLoading(true);
    try {
      await login(username, password);
    } catch (e: any) {
      setErr(e.response?.data?.message || '登录失败');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-wrap">
      <form className="login-card" onSubmit={submit}>
        <h1>馆藏修复证据编排与审批系统</h1>
        <p className="sub">修复师 · 藏品管理员 · 学术委员会 协作平台</p>
        <label className="field">
          <span>用户名</span>
          <input value={username} onChange={(e) => setUsername(e.target.value)} autoFocus />
        </label>
        <label className="field">
          <span>密码</span>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {err && <div className="err">{err}</div>}
        <button className="btn" style={{ width: '100%' }} disabled={loading}>
          {loading ? '登录中…' : '登录'}
        </button>
        <div className="demo">
          <div className="mb">演示账号（密码均为 <code>pass123</code>）：</div>
          {DEMO.map((d) => (
            <div key={d.u} className="row" style={{ justifyContent: 'space-between', marginBottom: 4 }}>
              <span>{d.label} · <code>{d.u}</code></span>
              <button
                type="button"
                className="btn ghost sm"
                onClick={() => { setUsername(d.u); setPassword('pass123'); }}
              >
                填入
              </button>
            </div>
          ))}
        </div>
      </form>
    </div>
  );
}
