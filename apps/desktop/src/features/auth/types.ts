export interface User {
  id: number;
  name: string;
  username: string;
  email?: string;
  role: 'admin_gudang' | 'admin_kasir' | string;
  is_active?: number | boolean;
}

export interface LoginCredentials {
  username: string;
  password: string;
}

export interface LoginResponse {
  success?: boolean;
  message?: string;
  token?: string;
  token_type?: string;
  expires_at?: string;
  access_token?: string;
  data?: {
    token?: string;
    access_token?: string;
    user?: User;
  };
  user?: User;
}

/** GET /api/v1/auth/me */
export interface MeResponse {
  message?: string;
  user?: User;
  data?: User | { user?: User };
}

/** PUT /api/v1/auth/password */
export interface ChangePasswordInput {
  current_password: string;
  password: string;
  password_confirmation: string;
}

export interface AuthMessageResponse {
  message?: string;
}

export interface ApiErrorResponse {
  message?: string;
  errors?: Record<string, string[]>;
}
