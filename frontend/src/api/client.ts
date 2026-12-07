/**
 * Frontend REST API Client
 * Attaches active Bearer session token and normalizes backend API error responses.
 */
let authToken: string | null = null;
let pendingRequestCount = 0;
const pendingListeners = new Set<(count: number) => void>();

function notifyPendingListeners() {
  pendingListeners.forEach((cb) => cb(pendingRequestCount));
}

export function subscribePendingRequests(listener: (count: number) => void): () => void {
  pendingListeners.add(listener);
  listener(pendingRequestCount);
  return () => {
    pendingListeners.delete(listener);
  };
}

export function setAuthToken(token: string | null) {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(status: number, message: string, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function apiRequest<T>(
  path: string,
  options: {
    method?: "GET" | "POST" | "PATCH" | "DELETE";
    body?: unknown;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (authToken) {
    headers["Authorization"] = `Bearer ${authToken}`;
  }

  pendingRequestCount += 1;
  notifyPendingListeners();

  try {
    const res = await fetch(path, {
      method: options.method ?? "GET",
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new ApiError(res.status, data.error || `Request failed (${res.status})`, data.code);
    }
    return data as T;
  } finally {
    pendingRequestCount = Math.max(0, pendingRequestCount - 1);
    notifyPendingListeners();
  }
}
