/**
 * Retry with exponential backoff and optional jitter.
 *
 * These functions only calculate waiting times. Nothing actually waits.
 */

function requireCount(name, value) {
  if (!Number.isInteger(value) || value < 0) {
    throw new RangeError(`${name} must be a whole number of 0 or more`);
  }
}

/**
 * Returns the waiting time before each retry. The wait starts at `baseMs`, doubles each time and
 * never goes above `maxMs`. Each wait is then multiplied by `random()`.
 *
 * @param {object} input
 * @param {number} input.retries Number of retries. Must be a whole number of 0 or more.
 * @param {number} input.baseMs First wait in milliseconds. Must be above 0.
 * @param {number} input.maxMs Longest wait in milliseconds. Must be at least `baseMs`.
 * @param {() => number} [input.random] Jitter factor. The default of 1 means no jitter.
 * @returns {number[]} One waiting time for each retry.
 * @throws {RangeError} If an input is not valid. The message names the input.
 */
export function getRetryDelays({ retries, baseMs, maxMs, random = () => 1 }) {
  requireCount('retries', retries);
  if (!Number.isFinite(baseMs) || baseMs <= 0) {
    throw new RangeError('baseMs must be a finite number above 0');
  }
  if (!Number.isFinite(maxMs) || maxMs < baseMs) {
    throw new RangeError('maxMs must be a finite number of at least baseMs');
  }

  // For very large retry numbers 2 ** index is Infinity, and Math.min then picks maxMs.
  return Array.from({ length: retries }, (_, index) => {
    return Math.min(baseMs * 2 ** index, maxMs) * random();
  });
}

/**
 * Works out what happens when the first `failures` attempts fail and the next one works.
 *
 * @param {object} input Takes the same inputs as `getRetryDelays`, plus `failures`.
 * @param {number} input.failures Number of failing attempts. Must be a whole number of 0 or more.
 * @returns {{ succeeded: boolean, attempts: number, waitedMs: number }}
 *   `attempts` includes the first request.
 * @throws {RangeError} If an input is not valid. The message names the input.
 */
export function simulateRetries({ failures, retries, baseMs, maxMs, random }) {
  requireCount('failures', failures);
  const delays = getRetryDelays({ retries, baseMs, maxMs, random });

  const retriesUsed = Math.min(failures, retries);
  const waitedMs = delays.slice(0, retriesUsed).reduce((total, delay) => total + delay, 0);

  return { succeeded: failures <= retries, attempts: retriesUsed + 1, waitedMs };
}
