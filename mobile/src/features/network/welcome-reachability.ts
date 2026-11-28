/**
 * When to check the connection and what a check means. Pure; the probe that
 * acts on it is welcome-reachability-probe.ts.
 *
 * iOS and Android give React Query no network events (expo-network isn't
 * installed, see use-online.ts), so the app finds out by trying: a tiny
 * request to the phone platform's own connectivity-check address, the one the
 * OS itself uses to detect captive portals. Any HTTP answer means online; a
 * network error or timeout means not.
 */

/** A check that takes longer than this counts as failed. */
export const PROBE_TIMEOUT_MS = 6000;
/** While online: how often to look again. */
export const ONLINE_CHECK_MS = 30_000;
/** After a failed check: first retry; it doubles up to MAX_RETRY_MS ("We'll keep trying"). */
export const FIRST_RETRY_MS = 3000;
export const MAX_RETRY_MS = 30_000;
/** One failed check can be a slow network; this many in a row mean offline. */
export const FAILURES_TO_GO_OFFLINE = 2;

/**
 * The OS vendors' own connectivity checks, so the app contacts nobody the phone
 * doesn't already contact. Web has none: the browser's online/offline events
 * already drive React Query there.
 */
const PROBE_URLS: Partial<Record<string, string>> = {
  ios: 'https://captive.apple.com/hotspot-detect.html',
  android: 'https://connectivitycheck.gstatic.com/generate_204',
};

export function probeUrlFor(os: string): string | undefined {
  return PROBE_URLS[os];
}

export type Reachability = {
  online: boolean;
  /** Failed checks in a row. */
  failures: number;
};

/** The state after one check. Online again after one success; offline after FAILURES_TO_GO_OFFLINE failures. */
export function afterCheck(state: Reachability, reached: boolean): Reachability {
  if (reached) return { online: true, failures: 0 };
  const failures = state.failures + 1;
  return { online: state.online && failures < FAILURES_TO_GO_OFFLINE, failures };
}

/** How long to wait before the next check. */
export function nextCheckDelay(state: Reachability): number {
  if (state.online && state.failures === 0) return ONLINE_CHECK_MS;
  const retries = Math.max(1, state.failures);
  return Math.min(FIRST_RETRY_MS * 2 ** (retries - 1), MAX_RETRY_MS);
}
