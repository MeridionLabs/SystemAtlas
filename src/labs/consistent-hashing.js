/**
 * Compute a deterministic 32-bit unsigned hash for a string using FNV-1a with final mixing.
 * @param {string} text
 * @returns {number}
 */
export function hashText(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  }
  hash = Math.imul(hash ^ (hash >>> 16), 2246822507);
  hash = Math.imul(hash ^ (hash >>> 13), 3266489909);
  return (hash ^ (hash >>> 16)) >>> 0;
}

function validatePointsPerServer(pointsPerServer) {
  if (!Number.isInteger(pointsPerServer) || pointsPerServer < 1) {
    throw new RangeError('pointsPerServer must be a whole number of 1 or more.');
  }
}

function comparePoints(a, b) {
  if (a.position !== b.position) {
    return a.position - b.position;
  }
  if (a.serverId < b.serverId) {
    return -1;
  }
  if (a.serverId > b.serverId) {
    return 1;
  }
  return 0;
}

function buildServerPoints(serverId, pointsPerServer) {
  const result = new Array(pointsPerServer);
  for (let i = 0; i < pointsPerServer; i += 1) {
    result[i] = {
      position: hashText(`${serverId}#${i}`),
      serverId,
    };
  }
  return result;
}

/**
 * Create a sorted consistent hashing ring from a list of unique server IDs.
 * @param {string[]} serverIds
 * @param {number} [pointsPerServer=100]
 * @returns {{ pointsPerServer: number, points: Array<{ position: number, serverId: string }> }}
 */
export function createRing(serverIds, pointsPerServer = 100) {
  validatePointsPerServer(pointsPerServer);

  const seen = new Set();
  const points = [];
  for (const serverId of serverIds) {
    if (seen.has(serverId)) {
      throw new RangeError(`Duplicate server id: ${serverId}`);
    }
    seen.add(serverId);
    points.push(...buildServerPoints(serverId, pointsPerServer));
  }

  points.sort(comparePoints);
  return { pointsPerServer, points };
}

/**
 * Return a new ring with `serverId` added. Does not mutate the input ring.
 * @param {{ pointsPerServer: number, points: Array<{ position: number, serverId: string }> }} ring
 * @param {string} serverId
 * @returns {{ pointsPerServer: number, points: Array<{ position: number, serverId: string }> }}
 */
export function addServer(ring, serverId) {
  validatePointsPerServer(ring.pointsPerServer);
  if (ring.points.some((point) => point.serverId === serverId)) {
    throw new RangeError(`Server ${serverId} is already on the ring.`);
  }

  const points = ring.points.concat(buildServerPoints(serverId, ring.pointsPerServer));
  points.sort(comparePoints);
  return { pointsPerServer: ring.pointsPerServer, points };
}

/**
 * Return a new ring with `serverId` removed. Does not mutate the input ring.
 * @param {{ pointsPerServer: number, points: Array<{ position: number, serverId: string }> }} ring
 * @param {string} serverId
 * @returns {{ pointsPerServer: number, points: Array<{ position: number, serverId: string }> }}
 */
export function removeServer(ring, serverId) {
  validatePointsPerServer(ring.pointsPerServer);
  const points = ring.points.filter((point) => point.serverId !== serverId);
  if (points.length === ring.points.length) {
    throw new RangeError(`Server ${serverId} is not on the ring.`);
  }

  return { pointsPerServer: ring.pointsPerServer, points };
}

/**
 * Find the server assigned to `key` using binary search on the sorted ring.
 * Wraps around to the first point if the key hashes past the last point.
 * Returns `null` when the ring has no servers.
 * @param {{ pointsPerServer: number, points: Array<{ position: number, serverId: string }> }} ring
 * @param {string} key
 * @returns {string | null}
 */
export function findServer(ring, key) {
  const { points } = ring;
  if (points.length === 0) {
    return null;
  }

  const target = hashText(key);
  let low = 0;
  let high = points.length;

  while (low < high) {
    const mid = (low + high) >>> 1;
    if (points[mid].position < target) {
      low = mid + 1;
    } else {
      high = mid;
    }
  }

  return points[low < points.length ? low : 0].serverId;
}
