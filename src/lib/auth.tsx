import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { request, session, ApiError } from './api';
import type { AuthResponse, CafeSettings, MeResponse, SessionUser, TenantInfo } from './types';

interface AuthState {
  user: SessionUser | null;
  tenant: TenantInfo | null;
  settings: CafeSettings | null;
  ready: boolean;
  login: (email: string, password: string, remember: boolean) => Promise<SessionUser>;
  register: (input: {
    ownerName: string;
    cafeName: string;
    email: string;
    password: string;
    city?: string;
  }) => Promise<SessionUser>;
  logout: () => Promise<void>;
  reload: () => Promise<void>;
  can: (...roles: SessionUser['role'][]) => boolean;
}

const AuthContext = createContext<AuthState | null>(null);

/**
 * React StrictMode mounts effects twice in development. Refresh tokens are
 * single-use and rotate on every call, so the bootstrap is shared through one
 * module-level promise instead of racing itself into a 401.
 */
let bootstrapPromise: Promise<boolean> | null = null;

function bootstrapSession(): Promise<boolean> {
  if (bootstrapPromise) return bootstrapPromise;
  bootstrapPromise = (async () => {
    if (!session.refresh()) return false;
    try {
      const auth = await request<AuthResponse>('/auth/refresh', {
        method: 'POST',
        auth: false,
        body: { refreshToken: session.refresh() },
      });
      session.save(auth.accessToken, auth.refreshToken, Boolean(localStorage.getItem('easycafe.refresh')));
      return true;
    } catch {
      session.clear();
      return false;
    }
  })();
  return bootstrapPromise;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [tenant, setTenant] = useState<TenantInfo | null>(null);
  const [settings, setSettings] = useState<CafeSettings | null>(null);
  const [ready, setReady] = useState(false);

  const hydrate = useCallback(async () => {
    const me = await request<MeResponse>('/auth/me');
    setUser({
      id: me.user.id,
      name: me.user.name,
      email: me.user.email,
      role: me.user.role,
      tenantId: me.user.tenantId,
    });
    setTenant(me.tenant);
    setSettings(me.settings);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (await bootstrapSession()) {
          if (!cancelled) await hydrate();
        }
      } catch {
        session.clear();
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [hydrate]);

  const login = useCallback(
    async (email: string, password: string, remember: boolean) => {
      const auth = await request<AuthResponse>('/auth/login', {
        method: 'POST',
        auth: false,
        body: { email, password },
      });
      session.save(auth.accessToken, auth.refreshToken, remember);
      await hydrate();
      return auth.user;
    },
    [hydrate],
  );

  const register = useCallback(
    async (input: { ownerName: string; cafeName: string; email: string; password: string; city?: string }) => {
      const auth = await request<AuthResponse>('/auth/register', {
        method: 'POST',
        auth: false,
        body: input,
      });
      session.save(auth.accessToken, auth.refreshToken, true);
      await hydrate();
      return auth.user;
    },
    [hydrate],
  );

  const logout = useCallback(async () => {
    const refreshToken = session.refresh();
    if (refreshToken) {
      try {
        await request('/auth/logout', { method: 'POST', auth: false, body: { refreshToken } });
      } catch (error) {
        if (!(error instanceof ApiError)) throw error;
      }
    }
    session.clear();
    bootstrapPromise = null;
    setUser(null);
    setTenant(null);
    setSettings(null);
  }, []);

  const can = useCallback(
    (...roles: SessionUser['role'][]) => Boolean(user && roles.includes(user.role)),
    [user],
  );

  const value = useMemo<AuthState>(
    () => ({
      user,
      tenant,
      settings,
      ready,
      login,
      register,
      logout,
      reload: hydrate,
      can,
    }),
    [user, tenant, settings, ready, login, register, logout, hydrate, can],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
