import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FILE_VERSION,
  architectureToText,
  textToArchitecture,
} from '../src/canvas/architecture-file.js';

const architecture = {
  components: [
    { id: 'client', type: 'client', latencyMs: 0, capacityRps: 10000 },
    { id: 'app-1', type: 'server', latencyMs: 20, capacityRps: 500 },
  ],
  connections: [{ from: 'client', to: 'app-1' }],
};

test('round-trips an architecture through indented version-1 JSON', () => {
  const text = architectureToText(architecture);

  assert.equal(FILE_VERSION, 1);
  assert.equal(text, JSON.stringify({ version: 1, ...architecture }, null, 2));
  assert.deepEqual(textToArchitecture(text), architecture);
});

test('round-trips an empty canvas', () => {
  const empty = { components: [], connections: [] };
  assert.deepEqual(textToArchitecture(architectureToText(empty)), empty);
});

test('rejects malformed JSON with the file error', () => {
  assert.throws(() => textToArchitecture('{'), { message: 'This file is not valid JSON.' });
});

test('rejects null, missing versions, and unsupported versions', () => {
  for (const text of ['null', '{}', '{"version":"1"}', '{"version":2}']) {
    assert.throws(() => textToArchitecture(text), {
      message: 'This file version is not supported.',
    });
  }
});

test('requires both components and connections to be arrays', () => {
  for (const text of [
    '{"version":1,"connections":[]}',
    '{"version":1,"components":[],"connections":{}}',
  ]) {
    assert.throws(() => textToArchitecture(text), {
      message: 'This file must contain components and connections.',
    });
  }
});

test('reports the 1-based index of a component with an invalid field', () => {
  const [client, app] = architecture.components;
  const invalidComponents = [
    null,
    { ...app, id: '' },
    { ...app, type: ' ' },
    { ...app, latencyMs: '20' },
    { ...app, capacityRps: undefined },
  ];

  for (const invalid of invalidComponents) {
    const text = JSON.stringify({
      version: 1,
      components: [client, invalid],
      connections: [],
    });
    assert.throws(() => textToArchitecture(text), {
      message: 'Component 2 is missing a field or has a wrong value.',
    });
  }
});

test('rejects numbers outside the finite range', () => {
  const text = `{
    "version": 1,
    "components": [
      { "id": "app-1", "type": "server", "latencyMs": 20, "capacityRps": 1e309 }
    ],
    "connections": []
  }`;
  assert.throws(() => textToArchitecture(text), {
    message: 'Component 1 is missing a field or has a wrong value.',
  });
});

test('reports the 1-based index of a connection with an invalid field', () => {
  for (const invalid of [null, { from: 1, to: 'app-1' }, { from: 'client', to: '' }]) {
    const text = JSON.stringify({
      version: 1,
      components: architecture.components,
      connections: [architecture.connections[0], invalid],
    });
    assert.throws(() => textToArchitecture(text), {
      message: 'Connection 2 is missing a field or has a wrong value.',
    });
  }
});

test('reads only the supported fields from the file', () => {
  const text = JSON.stringify({
    version: 1,
    title: 'Example',
    components: architecture.components.map((component) => ({ ...component, notes: 'Ignore me' })),
    connections: architecture.connections.map((connection) => ({ ...connection, weight: 2 })),
  });

  assert.deepEqual(textToArchitecture(text), architecture);
});
