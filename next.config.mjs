import { PHASE_PRODUCTION_BUILD } from "next/constants.js";

/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    // Serve modern formats so large PNGs don't ship to every visitor as-is.
    formats: ["image/avif", "image/webp"],
  },
};

/** Says where to set the backend address and, on Vercel, what this build can see (names only, never values). */
function missingApiUrlMessage() {
  const env = process.env;
  const lines = [
    "NEXT_PUBLIC_API_URL is not set. Set it to the backend address: on Vercel in Project " +
      "Settings > Environment Variables, then redeploy; on your computer in .env.local " +
      "(copy .env.local.example).",
  ];
  if (env.VERCEL) {
    const state =
      "NEXT_PUBLIC_API_URL" in env
        ? "present but its value is blank: enter the backend address as its value"
        : "absent: add it to this project and tick this environment";
    lines.push(
      `This Vercel build: project ${env.VERCEL_PROJECT_PRODUCTION_URL || "(unknown)"}, ` +
        `environment ${env.VERCEL_TARGET_ENV || env.VERCEL_ENV || "(unknown)"}, ` +
        `branch ${env.VERCEL_GIT_COMMIT_REF || "(unknown)"}. The variable is ${state}.`
    );
    const similar = Object.keys(env)
      .filter((k) => /NEXT_PUBLIC|API_?URL/i.test(k))
      .map((k) => JSON.stringify(k))
      .sort();
    lines.push(`Similar variable names this build sees: ${similar.join(", ") || "none"}.`);
  }
  return lines.join("\n");
}

export default function config(phase) {
  // The backend address changes with every deployment, so the code has no default
  // (lib/http.ts). Stop a build that has none at once, with one clear message,
  // instead of failing on every page.
  if (phase === PHASE_PRODUCTION_BUILD && !(process.env.NEXT_PUBLIC_API_URL ?? "").trim()) {
    throw new Error(missingApiUrlMessage());
  }
  return nextConfig;
}
