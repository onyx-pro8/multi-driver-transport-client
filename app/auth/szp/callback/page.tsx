"use client";

import Link from "next/link";
import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ShieldCheck, TriangleAlert } from "lucide-react";
import { BrandMark } from "@/components/brand/BrandMark";
import { useAuth } from "@/hooks/useAuth";
import { completeSzpLogin } from "@/lib/auth";

function SzpCallback() {
  const params = useSearchParams();
  const router = useRouter();
  const { adoptSession } = useAuth();
  const started = useRef(false);
  const code = params.get("code");
  const state = params.get("state");
  const denied = params.get("error");
  const missing = !denied && (!code || !state);
  const [error, setError] = useState("");

  useEffect(() => {
    // The code works once, so never send it twice (React runs effects twice in dev).
    if (started.current || denied || !code || !state) return;
    started.current = true;
    completeSzpLogin(code, state)
      .then((response) => {
        adoptSession(response);
        router.replace(response.redirect_to || "/dashboard");
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "Safe Zone Patrol sign-in failed");
      });
  }, [code, state, denied, adoptSession, router]);

  const message = denied
    ? "You cancelled the Safe Zone Patrol sign-in."
    : missing
      ? "This sign-in link is incomplete. Start again from the sign-in page."
      : error;

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-6">
      <div className="w-full max-w-sm rounded-3xl border border-border bg-card p-8 text-center shadow-card-lg">
        <div className="mx-auto mb-5 w-fit">
          <BrandMark className="h-12 w-12" />
        </div>
        {message ? (
          <>
            <TriangleAlert className="mx-auto h-8 w-8 text-danger" />
            <h1 className="mt-3 text-lg font-semibold">Sign-in did not finish</h1>
            <p className="mt-2 text-sm text-muted-foreground">{message}</p>
            <Link
              href="/login"
              className="mt-6 inline-flex h-11 items-center justify-center rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground hover:opacity-90"
            >
              Back to sign in
            </Link>
          </>
        ) : (
          <>
            <ShieldCheck className="mx-auto h-8 w-8 text-primary" />
            <h1 className="mt-3 text-lg font-semibold">Signing you in</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Confirming your Safe Zone Patrol account…
            </p>
            <div className="mx-auto mt-6 h-8 w-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
          </>
        )}
      </div>
    </div>
  );
}

export default function SzpCallbackPage() {
  return (
    <Suspense fallback={null}>
      <SzpCallback />
    </Suspense>
  );
}
