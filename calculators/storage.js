/**
 * Estimate daily storage for one copy and total storage including replication.
 * @param {Object} inputs - Items per day, item size in KB, retention in days,
 * and total number of copies (defaults to 1).
 * @returns {{dailyGB: number, totalGB: number}} Storage in decimal GB.
 */
export function calculateStorage(inputs = {}) {
  const { itemsPerDay, itemSizeKB, retentionDays, replicationFactor = 1 } = inputs ?? {};

  for (const [name, value] of Object.entries({
    itemsPerDay,
    itemSizeKB,
    retentionDays,
  })) {
    if (!Number.isFinite(value) || value < 0) {
      throw new RangeError(`${name} must be a finite non-negative number`);
    }
  }

  if (!Number.isInteger(replicationFactor) || replicationFactor < 1) {
    throw new RangeError('replicationFactor must be a positive integer');
  }

  const dailyGB = (itemsPerDay * itemSizeKB) / 1000000;

  return {
    dailyGB,
    totalGB: dailyGB * retentionDays * replicationFactor,
  };
}
