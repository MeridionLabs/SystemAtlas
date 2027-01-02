import { simulateFailure } from './simulate-failure.js';

/**
 * Find single points of failure among components reachable from healthy clients.
 * Uses simulateFailure without mutating the input architecture and preserves
 * the order of architecture.components.
 */
export function findSinglePointsOfFailure(architecture) {
  const baseline = simulateFailure(architecture, []);
  const workingSet = new Set(baseline.working);

  if (workingSet.size === 0) {
    return [];
  }

  const workingCountByType = new Map();
  for (const { id, type } of architecture.components) {
    if (workingSet.has(id)) {
      workingCountByType.set(type, (workingCountByType.get(type) ?? 0) + 1);
    }
  }

  const results = [];
  for (const { id, type } of architecture.components) {
    if (!workingSet.has(id) || type === 'client') {
      continue;
    }

    const afterFailure = simulateFailure(architecture, [id]);
    const cutOff = afterFailure.unreachable.filter((componentId) => workingSet.has(componentId));
    const onlyOfType = type !== 'cache' && workingCountByType.get(type) === 1;

    if (cutOff.length > 0 || onlyOfType) {
      results.push({ id, cutOff, onlyOfType });
    }
  }

  return results;
}
