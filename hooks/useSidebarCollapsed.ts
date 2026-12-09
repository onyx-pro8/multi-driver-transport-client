import { useSyncExternalStore } from "react";
import { isSidebarCollapsed, subscribeToSidebar } from "@/lib/sidebarState";

/** True while the desktop sidebar is minimised to its icons. The server render always says false. */
export function useSidebarCollapsed(): boolean {
  return useSyncExternalStore(subscribeToSidebar, isSidebarCollapsed, () => false);
}
