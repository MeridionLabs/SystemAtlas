# Simulation Engine (`src/sim/`)

This directory will contain the core simulation engine for SystemAtlas: request flow modeling, queue/latency calculations, bottleneck detection, and failure injection.

- `queue.js`: `calculateQueue()` returns how busy a group of servers is and how long requests wait, on average.
- `autoscaling.js`: `simulateAutoscaling()` shows, second by second, how servers are added and removed as traffic changes, and how many requests are lost while new servers start.

**Future contributions:** Pure ES modules for simulation ticks, component behaviour models, and unit tests in `tests/`.

## Architecture format

Every part of the engine describes a system in the same way:

```js
const architecture = {
  components: [
    { id: 'client', type: 'client', latencyMs: 0, capacityRps: 10000 },
    { id: 'app-1', type: 'server', latencyMs: 20, capacityRps: 500 },
  ],
  connections: [{ from: 'client', to: 'app-1' }],
};
```

| Field         | Meaning                                                                       |
| ------------- | ----------------------------------------------------------------------------- |
| `id`          | Name of the component: lowercase letters and numbers joined by single hyphens |
| `type`        | `client`, `load-balancer`, `server`, `cache` or `database`                    |
| `latencyMs`   | Time the component takes to handle one request, in milliseconds. 0 or more    |
| `capacityRps` | Number of requests the component can handle each second. Above 0              |
| `from`, `to`  | The `id` of the component a request leaves, and of the one it goes to         |

Use `createArchitecture` from `architecture.js` to make one. It copies, checks and freezes the data, and throws a `RangeError` that names the field when a value is wrong. It does not check the design as a whole, such as a connection to a component that does not exist.
