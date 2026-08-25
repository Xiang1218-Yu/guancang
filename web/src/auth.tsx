import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { api, getUserId, setUserId, User } from './api';

interface AuthCtx {
  users: User[];
  user: User | null;
  switchUser: (id: string) => void;
  ready: boolean;
}

const Ctx = createContext<AuthCtx>({ users: [], user: null, switchUser: () => {}, ready: false });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [users, setUsers] = useState<User[]>([]);
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    api<User[]>('/auth/users')
      .then((list) => {
        setUsers(list);
        const savedId = getUserId();
        const current = list.find((u) => u.id === savedId) || list[0];
        if (current) {
          setUserId(current.id);
          setUser(current);
        }
      })
      .finally(() => setReady(true));
  }, []);

  const switchUser = (id: string) => {
    const next = users.find((u) => u.id === id);
    if (next) {
      setUserId(id);
      setUser(next);
      window.location.reload();
    }
  };

  // 身份就绪前不渲染业务页面，避免未带 x-user-id 的请求被后端拒绝
  if (!ready || !user) {
    return <Ctx.Provider value={{ users, user, switchUser, ready }}>
      <div style={{ padding: 48, textAlign: 'center', color: '#6b7280' }}>正在加载馆藏修复证据系统…</div>
    </Ctx.Provider>;
  }

  return <Ctx.Provider value={{ users, user, switchUser, ready }}>{children}</Ctx.Provider>;
}

export function useAuth() {
  return useContext(Ctx);
}
