import { PHASE_PRODUCTION_BUILD } from "next/constants.js";

/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    // Serve modern formats so large PNGs don't ship to every visitor as-is.
    formats: ["image/avif", "image/webp"],
  },
};

export default function config(phase) {
  // The backend address changes with every deployment, so the code has no default
  // (lib/http.ts). Stop a build that has none at once, with one clear message,
  // instead of failing on every page.
  if (phase === PHASE_PRODUCTION_BUILD && !(process.env.NEXT_PUBLIC_API_URL ?? "").trim()) {
    throw new Error(
      "NEXT_PUBLIC_API_URL is not set. Set it to the backend address: on Vercel in Project " +
        "Settings > Environment Variables, then redeploy; on your computer in .env.local " +
        "(copy .env.local.example)."
    );
  }
  return nextConfig;
}
