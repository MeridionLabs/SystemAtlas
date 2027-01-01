/**
 * Estimate bandwidth in Mbps from requests per second and sizes in KB.
 * @param {Object} inputs - Request rate, request size and response size.
 * @returns {{incomingMbps: number, outgoingMbps: number}} Bandwidth in Mbps.
 */
export function calculateBandwidth(inputs = {}) {
  const { requestsPerSecond, requestSizeKB, responseSizeKB } = inputs ?? {};

  for (const [name, value] of Object.entries({
    requestsPerSecond,
    requestSizeKB,
    responseSizeKB,
  })) {
    if (!Number.isFinite(value) || value < 0) {
      throw new RangeError(`${name} must be a finite non-negative number`);
    }
  }

  return {
    incomingMbps: (requestsPerSecond * requestSizeKB * 8) / 1000,
    outgoingMbps: (requestsPerSecond * responseSizeKB * 8) / 1000,
  };
}
