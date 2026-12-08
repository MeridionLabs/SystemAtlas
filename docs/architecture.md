# SystemAtlas Architecture

SystemAtlas is designed as a modular, zero-bundler web application built with HTML5, CSS3, and Vanilla JavaScript (ES Modules).

## High-Level Workflow

```text
Architecture Components  ──▶  Simulation  ──▶  Metrics  ──▶  Learning
```

1. **Architecture Components (`src/canvas/`):** Visual node-and-edge editor for composing system architectures.
2. **Simulation (`src/sim/`):** Discrete/analytical request and failure simulation engine.
3. **Metrics (`src/ui/`):** Real-time display of latency, throughput, error rates, and saturation.
4. **Learning (`src/labs/`, `data/`, `cases/`):** Guided labs, case studies, and interactive challenges.

## Directory Responsibilities

- `styles/`: Design tokens (`tokens.css`) and base layout/component styles (`base.css`).
- `src/main.js`: Application entry point, theme toggle, and catalog loading.
- `data/`: Static JSON catalogs and lab metadata.
- `tests/`: Node.js built-in test runner (`node --test`) smoke and unit tests.

