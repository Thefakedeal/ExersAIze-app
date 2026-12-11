import { API_BASE_URL } from '@/constants/api';
import { getToken } from '@/services/auth-storage';

const CACHE_TTL_MS = 5 * 60 * 1000;

type CacheEntry = {
  data: unknown;
  expiresAt: number;
};

// Successful GET responses are cached here so repeated reads don't hit the
// network. Cleared on logout so guest and authenticated data never mix.
const cache = new Map<string, CacheEntry>();

export function clearCache(): void {
  cache.clear();
}

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

type FetchOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  /** Attach the stored bearer token. Defaults to false (guest request). */
  authenticated?: boolean;
  /** Cache GET responses. Defaults to true. */
  cache?: boolean;
};

/**
 * Sends a request to the Exersaize API and parses the JSON response.
 * Throws `ApiError` when the server returns an error status.
 */
export async function fetchApi<T>(path: string, options: FetchOptions = {}): Promise<T> {
  const method = options.method ?? 'GET';
  const useCache = method === 'GET' && options.cache !== false;
  const cacheKey = `${method}:${options.authenticated ? 'user' : 'guest'}:${path}`;

  if (useCache) {
    const cached = cache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data as T;
    }
  }

  const headers: Record<string, string> = { Accept: 'application/json' };

  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (options.authenticated) {
    const token = await getToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });

  const data: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    throw new ApiError(response.status, errorMessage(data, response.status));
  }

  if (useCache) {
    cache.set(cacheKey, { data, expiresAt: Date.now() + CACHE_TTL_MS });
  }

  return data as T;
}

function errorMessage(data: unknown, status: number): string {
  if (
    data &&
    typeof data === 'object' &&
    typeof (data as { message?: unknown }).message === 'string'
  ) {
    return (data as { message: string }).message;
  }
  return `Request failed (${status})`;
}
