"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import {
  fetchMe,
  login as apiLogin,
  logout as apiLogout,
  persistAuthSession,
  refreshTokens,
  register as apiRegister,
  switchParticipantRole,
} from "@/lib/auth";
import { getAccessToken, getRefreshToken, getStoredUser, setStoredUser } from "@/lib/token";
import type { AuthResponse, LoginRequest, RegisterRequest, User, UserRole } from "@/types/auth";
import { invalidateCache } from "@/lib/http";

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (payload: LoginRequest) => Promise<void>;
  register: (payload: RegisterRequest) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  /** Store a session that was created elsewhere (Safe Zone Patrol sign-in). */
  adoptSession: (response: AuthResponse) => void;
  /** Replace the cached user after a profile/role change. */
  setCurrentUser: (user: User) => void;
  /** Switch the dashboard to another participant type the account holds. */
  switchRole: (role: UserRole) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * Pick a sensible landing page for each role.
 *
 * Every authenticated role lands on `/dashboard`, which renders a role-tailored
 * overview (`DashboardPage`). Sub-views inside the dashboard link out to the
 * role's most relevant feature pages.
 */
export function defaultRouteForRole(role: UserRole | undefined): string {
  if (!role) return "/dashboard";
  return "/dashboard";
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    let token = getAccessToken();
    if (!token && getRefreshToken()) {
      const renewed = await refreshTokens();
      token = renewed?.access_token ?? null;
    }
    if (!token) {
      setUser(null);
      return;
    }
    try {
      const { user: me } = await fetchMe();
      setUser(me);
      setStoredUser(me);
    } catch {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    const cached = getStoredUser<User>();
    if (cached) setUser(cached);

    refreshUser().finally(() => setIsLoading(false));
  }, [refreshUser]);

  const login = useCallback(
    async (payload: LoginRequest) => {
      const response = await apiLogin(payload);
      persistAuthSession(response);
      setUser(response.user);
      router.replace(defaultRouteForRole(response.user.role));
    },
    [router]
  );

  const register = useCallback(
    async (payload: RegisterRequest) => {
      const response = await apiRegister(payload);
      persistAuthSession(response);
      setUser(response.user);
      router.replace(defaultRouteForRole(response.user.role));
    },
    [router]
  );

  const adoptSession = useCallback((response: AuthResponse) => {
    persistAuthSession(response);
    setUser(response.user);
  }, []);

  const setCurrentUser = useCallback((next: User) => {
    setUser(next);
    setStoredUser(next);
  }, []);

  const switchRole = useCallback(
    async (role: UserRole) => {
      const { user: next } = await switchParticipantRole(role);
      invalidateCache();
      setUser(next);
      setStoredUser(next);
      router.replace(defaultRouteForRole(next.role));
    },
    [router]
  );

  const logout = useCallback(async () => {
    await apiLogout();
    setUser(null);
    router.replace("/");
  }, [router]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      isAuthenticated: !!user,
      login,
      register,
      logout,
      refreshUser,
      adoptSession,
      setCurrentUser,
      switchRole,
    }),
    [user, isLoading, login, register, logout, refreshUser, adoptSession, setCurrentUser, switchRole]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
