/**
 * Validate that a value is a finite percentage between 0 and 100 inclusive.
 * @param {number} value - Percentage value to validate.
 */
function assertValidPercentage(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new RangeError('Availability percentage must be a finite number.');
  }
  if (value < 0 || value > 100) {
    throw new RangeError('Availability percentage must be between 0 and 100.');
  }
}

/**
 * Calculate expected downtime durations from an availability percentage.
 * @param {number} availabilityPercent - Service availability percentage (0 to 100).
 * @returns {{ minutesPerDay: number, minutesPerMonth: number, hoursPerYear: number }}
 * Downtime in minutes per day, minutes per 30-day month, and hours per 365-day year.
 */
export function calculateDowntime(availabilityPercent) {
  assertValidPercentage(availabilityPercent);

  const downtime = (100 - availabilityPercent) / 100;

  return {
    minutesPerDay: downtime * 1440,
    minutesPerMonth: downtime * 30 * 1440,
    hoursPerYear: downtime * 365 * 24,
  };
}

/**
 * Calculate combined availability for services operating in series.
 * @param {number[]} availabilityPercents - Non-empty array of service availability percentages.
 * @returns {number} Combined availability percentage.
 */
export function calculateCombinedAvailability(availabilityPercents) {
  if (!Array.isArray(availabilityPercents) || availabilityPercents.length === 0) {
    throw new RangeError('Availability percentages must be a non-empty array.');
  }

  let combined = 1;
  for (const percent of availabilityPercents) {
    assertValidPercentage(percent);
    combined *= percent / 100;
  }

  return combined * 100;
}
