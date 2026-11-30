import { apiRequest } from '../../services/apiClient';
import {
  AuthMessageResponse,
  ChangePasswordInput,
  LoginCredentials,
  LoginResponse,
  MeResponse,
  User,
} from './types';

const TOKEN_KEY = 'auth_token';
const USER_KEY = 'auth_user';

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)
    : null;
}

function isUser(value: unknown): value is User {
  const record = asRecord(value);
  return Boolean(
    record &&
      typeof record.id === 'number' &&
      typeof record.username === 'string'
  );
}

/** Mencari user pada berbagai bentuk envelope API: {user}, {data:{user}}, {data:user}. */
function findUser(value: unknown): User | null {
  if (isUser(value)) return value;
  const record = asRecord(value);
  if (!record) return null;
  if ('user' in record) {
    const fromUser = findUser(record.user);
    if (fromUser) return fromUser;
  }
  if ('data' in record) return findUser(record.data);
  return null;
}

function findToken(value: unknown, keys: string[]): string | null {
  const record = asRecord(value);
  if (!record) return null;

  for (const key of keys) {
    const candidate = record[key];
    if (typeof candidate === 'string' && candidate.trim()) {
      return candidate.trim();
    }
  }

  if ('data' in record) {
    return findToken(record.data, keys);
  }

  return null;
}

export const authService = {
  async login(credentials: LoginCredentials): Promise<LoginResponse> {
    const response = await apiRequest<LoginResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    });

    const token = this.extractToken(response);
    const user = this.extractUser(response);

    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    }
    if (user) {
      localStorage.setItem(USER_KEY, JSON.stringify(user));
    }

    return response;
  },

  extractToken(response: unknown): string | null {
    return findToken(response, ['token', 'access_token']);
  },

  extractUser(response: unknown): User | null {
    return findUser(response);
  },

  /**
   * GET /auth/me — memastikan token masih valid dan menyegar data user
   * (role/status) dari server. 401 ditangani apiClient memicu logout otomatis.
   */
  async getCurrentUser(): Promise<User | null> {
    try {
      const response = await apiRequest<MeResponse>('/auth/me', {
        method: 'GET',
      });
      const user = this.extractUser(response);
      if (user) {
        localStorage.setItem(USER_KEY, JSON.stringify(user));
        return user;
      }
      return this.getStoredUser();
    } catch {
      // Jika gagal karena jaringan, pertahankan sesi lokal yang sudah ada.
      // Untuk 401, handler unauthorized sudah membersihkan sesi lebih dulu.
      return this.getStoredUser();
    }
  },

  /** POST /auth/logout — cabut token di server lalu hapus sesi lokal. */
  async logout(): Promise<void> {
    try {
      await apiRequest<AuthMessageResponse>('/auth/logout', {
        method: 'POST',
        skipUnauthorized: true,
      });
    } catch {
      // Tetap logout lokal meskipun server tidak merespons.
    } finally {
      this.clearLocalSession();
    }
  },

  clearLocalSession(): void {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  },

  getStoredToken(): string | null {
    return localStorage.getItem(TOKEN_KEY);
  },

  getStoredUser(): User | null {
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) return null;
    try {
      const parsed: unknown = JSON.parse(raw);
      return isUser(parsed) ? parsed : null;
    } catch {
      return null;
    }
  },

  /**
   * PUT /auth/password — server mencabut semua token setelah password diubah,
   * jadi aplikasi harus kembali ke halaman login setelah ini berhasil.
   */
  async changePassword(input: ChangePasswordInput): Promise<AuthMessageResponse> {
    return await apiRequest<AuthMessageResponse>('/auth/password', {
      method: 'PUT',
      body: JSON.stringify(input),
    });
  },
};
