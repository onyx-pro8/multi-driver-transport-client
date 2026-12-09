/**
 * Participant roles. Internal names are kept; screens show the Draft names:
 * driver = Driver, sender = Seller, receiver = Buyer, pitstop = Pit-Stop Storage Provider.
 */
export type UserRole = "admin" | "driver" | "sender" | "receiver" | "pitstop";

export type ParticipantRole = Exclude<UserRole, "admin">;

export interface User {
  id: number;
  full_name: string;
  company_name: string;
  email: string;
  role: UserRole;
  phone: string;
  address: string;
  lat: number | null;
  lng: number | null;
  /** Profile photo address, "" when there is none. */
  avatar_url: string;
  trustworthiness: number;
  is_active: boolean;
  /** Every participant type this account holds; `role` is the one in use. */
  roles: UserRole[];
  /** Signs in with Safe Zone Patrol. */
  szp_linked: boolean;
  /** False until a new Safe Zone Patrol account picks its participant types. */
  roles_chosen: boolean;
  created_at: string;
  updated_at: string;
}

export interface AuthTokens {
  access_token: string;
  refresh_token: string;
  token_type: "Bearer";
  expires_in: number;
}

export interface AuthResponse extends AuthTokens {
  user: User;
}

export interface SzpLoginResponse extends AuthResponse {
  /** Where to go next: the page the user started from, or /welcome to pick roles. */
  redirect_to: string;
}

export interface ParticipantRolesRequest {
  roles: ParticipantRole[];
  active_role?: ParticipantRole;
  company_name?: string;
  phone?: string;
  address?: string;
  lat?: number | null;
  lng?: number | null;
}

export interface LoginRequest {
  email: string;
  password: string;
  remember_me?: boolean;
}

export interface RegisterRequest {
  full_name: string;
  role: ParticipantRole;
  company_name?: string;
  phone: string;
  address?: string;
  lat?: number | null;
  lng?: number | null;
  email: string;
  password: string;
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface ResetPasswordRequest {
  token: string;
  password: string;
}
