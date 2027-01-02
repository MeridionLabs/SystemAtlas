/**
 * Create a sliding window limiter that has not seen any requests yet.
 * @param {{ limit: number, windowMs: number }} settings
 * @returns {{ limit: number, windowMs: number, allowedAtMs: number[] }}
 */
export function createSlidingWindow({ limit, windowMs }) {
  if (!Number.isInteger(limit) || limit < 1) {
    throw new RangeError('limit must be a whole number of 1 or more.');
  }
  if (!Number.isFinite(windowMs) || windowMs <= 0) {
    throw new RangeError('windowMs must be a finite number above 0.');
  }

  return { limit, windowMs, allowedAtMs: [] };
}

/**
 * Check one request. Returns a new window and does not mutate the input window.
 * @param {{ limit: number, windowMs: number, allowedAtMs: number[] }} window
 * @param {number} nowMs
 * @returns {{ allowed: boolean, window: { limit: number, windowMs: number, allowedAtMs: number[] } }}
 */
export function checkRequest(window, nowMs) {
  if (!Number.isFinite(nowMs)) {
    throw new RangeError('nowMs must be a finite number.');
  }
  if (nowMs < window.allowedAtMs.at(-1)) {
    throw new RangeError('nowMs must not be earlier than the last allowed request.');
  }

  // A request made exactly windowMs ago no longer counts.
  const allowedAtMs = window.allowedAtMs.filter((time) => nowMs - time < window.windowMs);
  const allowed = allowedAtMs.length < window.limit;
  if (allowed) {
    allowedAtMs.push(nowMs);
  }

  return { allowed, window: { ...window, allowedAtMs } };
}
