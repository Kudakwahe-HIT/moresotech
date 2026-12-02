"use client";

const KEY = "moresoo.discover.return";
const DESTINATIONS = ["/discover-korea#passport", "/dashboard/scholarships"] as const;
export type DiscoverDestination = (typeof DESTINATIONS)[number];

export function rememberDiscoverReturn(destination: DiscoverDestination) {
  try { sessionStorage.setItem(KEY, destination); } catch { /* Browser privacy settings may disable session storage. */ }
}

/** Only two known internal paths can override the normal role-based landing. */
export async function afterAuthDestination() {
  try {
    const destination = sessionStorage.getItem(KEY);
    if (DESTINATIONS.some((path) => path === destination)) {
      try {
        const response = await fetch("/api/discover", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "sync" }), signal: AbortSignal.timeout(15000) });
        if (!response.ok) return "/discover-korea#passport";
        const state = await response.json();
        if (!state.signedIn || !state.accountLinked) return "/discover-korea#passport";
        sessionStorage.removeItem(KEY);
        return destination!;
      } catch { return "/discover-korea#passport"; }
    }
    sessionStorage.removeItem(KEY);
  } catch { /* Keep the original auth journey if browser storage is unavailable. */ }
  return "/";
}
