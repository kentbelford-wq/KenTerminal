// Cached loader for every feed: TTL cache (= rate limit) and shared in-flight request.
// A failed live feed shows the last good data as STALE, or nothing. Never invented numbers.
import type { Feed } from "./types";
import { MOCK_AS_OF } from "./mock";

export interface Loaded<T> { data: T[]; missing?: string[] }

export function createFeed<T>(load: () => Promise<Loaded<T>>, mock: () => T[], { ttlMs = 3_600_000, retryMs = 60_000, isMock = () => process.env.TERMINAL_MOCK === "1", now = Date.now } = {}) {
  let cached: { until: number; feed: Feed<T> } | undefined;
  let lastGood: Feed<T> | undefined;
  let inFlight: Promise<Feed<T>> | undefined;

  async function run(): Promise<Feed<T>> {
    if (isMock()) return { data: mock(), status: "mock", asOf: MOCK_AS_OF };
    try {
      const { data, missing = [] } = await load();
      if (!data.length) throw new Error("no data");
      return (lastGood = { data, status: "live", asOf: new Date(now()).toISOString(), error: missing.length ? missing.join(", ") : undefined });
    } catch (e) {
      const error = e instanceof Error ? e.message : "fetch failed";
      console.error(`feed failed: ${error}`);
      return lastGood ? { ...lastGood, status: "stale", error } : { data: [], status: "unavailable", asOf: new Date(now()).toISOString(), error };
    }
  }

  return (): Promise<Feed<T>> => {
    if (cached && now() < cached.until) return Promise.resolve(cached.feed);
    inFlight ??= run().then((feed) => {
      cached = { until: now() + (feed.status === "live" || feed.status === "mock" ? ttlMs : retryMs), feed };
      inFlight = undefined;
      return feed;
    });
    return inFlight;
  };
}
