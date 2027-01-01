# Simulation Engine (`src/sim/`)

This directory will contain the core simulation engine for SystemAtlas: request flow modeling, queue/latency calculations, bottleneck detection, and failure injection.

- `queue.js`: `calculateQueue()` returns how busy a group of servers is and how long requests wait, on average.

**Future contributions:** Pure ES modules for simulation ticks, component behaviour models, and unit tests in `tests/`.
