function requireFinite(name, value) {
  if (!Number.isFinite(value)) {
    throw new RangeError(`${name} must be a finite number.`);
  }
}

/**
 * Create a full token bucket.
 * @param {{ capacity: number, refillPerSecond: number }} settings
 * @param {number} [nowMs=0]
 * @returns {{ capacity: number, refillPerSecond: number, tokens: number, updatedAtMs: number }}
 */
export function createTokenBucket({ capacity, refillPerSecond }, nowMs = 0) {
  if (!Number.isInteger(capacity) || capacity < 1) {
    throw new RangeError('capacity must be a whole number of 1 or more.');
  }
  if (!Number.isFinite(refillPerSecond) || refillPerSecond <= 0) {
    throw new RangeError('refillPerSecond must be a finite number above 0.');
  }
  requireFinite('nowMs', nowMs);

  return { capacity, refillPerSecond, tokens: capacity, updatedAtMs: nowMs };
}

/**
 * Try to take 1 token. Does not mutate the input bucket.
 * @param {{ capacity: number, refillPerSecond: number, tokens: number, updatedAtMs: number }} bucket
 * @param {number} nowMs
 * @returns {{ allowed: boolean, bucket: { capacity: number, refillPerSecond: number, tokens: number, updatedAtMs: number } }}
 */
export function takeToken(bucket, nowMs) {
  requireFinite('nowMs', nowMs);
  if (nowMs < bucket.updatedAtMs) {
    throw new RangeError('nowMs must not be earlier than updatedAtMs.');
  }

  const refill = ((nowMs - bucket.updatedAtMs) * bucket.refillPerSecond) / 1000;
  const tokens = Math.min(bucket.capacity, bucket.tokens + refill);

  // Saving a partial refill here would add up rounding errors, so keep the old bucket.
  if (tokens < 1) {
    return { allowed: false, bucket };
  }

  return { allowed: true, bucket: { ...bucket, tokens: tokens - 1, updatedAtMs: nowMs } };
}
