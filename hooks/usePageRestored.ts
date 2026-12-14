import { useEffect, useRef } from "react";

/**
 * Runs when the browser shows this page again exactly as it was, after
 * somebody pressed Back on another site. Buttons that were busy with leaving
 * would otherwise stay busy.
 */
export function usePageRestored(run: () => void): void {
  const latest = useRef(run);
  latest.current = run;
  useEffect(() => {
    const onShow = (event: PageTransitionEvent) => {
      if (event.persisted) latest.current();
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);
}
