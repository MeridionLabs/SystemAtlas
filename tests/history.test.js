import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_UNDO_STEPS, createHistory, saveChange, undo, redo } from '../src/canvas/history.js';

test('example from the issue returns exactly those values', () => {
  let history = createHistory('A');
  assert.deepEqual(history, { past: [], present: 'A', future: [] });

  history = saveChange(history, 'B');
  history = saveChange(history, 'C');
  assert.deepEqual(history, { past: ['A', 'B'], present: 'C', future: [] });

  history = undo(history);
  assert.deepEqual(history, { past: ['A'], present: 'B', future: ['C'] });

  history = saveChange(history, 'D');
  assert.deepEqual(history, { past: ['A', 'B'], present: 'D', future: [] });
});

test('undo followed by redo returns to the same version', () => {
  let history = createHistory('A');
  history = saveChange(history, 'B');
  history = saveChange(history, 'C');

  const undone = undo(history);
  assert.deepEqual(redo(undone), history);
});

test('redo steps forward through every undone version in order', () => {
  let history = createHistory('A');
  history = saveChange(history, 'B');
  history = saveChange(history, 'C');

  history = undo(undo(history));
  assert.deepEqual(history, { past: [], present: 'A', future: ['B', 'C'] });

  history = redo(history);
  assert.deepEqual(history, { past: ['A'], present: 'B', future: ['C'] });

  history = redo(history);
  assert.deepEqual(history, { past: ['A', 'B'], present: 'C', future: [] });
});

test('a new change after undo clears future', () => {
  let history = createHistory('A');
  history = saveChange(history, 'B');
  history = undo(history);
  assert.deepEqual(history.future, ['B']);

  history = saveChange(history, 'X');
  assert.deepEqual(history, { past: ['A'], present: 'X', future: [] });
});

test('after 60 changes, past keeps the newest 50 items', () => {
  let history = createHistory(0);
  for (let version = 1; version <= 60; version += 1) {
    history = saveChange(history, version);
  }

  assert.equal(MAX_UNDO_STEPS, 50);
  assert.equal(history.past.length, 50);
  assert.equal(history.present, 60);
  assert.equal(history.past[0], 10);
  assert.equal(history.past[49], 59);
});

test('undo with nothing to undo returns the same history object', () => {
  const history = createHistory('A');
  assert.equal(undo(history), history);
});

test('redo with nothing to redo returns the same history object', () => {
  const history = saveChange(createHistory('A'), 'B');
  assert.equal(redo(history), history);
});

test('the history passed in is not changed', () => {
  const history = { past: ['A'], present: 'B', future: ['C'] };
  const snapshot = { past: ['A'], present: 'B', future: ['C'] };

  saveChange(history, 'D');
  undo(history);
  redo(history);

  assert.deepEqual(history, snapshot);
});
