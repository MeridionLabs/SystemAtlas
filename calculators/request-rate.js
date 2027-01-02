const SECONDS_PER_DAY = 86400;

/**
 * Validate that a named input is a finite number meeting the minimum bound.
 * @param {string} name - Parameter name to include in error messages.
 * @param {number} value - Value to validate.
 * @param {number} min - Minimum allowed value (inclusive).
 */
function assertMinFiniteNumber(name, value, min) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new RangeError(`${name} must be a finite number.`);
  }
  if (value < min) {
    throw new RangeError(`${name} must be at least ${min}.`);
  }
}

/**
 * Calculate average and peak requests per second from daily usage metrics.
 * @param {object} input - Request rate inputs.
 * @param {number} input.dailyActiveUsers - Number of daily active users (0 or greater).
 * @param {number} input.requestsPerUserPerDay - Average requests per user per day (0 or greater).
 * @param {number} [input.peakMultiplier=2] - Peak-to-average traffic multiplier (1 or greater).
 * @returns {{ averageRps: number, peakRps: number }} Average and peak requests per second.
 */
export function calculateRequestRate(input) {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    throw new RangeError('Input must be an object with request rate parameters.');
  }

  const { dailyActiveUsers, requestsPerUserPerDay, peakMultiplier = 2 } = input;

  assertMinFiniteNumber('dailyActiveUsers', dailyActiveUsers, 0);
  assertMinFiniteNumber('requestsPerUserPerDay', requestsPerUserPerDay, 0);
  assertMinFiniteNumber('peakMultiplier', peakMultiplier, 1);

  const averageRps = (dailyActiveUsers * requestsPerUserPerDay) / SECONDS_PER_DAY;
  const peakRps = averageRps * peakMultiplier;

  return { averageRps, peakRps };
}
