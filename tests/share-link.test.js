import assert from 'node:assert/strict';
import test from 'node:test';
import { architectureToText } from '../src/canvas/architecture-file.js';
import { decodeDesign, encodeDesign } from '../src/canvas/share-link.js';
import { createArchitecture } from '../src/sim/architecture.js';

const INVALID_MESSAGE = 'This link does not contain a valid design.';

function sampleDesign() {
  return createArchitecture({
    components: [
      { id: 'client', type: 'client', latencyMs: 10, capacityRps: 5000 },
      { id: 'lb', type: 'load-balancer', latencyMs: 5, capacityRps: 4000 },
      { id: 'app-1', type: 'server', latencyMs: 20, capacityRps: 1500 },
      { id: 'app-2', type: 'server', latencyMs: 20, capacityRps: 1500 },
      { id: 'cache', type: 'cache', latencyMs: 2, capacityRps: 8000 },
      { id: 'db', type: 'database', latencyMs: 15, capacityRps: 1200 },
    ],
    connections: [
      { from: 'client', to: 'lb' },
      { from: 'lb', to: 'app-1' },
      { from: 'lb', to: 'app-2' },
      { from: 'app-1', to: 'cache' },
      { from: 'app-2', to: 'cache' },
      { from: 'app-1', to: 'db' },
      { from: 'app-2', to: 'db' },
    ],
  });
}

async function rawEncodeBase64Url(text) {
  const bytes = new TextEncoder().encode(text);
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'));
  const compressed = new Uint8Array(await new Response(stream).arrayBuffer());
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < compressed.length; i += chunkSize) {
    binary += String.fromCharCode(...compressed.subarray(i, i + chunkSize));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

test('round-trips a populated design and an empty design without mutating input', async () => {
  const design = {
    components: [
      { id: 'client', type: 'client', latencyMs: 5, capacityRps: 1000 },
      { id: 'api', type: 'server', latencyMs: 12, capacityRps: 500 },
    ],
    connections: [{ from: 'client', to: 'api' }],
  };
  const snapshot = structuredClone(design);

  const encoded = await encodeDesign(design);
  assert.match(encoded, /^[A-Za-z0-9_-]+$/);
  assert.deepEqual(design, snapshot);

  const decoded = await decodeDesign(encoded);
  assert.deepEqual(decoded, createArchitecture(design));

  const empty = { components: [], connections: [] };
  const emptyEncoded = await encodeDesign(empty);
  assert.match(emptyEncoded, /^[A-Za-z0-9_-]+$/);
  assert.deepEqual(await decodeDesign(emptyEncoded), createArchitecture(empty));
});

test('encoded text is shorter than JSON for a design with 5 or more components', async () => {
  const design = sampleDesign();
  const compactJson = JSON.stringify(JSON.parse(architectureToText(design)));
  const encoded = await encodeDesign(design);

  assert.match(encoded, /^[A-Za-z0-9_-]+$/);
  assert.ok(
    encoded.length < compactJson.length,
    `expected ${encoded.length} < ${compactJson.length}`
  );
});

test('rejects empty text, random text, truncated links, and wrong component types with cause', async () => {
  const valid = await encodeDesign(sampleDesign());
  const wrongTypeLink = await rawEncodeBase64Url(
    JSON.stringify({
      version: 1,
      components: [{ id: 'bad', type: 'spaceship', latencyMs: 1, capacityRps: 10 }],
      connections: [],
    })
  );

  for (const badInput of ['', 'not-a-valid-link!!!', valid.slice(0, -5), wrongTypeLink]) {
    await assert.rejects(
      () => decodeDesign(badInput),
      (error) => {
        assert.equal(error.message, INVALID_MESSAGE);
        assert.ok(error.cause, 'expected original error in cause');
        return true;
      }
    );
  }
});

test('refuses a compressed payload expanding past 10 MB quickly', async () => {
  const hugePayload = 'a'.repeat(11 * 1024 * 1024);
  const bomb = await rawEncodeBase64Url(hugePayload);

  const start = performance.now();
  await assert.rejects(
    () => decodeDesign(bomb),
    (error) => {
      assert.equal(error.message, INVALID_MESSAGE);
      assert.ok(error.cause);
      assert.match(String(error.cause.message), /100000/);
      return true;
    }
  );
  const elapsedMs = performance.now() - start;
  assert.ok(elapsedMs < 2000, `decompression guard took ${elapsedMs}ms`);
});
