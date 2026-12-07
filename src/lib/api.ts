const BASE_URL = (import.meta.env.VITE_API_URL as string | undefined) ?? '/api/v1';

const ACCESS_KEY = 'easycafe.access';
const REFRESH_KEY = 'easycafe.refresh';

export class ApiError extends Error {
  status: number;
  details?: unknown;

  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

export const session = {
  access(): string | null {
    return sessionStorage.getItem(ACCESS_KEY) ?? localStorage.getItem(ACCESS_KEY);
  },
  refresh(): string | null {
    return sessionStorage.getItem(REFRESH_KEY) ?? localStorage.getItem(REFRESH_KEY);
  },
  save(accessToken: string, refreshToken?: string, remember = false) {
    const store = remember ? localStorage : sessionStorage;
    store.setItem(ACCESS_KEY, accessToken);
    if (refreshToken) store.setItem(REFRESH_KEY, refreshToken);
  },
  clear() {
    for (const store of [sessionStorage, localStorage]) {
      store.removeItem(ACCESS_KEY);
      store.removeItem(REFRESH_KEY);
    }
  },
};

let refreshing: Promise<boolean> | null = null;

async function refreshSession(): Promise<boolean> {
  const token = session.refresh();
  if (!token) return false;

  if (!refreshing) {
    refreshing = (async () => {
      try {
        const response = await fetch(`${BASE_URL}/auth/refresh`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ refreshToken: token }),
        });
        if (!response.ok) {
          session.clear();
          return false;
        }
        const data = (await response.json()) as { accessToken: string; refreshToken: string };
        const remember = Boolean(localStorage.getItem(REFRESH_KEY));
        session.save(data.accessToken, data.refreshToken, remember);
        return true;
      } catch {
        return false;
      } finally {
        refreshing = null;
      }
    })();
  }
  return refreshing;
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  auth?: boolean;
  signal?: AbortSignal;
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, auth = true, signal } = options;

  const send = async (): Promise<Response> => {
    const headers: Record<string, string> = {};
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (auth) {
      const token = session.access();
      if (token) headers.authorization = `Bearer ${token}`;
    }
    return fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
  };

  let response = await send();

  if (response.status === 401 && auth && (await refreshSession())) {
    response = await send();
  }

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    let details: unknown;
    try {
      const payload = (await response.json()) as { message?: unknown };
      details = payload;
      if (Array.isArray(payload.message)) message = String(payload.message[0]);
      else if (typeof payload.message === 'string') message = payload.message;
    } catch {
      /* non-JSON error body */
    }
    throw new ApiError(message, response.status, details);
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

/** Opens an SSE stream, re-authenticating through the query token. */
export function openStream(path: string, onEvent: (event: MessageEvent) => void) {
  const token = session.access();
  if (!token) return () => undefined;
  const source = new EventSource(`${BASE_URL}${path}?token=${encodeURIComponent(token)}`);
  source.onmessage = onEvent;
  ['order.created', 'order.updated'].forEach((type) =>
    source.addEventListener(type, onEvent as EventListener),
  );
  return () => source.close();
}
