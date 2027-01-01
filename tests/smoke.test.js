import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const ALLOWED_STATUSES = ['coming-soon'];

test('catalog.json parses and contains valid lab entries', async () => {
  const catalogPath = resolve(process.cwd(), 'data/catalog.json');
  const raw = await readFile(catalogPath, 'utf8');
  const catalog = JSON.parse(raw);

  assert.ok(Array.isArray(catalog), 'catalog.json must export an array');
  assert.ok(catalog.length >= 1, 'catalog.json must contain at least one entry');

  for (const entry of catalog) {
    assert.equal(typeof entry.id, 'string', 'entry.id must be a string');
    assert.ok(entry.id.trim().length > 0, 'entry.id must not be empty');
    assert.equal(typeof entry.title, 'string', 'entry.title must be a string');
    assert.ok(entry.title.trim().length > 0, 'entry.title must not be empty');
    assert.equal(typeof entry.description, 'string', 'entry.description must be a string');
    assert.ok(
      entry.description.trim().length > 0,
      `entry "${entry.id}" description must not be empty`
    );
    assert.equal(typeof entry.status, 'string', `entry "${entry.id}" status must be a string`);
    assert.ok(
      ALLOWED_STATUSES.includes(entry.status),
      `entry "${entry.id}" status must be one of: ${ALLOWED_STATUSES.join(', ')}`
    );
  }
});

test('catalog.json entries have unique ids', async () => {
  const catalogPath = resolve(process.cwd(), 'data/catalog.json');
  const raw = await readFile(catalogPath, 'utf8');
  const catalog = JSON.parse(raw);

  const ids = new Set();
  for (const entry of catalog) {
    assert.ok(!ids.has(entry.id), `duplicate catalog id: "${entry.id}"`);
    ids.add(entry.id);
  }
});
