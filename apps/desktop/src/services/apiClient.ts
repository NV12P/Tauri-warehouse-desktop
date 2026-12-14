export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1/';
const API_ROOT = API_BASE_URL.replace(/\/+$/, '');

export interface ApiResponseEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
}

type UnauthorizedHandler = () => void;
type ForbiddenHandler = (message: string) => void;

let unauthorizedHandler: UnauthorizedHandler | null = null;
let isHandlingUnauthorized = false;
let forbiddenHandler: ForbiddenHandler | null = null;

/** Dipanggil App sekali saat mount untuk menangani token kedaluwarsa. */
export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  unauthorizedHandler = handler;
}

/** Dipanggil App sekali saat mount untuk menampilkan pesan akses ditolak. */
export function setForbiddenHandler(handler: ForbiddenHandler | null): void {
  forbiddenHandler = handler;
}

function notifyUnauthorized(): void {
  if (!unauthorizedHandler || isHandlingUnauthorized) return;
  isHandlingUnauthorized = true;
  try {
    unauthorizedHandler();
  } finally {
    isHandlingUnauthorized = false;
  }
}

export interface ApiRequestOptions extends RequestInit {
  /** Gunakan untuk endpoint yang 401-nya tidak boleh memicu logout otomatis. */
  skipUnauthorized?: boolean;
}

export class ApiError extends Error {
  status: number;
  data: unknown;

  constructor(message: string, status: number, data?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

export function getErrorMessage(error: unknown, fallback = 'Terjadi kesalahan.'): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

function extractErrorMessage(data: unknown, status: number): string {
  if (typeof data === 'object' && data !== null) {
    const record = data as Record<string, unknown>;

    if (typeof record.message === 'string' && record.message) {
      return record.message;
    }

    if (typeof record.errors === 'object' && record.errors !== null) {
      const messages = Object.values(record.errors as Record<string, unknown>)
        .flatMap((value) => (Array.isArray(value) ? value : [value]))
        .filter((value): value is string => typeof value === 'string' && value.length > 0);

      if (messages.length > 0) {
        return messages.join(', ');
      }
    }
  }

  return `Permintaan gagal dengan status ${status}`;
}

export async function apiRequest<T>(
  endpoint: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const { skipUnauthorized = false, ...fetchOptions } = options;
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const url = `${API_ROOT}${cleanEndpoint}`;

  const token = localStorage.getItem('auth_token');
  const isFormData =
    typeof FormData !== 'undefined' && fetchOptions.body instanceof FormData;

  const headers: HeadersInit = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    'Accept': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
    ...fetchOptions.headers,
  };

  try {
    const response = await fetch(url, {
      ...fetchOptions,
      headers,
    });

    const contentType = response.headers.get('content-type');
    const isJson = contentType && contentType.includes('application/json');
    const data = isJson ? await response.json() : await response.text();

    if (!response.ok) {
      const message = extractErrorMessage(data, response.status);
      if (response.status === 401 && !skipUnauthorized) {
        notifyUnauthorized();
      }
      if (response.status === 403) {
        forbiddenHandler?.(message);
      }
      throw new ApiError(message, response.status, data);
    }

    return data as T;
  } catch (error: unknown) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError(
      `Tidak dapat terhubung ke server API (${API_BASE_URL}). Pastikan server backend sedang berjalan.`,
      0,
      error
    );
  }
}

export { API_ROOT };
