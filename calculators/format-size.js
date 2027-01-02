/**
 * Format a storage size in gigabytes using readable decimal units
 * @param {number} gigabytes - storage size in decimal gigabytes
 * @returns {string} Formatted size and unit
 * @throws {RangeError} if the input is not a finite, non-negative number
 */

export function formatSize(gigabytes) {
  if (typeof gigabytes !== 'number' || !Number.isFinite(gigabytes) || gigabytes < 0) {
    throw new RangeError('gigabytes must be a finite non-negative number');
  }

  if (gigabytes === 0) {
    return '0 GB';
  }

  const units = [
    { name: 'KB', divisor: 0.000001 },
    { name: 'MB', divisor: 0.001 },
    { name: 'GB', divisor: 1 },
    { name: 'TB', divisor: 1000 },
    { name: 'PB', divisor: 1000000 },
  ];

  let unitIndex = 0;
  while (unitIndex < units.length - 1 && gigabytes >= units[unitIndex + 1].divisor) {
    unitIndex++;
  }

  let value = gigabytes / units[unitIndex].divisor;
  value = Number(value.toFixed(2));

  // this part is for the promotion, if the value reaches 1000
  if (value >= 1000 && unitIndex < units.length - 1) {
    unitIndex++;
    value = Number((gigabytes / units[unitIndex].divisor).toFixed(2));
  }

  return `${value} ${units[unitIndex].name}`;
}
