export const MAX_UNDO_STEPS = 50;

/**
 * Create a history holding the given present version.
 * @template T
 * @param {T} present
 * @returns {{past: T[], present: T, future: T[]}}
 */
export function createHistory(present) {
  return { past: [], present, future: [] };
}

/**
 * Save a new version: present moves to past, future is cleared.
 * @template T
 * @param {{past: T[], present: T, future: T[]}} history
 * @param {T} next
 * @returns {{past: T[], present: T, future: T[]}}
 */
export function saveChange(history, next) {
  const past = [...history.past, history.present].slice(-MAX_UNDO_STEPS);
  return { past, present: next, future: [] };
}

/**
 * Step back one version, or return the same history if there is none.
 * @template T
 * @param {{past: T[], present: T, future: T[]}} history
 * @returns {{past: T[], present: T, future: T[]}}
 */
export function undo(history) {
  if (history.past.length === 0) {
    return history;
  }
  return {
    past: history.past.slice(0, -1),
    present: history.past[history.past.length - 1],
    future: [history.present, ...history.future],
  };
}

/**
 * Step forward one version, or return the same history if there is none.
 * @template T
 * @param {{past: T[], present: T, future: T[]}} history
 * @returns {{past: T[], present: T, future: T[]}}
 */
export function redo(history) {
  if (history.future.length === 0) {
    return history;
  }
  const past = [...history.past, history.present].slice(-MAX_UNDO_STEPS);
  return {
    past,
    present: history.future[0],
    future: history.future.slice(1),
  };
}
