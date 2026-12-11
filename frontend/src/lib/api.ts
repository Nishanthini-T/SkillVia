const defaultApiUrl = import.meta.env.DEV
  ? "http://127.0.0.1:8080/api"
  : "http://localhost:8080/api";
export const API_BASE_URL = (import.meta.env["VITE_API_URL"] || defaultApiUrl).replace(/\/+$/, "");

const TOKEN_STORAGE_KEY = "skillvia-access-token";
export const AUTH_UNAUTHORIZED_EVENT = "skillvia:unauthorized";

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export function getAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function storeAccessToken(token: string) {
  if (typeof window === "undefined") throw new Error("Sign in is only available in a browser.");
  try {
    window.sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
  } catch {
    throw new Error(
      "Your browser could not store the sign-in token. Check its storage settings and try again.",
    );
  }
}

export function clearAccessToken() {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // Storage may be disabled; the in-memory application state is still cleared by AuthProvider.
  }
}

export type ApiRequestOptions = RequestInit & {
  authenticated?: boolean;
  notifyUnauthorized?: boolean;
};

export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const {
    authenticated = true,
    notifyUnauthorized = true,
    headers: requestHeaders,
    ...requestOptions
  } = options;
  const headers = new Headers(requestHeaders);
  if (
    requestOptions.body != null &&
    !(typeof FormData !== "undefined" && requestOptions.body instanceof FormData) &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json");
  }
  if (authenticated) {
    const token = getAccessToken();
    if (token) headers.set("Authorization", `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`, {
      ...requestOptions,
      headers,
    });
  } catch (error) {
    if (requestOptions.signal?.aborted) throw error;
    const message = import.meta.env.DEV
      ? `Could not reach the SkillVia API at ${API_BASE_URL}. Run Start-Dev.ps1 and check its backend and CORS checks.`
      : "Could not connect to the SkillVia server. Try again in a moment.";
    throw new ApiError(0, message);
  }

  const rawBody = await response.text();
  let payload: unknown = rawBody;
  if (rawBody) {
    try {
      payload = JSON.parse(rawBody) as unknown;
    } catch {
      // Some existing endpoints return text/plain strings.
    }
  }

  if (!response.ok) {
    const message =
      typeof payload === "object" &&
      payload !== null &&
      "message" in payload &&
      typeof payload.message === "string"
        ? payload.message
        : typeof payload === "string" && payload
          ? payload.replace(/^"|"$/g, "")
          : `Request failed (${response.status}). Please try again.`;

    if (response.status === 401 && getAccessToken() && notifyUnauthorized) {
      clearAccessToken();
      if (typeof window !== "undefined") window.dispatchEvent(new Event(AUTH_UNAUTHORIZED_EVENT));
    }
    throw new ApiError(response.status, message);
  }

  if (response.status === 204 || !rawBody) return undefined as T;
  return payload as T;
}
