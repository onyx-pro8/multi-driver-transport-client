import type {
  AuthResponse,
  AuthTokens,
  ForgotPasswordRequest,
  LoginRequest,
  ParticipantRolesRequest,
  RegisterRequest,
  ResetPasswordRequest,
  SzpLoginResponse,
  User,
  UserRole,
} from "@/types/auth";
import { apiRequest } from "./http";
import {
  clearAuthStorage,
  getRefreshToken,
  setStoredUser,
  setTokens,
} from "./token";

export function persistAuthSession(response: AuthResponse): void {
  setTokens(response.access_token, response.refresh_token);
  setStoredUser(response.user);
}

export function login(payload: LoginRequest): Promise<AuthResponse> {
  return apiRequest<AuthResponse>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
    public: true,
  });
}

export function register(payload: RegisterRequest): Promise<AuthResponse> {
  return apiRequest<AuthResponse>("/api/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
    public: true,
  });
}

export function fetchMe(): Promise<{ user: User }> {
  return apiRequest<{ user: User }>("/api/auth/me");
}

export function forgotPassword(
  payload: ForgotPasswordRequest
): Promise<{ message: string; reset_token?: string }> {
  return apiRequest("/api/auth/forgot-password", {
    method: "POST",
    body: JSON.stringify(payload),
    public: true,
  });
}

export function resetPassword(payload: ResetPasswordRequest): Promise<{ message: string }> {
  return apiRequest("/api/auth/reset-password", {
    method: "POST",
    body: JSON.stringify(payload),
    public: true,
  });
}

export async function logout(): Promise<void> {
  const refresh = getRefreshToken();
  try {
    await apiRequest<void>("/api/auth/logout", {
      method: "POST",
      body: JSON.stringify({ refresh_token: refresh }),
      skipRefresh: true,
    });
  } catch {
    /* proceed with local cleanup even if server call fails */
  } finally {
    clearAuthStorage();
  }
}

export async function refreshTokens(): Promise<AuthTokens | null> {
  const refresh = getRefreshToken();
  if (!refresh) return null;
  try {
    const tokens = await apiRequest<AuthTokens>("/api/auth/refresh", {
      method: "POST",
      body: JSON.stringify({ refresh_token: refresh }),
      public: true,
      skipRefresh: true,
    });
    setTokens(tokens.access_token, tokens.refresh_token);
    return tokens;
  } catch {
    clearAuthStorage();
    return null;
  }
}

// ---------------------------------------------------------------------------
// Safe Zone Patrol sign-in and participant types
// ---------------------------------------------------------------------------

export function fetchSzpConfig(): Promise<{ enabled: boolean }> {
  return apiRequest<{ enabled: boolean }>("/api/auth/szp/config", {
    public: true,
    cacheOptions: { ttlMs: 60_000 },
  });
}

/** Ask the server for the Safe Zone Patrol connect URL, then go there. */
export async function startSzpLogin(redirectTo: string): Promise<void> {
  const { url } = await apiRequest<{ url: string; state: string }>("/api/auth/szp/start", {
    method: "POST",
    body: JSON.stringify({ redirect_to: redirectTo }),
    public: true,
  });
  window.location.assign(url);
}

export function completeSzpLogin(code: string, state: string): Promise<SzpLoginResponse> {
  return apiRequest<SzpLoginResponse>("/api/auth/szp/callback", {
    method: "POST",
    body: JSON.stringify({ code, state }),
    public: true,
  });
}

export function saveParticipantRoles(payload: ParticipantRolesRequest): Promise<{ user: User }> {
  return apiRequest<{ user: User }>("/api/auth/roles", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export function switchParticipantRole(role: UserRole): Promise<{ user: User }> {
  return apiRequest<{ user: User }>("/api/auth/switch-role", {
    method: "POST",
    body: JSON.stringify({ role }),
  });
}
