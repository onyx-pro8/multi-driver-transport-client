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

export interface ProfileChanges {
  full_name?: string;
  company_name?: string;
  phone?: string;
  address?: string;
  lat?: number | null;
  lng?: number | null;
  /** A photo address from {@link uploadAvatar}, or "" to remove the photo. */
  avatar_url?: string;
}

/** Save changes to your own profile. Email and the join date cannot be changed. */
export function updateProfile(changes: ProfileChanges): Promise<{ user: User }> {
  return apiRequest<{ user: User }>("/api/auth/me", {
    method: "PATCH",
    body: JSON.stringify(changes),
  });
}

export interface AvatarConfig {
  /** False when the server has no Cloudinary account set up. */
  enabled: boolean;
  max_bytes: number;
}

export function fetchAvatarConfig(): Promise<AvatarConfig> {
  return apiRequest<AvatarConfig>("/api/auth/avatar/config", {
    cacheOptions: { key: "avatar-config", ttlMs: 10 * 60_000 },
  });
}

interface AvatarUploadTicket {
  upload_url: string;
  /** Signed form fields to send along with the file. */
  fields: Record<string, string>;
  max_bytes: number;
}

/**
 * Upload a profile photo straight to Cloudinary on a signed ticket from the
 * API, then make it the account's photo. Returns the updated account.
 */
export async function uploadAvatar(photo: Blob): Promise<User> {
  const ticket = await apiRequest<AvatarUploadTicket>("/api/auth/me/avatar/upload", { method: "POST" });
  if (photo.size > ticket.max_bytes) {
    throw new Error(`Choose a photo under ${Math.floor(ticket.max_bytes / (1024 * 1024))} MB.`);
  }
  const form = new FormData();
  for (const [key, value] of Object.entries(ticket.fields)) form.append(key, value);
  form.append("file", photo);

  let res: Response;
  try {
    res = await fetch(ticket.upload_url, { method: "POST", body: form });
  } catch {
    throw new Error("Could not reach the photo service. Check your connection and try again.");
  }
  const body = (await res.json().catch(() => null)) as { secure_url?: string; error?: { message?: string } } | null;
  if (!res.ok || !body?.secure_url) {
    throw new Error(
      body?.error?.message ? `The photo was not accepted: ${body.error.message}` : "The photo could not be uploaded. Try again."
    );
  }
  const { user } = await updateProfile({ avatar_url: body.secure_url });
  return user;
}
