import "server-only";

/**
 * Small in-memory attempt limiter (per server process). Enough to slow password guessing on a single
 * server; a shared store is needed if the app ever runs on several servers at once.
 */
const buckets = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  if (buckets.size > 5000) for (const [k, bucket] of buckets) if (bucket.resetAt <= now) buckets.delete(k);
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSeconds: 0 };
  }
  bucket.count++;
  return { allowed: bucket.count <= limit, retryAfterSeconds: Math.ceil((bucket.resetAt - now) / 1000) };
}
export const clearRateLimit = (key: string) => { buckets.delete(key); };
