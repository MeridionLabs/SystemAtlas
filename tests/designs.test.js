import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { textToArchitecture } from "../src/canvas/architecture-file.js";
import { createArchitecture } from "../src/sim/architecture.js";
import { validateArchitecture } from "../src/sim/validate-architecture.js";
import { simulateFailure } from "../src/sim/simulate-failure.js";

const directory = fileURLToPath(new URL("../data/designs/", import.meta.url));

async function readDesign(id) {
  const text = await readFile(
    new URL(`../data/designs/${id}.json`, import.meta.url),
    "utf8",
  );
  return createArchitecture(textToArchitecture(text));
}

test("the index lists every design file exactly once", async () => {
  const index = JSON.parse(
    await readFile(new URL("../data/designs/index.json", import.meta.url)),
  );
  const actual = (await readdir(directory))
    .filter((name) => name.endsWith(".json") && name !== "index.json")
    .map((name) => name.slice(0, -5))
    .sort();
  assert.deepEqual(index.map(({ id }) => id).sort(), actual);
  for (const { id, title, description } of index) {
    assert.match(id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    assert.ok(title?.trim());
    assert.ok(description?.trim());
  }
});

test("every indexed design opens and validates", async () => {
  const index = JSON.parse(
    await readFile(new URL("../data/designs/index.json", import.meta.url)),
  );
  for (const { id } of index) {
    const architecture = await readDesign(id);
    assert.deepEqual(validateArchitecture(architecture), [], id);
  }
});

test("examples contain the requested components, links, and type values", async () => {
  const expected = {
    "simple-website": {
      ids: ["client", "app-1", "database"],
      links: ["client:app-1", "app-1:database"],
    },
    "cached-website": {
      ids: ["client", "load-balancer", "app-1", "app-2", "cache", "database"],
      links: [
        "client:load-balancer",
        "load-balancer:app-1",
        "load-balancer:app-2",
        "app-1:cache",
        "app-1:database",
        "app-2:cache",
        "app-2:database",
      ],
    },
    "high-availability": {
      ids: [
        "client",
        "load-balancer-1",
        "load-balancer-2",
        "app-1",
        "app-2",
        "database-1",
        "database-2",
      ],
      links: [
        "client:load-balancer-1",
        "client:load-balancer-2",
        "load-balancer-1:app-1",
        "load-balancer-1:app-2",
        "load-balancer-2:app-1",
        "load-balancer-2:app-2",
        "app-1:database-1",
        "app-1:database-2",
        "app-2:database-1",
        "app-2:database-2",
      ],
    },
  };
  const values = {
    client: [0, 10000],
    "load-balancer": [2, 5000],
    server: [20, 500],
    cache: [1, 20000],
    database: [10, 1000],
  };
  for (const [id, { ids, links }] of Object.entries(expected)) {
    const architecture = await readDesign(id);
    assert.deepEqual(
      architecture.components.map((component) => component.id),
      ids,
      id,
    );
    assert.deepEqual(
      architecture.connections.map(({ from, to }) => `${from}:${to}`),
      links,
      id,
    );
    for (const { type, latencyMs, capacityRps } of architecture.components) {
      assert.deepEqual(
        [latencyMs, capacityRps],
        values[type],
        `${id}: ${type}`,
      );
    }
  }
});

test("high availability keeps every surviving component reachable after one failure", async () => {
  const architecture = await readDesign("high-availability");
  for (const { id } of architecture.components) {
    if (id === "client") continue;
    assert.deepEqual(simulateFailure(architecture, [id]).unreachable, [], id);
  }
});
