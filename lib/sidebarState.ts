/**
 * Whether the desktop sidebar is minimised to its icons. The choice lives in
 * localStorage and as `data-sidebar="collapsed"` on <html>, which the
 * `collapsed:` Tailwind variant reads, so the page is drawn the right width
 * from the first paint (see SIDEBAR_BOOT_SCRIPT in app/layout.tsx).
 *
 * This file has no React in it because the root layout, a server component,
 * imports the boot script from here; the hook is in hooks/useSidebarCollapsed.ts.
 */
const STORAGE_KEY = "mdtms:sidebar";

/** Restores a minimised sidebar before the page is first painted, so it does not open and shut on load. */
export const SIDEBAR_BOOT_SCRIPT = `try{if(localStorage.getItem("${STORAGE_KEY}")==="collapsed")document.documentElement.setAttribute("data-sidebar","collapsed")}catch(e){}`;

const listeners = new Set<() => void>();

export function isSidebarCollapsed(): boolean {
  return document.documentElement.getAttribute("data-sidebar") === "collapsed";
}

export function setSidebarCollapsed(collapsed: boolean): void {
  const root = document.documentElement;
  if (collapsed) root.setAttribute("data-sidebar", "collapsed");
  else root.removeAttribute("data-sidebar");
  try {
    localStorage.setItem(STORAGE_KEY, collapsed ? "collapsed" : "expanded");
  } catch {
    /* storage may be off; the choice then lasts until the page is reloaded */
  }
  listeners.forEach((listener) => listener());
  // Maps measure themselves when the window resizes; tell them once the sidebar has finished moving.
  window.setTimeout(() => window.dispatchEvent(new Event("resize")), 250);
}

export function subscribeToSidebar(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
