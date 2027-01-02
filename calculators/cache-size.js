/**
 * Estimate cache capacity for frequently accessed data.
 * @param {Object} inputs - Unique items per day, item size in KB,
 * and percentage of hot data (defaults to 20).
 * @returns {{hotItems: number, cacheSizeGB: number}}
 * Estimated hot items and cache capacity in decimal GB.
 */
export function calculateCacheSize(inputs = {}) {
  const { uniqueItemsPerDay, itemSizeKB, hotDataPercent = 20 } = inputs ?? {};

  for (const [name, value] of Object.entries({
    uniqueItemsPerDay,
    itemSizeKB,
  })) {
    if (!Number.isFinite(value) || value < 0) {
      throw new RangeError(`${name} must be a finite non-negative number`);
    }
  }

  if (!Number.isFinite(hotDataPercent) || hotDataPercent < 0 || hotDataPercent > 100) {
    throw new RangeError('hotDataPercent must be a finite number between 0 and 100');
  }

  const hotItems = (uniqueItemsPerDay * hotDataPercent) / 100;

  return {
    hotItems,
    cacheSizeGB: (hotItems * itemSizeKB) / 1000000,
  };
}
