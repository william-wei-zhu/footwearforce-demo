// Pure helpers for protecting the assistant endpoint. Kept free of framework imports so they can be
// tested with `node --test`.

/**
 * The client IP to key rate limits on. Uses the header the platform sets and the client cannot
 * forge. The leftmost X-Forwarded-For entry is attacker-controlled, so only the last hop is used
 * as a fallback.
 */
export function trustedClientIp(headers: { get(name: string): string | null }): string {
  const real = headers.get("x-real-ip") ?? headers.get("x-vercel-forwarded-for");
  if (real && real.trim()) return real.split(",")[0].trim();
  const xff = headers.get("x-forwarded-for");
  if (xff) {
    const hops = xff.split(",").map((h) => h.trim()).filter(Boolean);
    if (hops.length) return hops[hops.length - 1];
  }
  return "unknown";
}

export type Limiter = {
  /** Returns true when the call is allowed, and counts it. */
  take(key: string, now: number): boolean;
};

/** Allows `max` calls per `windowMs` for each key. In memory, so it resets when the server restarts. */
export function createLimiter(max: number, windowMs: number): Limiter {
  const hits = new Map<string, number[]>();
  return {
    take(key, now) {
      const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
      if (recent.length >= max) {
        hits.set(key, recent);
        return false;
      }
      recent.push(now);
      hits.set(key, recent);
      if (hits.size > 5000) {
        for (const [k, v] of hits) if (v.every((t) => now - t >= windowMs)) hits.delete(k);
      }
      return true;
    },
  };
}

export type DailyBudget = {
  /** Returns true when today's budget still has room, and spends one unit. */
  spend(now: number): boolean;
};

/** A cap on total calls per UTC day, across all visitors. */
export function createDailyBudget(maxPerDay: number): DailyBudget {
  let day = "";
  let used = 0;
  return {
    spend(now) {
      const today = new Date(now).toISOString().slice(0, 10);
      if (today !== day) {
        day = today;
        used = 0;
      }
      if (used >= maxPerDay) return false;
      used += 1;
      return true;
    },
  };
}

/** Trims a chat message and rejects only what is clearly unusable. */
export function cleanMessage(input: unknown, maxLength = 600): string | null {
  if (typeof input !== "string") return null;
  const text = input.replace(/\s+/g, " ").trim();
  if (!text || text.length > maxLength) return null;
  return text;
}
