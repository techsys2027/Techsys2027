import { beginGlobalLoad, endGlobalLoad } from '../components/GlobalLoader';

export class ApiError extends Error {
  status: number;
  details?: unknown;
  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '')
  .trim()
  .replace(/\/+$/, '');

export function resolveApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return API_BASE_URL ? `${API_BASE_URL}${normalizedPath}` : normalizedPath;
}

function extractErrorMessage(payload: any, status: number): string {
  if (payload?.error && typeof payload.error === 'string' && payload.error !== 'Validation failed') {
    return payload.error;
  }
  const details = payload?.details;
  if (details && typeof details === 'object') {
    const fieldErrors = details.fieldErrors && typeof details.fieldErrors === 'object'
      ? details.fieldErrors
      : details;
    for (const [field, val] of Object.entries(fieldErrors)) {
      if (Array.isArray(val) && val.length > 0 && typeof val[0] === 'string') {
        return `${field}: ${val[0]}`;
      }
      if (typeof val === 'string' && val.trim()) {
        return val;
      }
    }
    if (Array.isArray(details.formErrors) && typeof details.formErrors[0] === 'string') {
      return details.formErrors[0];
    }
  }
  if (payload?.error && typeof payload.error === 'string') return payload.error;
  if (payload?.message && typeof payload.message === 'string' && !payload.message.trim().startsWith('<')) {
    return payload.message;
  }
  if (status === 413) return 'Uploaded image is too large. Please choose a smaller screenshot.';
  if (status === 429) return 'Too many requests. Please wait a moment and try again.';
  if (status === 401) return 'Session expired or invalid credentials. Please sign in again.';
  if (status === 403) return 'You do not have permission to perform this action.';
  if (status >= 500) return 'Server error occurred. Please try again in a moment.';
  return `Request failed (${status})`;
}

export interface ApiRequestOptions extends RequestInit {
  showLoader?: boolean;
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const { showLoader, ...fetchOptions } = options;
  const method = String(fetchOptions.method || 'GET').toUpperCase();
  const shouldShowLoader =
    typeof showLoader === 'boolean' ? showLoader : method !== 'GET' && method !== 'HEAD';

  const isFormData = fetchOptions.body instanceof FormData;
  const headers: Record<string, string> = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...((fetchOptions.headers as Record<string, string>) || {}),
  };

  if (shouldShowLoader) beginGlobalLoad();
  try {
    let res: Response;
    try {
      res = await fetch(resolveApiUrl(path), {
        ...fetchOptions,
        headers,
        credentials: 'include',
      });
    } catch {
      throw new ApiError(
        'Unable to reach the server. Please check your internet connection and try again.',
        0
      );
    }

    let payload: any = null;
    const contentType = res.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');
    if (isJson) {
      payload = await res.json().catch(() => null);
    } else {
      const text = await res.text().catch(() => '');
      payload = text ? { message: text } : null;
    }

    if (!res.ok) {
      throw new ApiError(
        extractErrorMessage(payload, res.status),
        res.status,
        payload?.details
      );
    }

    if (!isJson || payload === null) {
      throw new ApiError(
        API_BASE_URL
          ? 'API server returned an invalid response. Check VITE_API_BASE_URL.'
          : 'API server is not configured. Set VITE_API_BASE_URL to your backend URL.',
        res.status
      );
    }

    return payload as T;
  } finally {
    if (shouldShowLoader) endGlobalLoad();
  }
}
