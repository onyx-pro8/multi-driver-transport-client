import type { Config } from "tailwindcss";
import plugin from "tailwindcss/plugin";

/** A theme colour from a CSS variable that still works with opacity modifiers such as bg-primary/10. */
const themeColor = (name: string) => `color-mix(in srgb, var(${name}) calc(<alpha-value> * 100%), transparent)`;

const config: Config = {
  darkMode: "class",
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: themeColor("--background"),
        foreground: themeColor("--foreground"),
        card: themeColor("--card"),
        "card-foreground": themeColor("--card-foreground"),
        border: themeColor("--border"),
        muted: themeColor("--muted"),
        "muted-foreground": themeColor("--muted-foreground"),
        primary: themeColor("--primary"),
        "primary-foreground": themeColor("--primary-foreground"),
        accent: themeColor("--accent"),
        success: themeColor("--success"),
        danger: themeColor("--danger"),
        warning: themeColor("--warning"),
        info: themeColor("--info"),
        ring: themeColor("--ring"),
        brand: {
          DEFAULT: "#238636",
          50: "#f1f8f0",
          100: "#e9f4e7",
          200: "#cde8c9",
          300: "#a5d59f",
          400: "#6cc76f",
          500: "#2ea043",
          600: "#238636",
          700: "#1c6c2c",
          800: "#175524",
          900: "#12431d",
        },
        charcoal: {
          DEFAULT: "#171a17",
          800: "#22261f",
          900: "#0d100d",
        },
        leaf: "#e9f4e7",
        sidebar: themeColor("--sidebar"),
        "sidebar-foreground": themeColor("--sidebar-foreground"),
        "sidebar-strong": themeColor("--sidebar-strong"),
        "sidebar-muted": themeColor("--sidebar-muted"),
        "sidebar-hover": themeColor("--sidebar-hover"),
        "sidebar-chip": themeColor("--sidebar-chip"),
        "sidebar-border": themeColor("--sidebar-border"),
        "sidebar-active": themeColor("--sidebar-active"),
      },
      boxShadow: {
        card: "0 1px 2px 0 rgb(23 26 23 / 0.04), 0 1px 3px 0 rgb(23 26 23 / 0.06)",
        "card-lg": "0 10px 30px -12px rgb(23 26 23 / 0.18), 0 2px 6px -2px rgb(23 26 23 / 0.08)",
        float: "0 18px 40px -18px rgb(23 26 23 / 0.35)",
      },
      opacity: {
        4: "0.04",
        8: "0.08",
        12: "0.12",
        35: "0.35",
        55: "0.55",
        65: "0.65",
        85: "0.85",
      },
      borderRadius: {
        xl: "0.75rem",
        "2xl": "1rem",
        "3xl": "1.5rem",
      },
    },
  },
  plugins: [
    // `collapsed:` styles the minimised sidebar. lib/sidebarState.ts sets the attribute on
    // <html>, and app/layout.tsx restores it before the first paint.
    plugin(({ addVariant }) => addVariant("collapsed", 'html[data-sidebar="collapsed"] &')),
  ],
};
export default config;
