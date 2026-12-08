"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { fetchSzpConfig, startSzpLogin } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function LoginForm() {
  const searchParams = useSearchParams();
  const resetSuccess = searchParams.get("reset") === "success";
  const szpError = searchParams.get("szp_error");
  const redirectTo = searchParams.get("redirect") || "/dashboard";
  const { login } = useAuth();
  const [szpEnabled, setSzpEnabled] = useState(false);
  const [szpLoading, setSzpLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    fetchSzpConfig()
      .then((config) => {
        if (active) setSzpEnabled(Boolean(config.enabled));
      })
      .catch(() => {
        if (active) setSzpEnabled(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSzp() {
    setError("");
    setSzpLoading(true);
    try {
      await startSzpLogin(redirectTo);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reach Safe Zone Patrol");
      setSzpLoading(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login({ email, password, remember_me: rememberMe });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 animate-fade-in">
      {resetSuccess && (
        <div className="rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800 dark:border-green-900 dark:bg-green-950/30 dark:text-green-200">
          Password updated. You can sign in now.
        </div>
      )}
      {szpError && !error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/30 dark:text-red-200">
          {szpError}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/30 dark:text-red-200">
          {error}
        </div>
      )}

      {szpEnabled && (
        <>
          <Button
            type="button"
            size="lg"
            className="w-full gap-2"
            onClick={handleSzp}
            disabled={szpLoading}
          >
            <ShieldCheck className="h-4 w-4" />
            {szpLoading ? "Opening Safe Zone Patrol…" : "Continue with Safe Zone Patrol"}
          </Button>
          <p className="text-center text-xs text-muted-foreground">
            Drivers, Sellers, Buyers and Pit-Stop Providers sign in with their Safe Zone Patrol account.
          </p>
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            or use email
            <span className="h-px flex-1 bg-border" />
          </div>
        </>
      )}

      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          placeholder="you@company.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          type="password"
          autoComplete="current-password"
          placeholder="••••••••"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
      </div>

      <div className="flex items-center justify-between">
        <label className="flex items-center gap-2 cursor-pointer">
          <Checkbox checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} />
          <span className="text-sm text-foreground">Remember me</span>
        </label>
        <Link href="/forgot-password" className="text-sm text-primary hover:underline">
          Forgot password?
        </Link>
      </div>

      <Button
        type="submit"
        className="w-full"
        size="lg"
        variant={szpEnabled ? "outline" : "primary"}
        disabled={loading}
      >
        {loading ? "Signing in…" : "Sign in"}
      </Button>

      <p className="text-center text-sm text-muted-foreground">
        Don&apos;t have an account?{" "}
        <Link href="/register" className="text-primary font-medium hover:underline">
          Create account
        </Link>
      </p>
    </form>
  );
}
