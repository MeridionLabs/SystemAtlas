# SystemAtlas

**Where System Design Becomes Interactive.**

SystemAtlas is an open-source System Design Simulator and Learning Platform under [MeridionLabs](https://github.com/MeridionLabs). It aims to make system design an interactive learning experience where users can visually build architectures, simulate requests, understand system behaviour, experiment with failures, and explore real-world architecture case studies.

## Current Development Status

**Phase 1 — Technical Starter:**
The repository provides the static landing page, the example architecture canvas page, design tokens, the catalog loader (`data/catalog.json`), contributor documentation, and linting/formatting/testing setup.

What exists today:

- `src/canvas/`: diagram drawing, automatic layout, diagram editing, undo and redo, and saving a diagram to file text.
- `src/sim/`: the architecture format, design checks, request tracing, waiting time, and failure simulation.
- `calculators/`: capacity calculators as code.
- `cases/`: system design case studies and a template.

What is still planned:

- The learning labs are not built yet.
- The canvas page only shows an example and cannot be edited yet.
- The calculators are code only and have no page yet.

## Screenshot

> _Screenshot pending — will be added once the interactive canvas and lab views are implemented._

## Features Planned

- **Interactive System Design Canvas:** Compose distributed system components visually.
- **Request & Failure Simulation:** Model traffic, latency, bottlenecks, and failure modes.
- **Learning Labs:** Guided, hands-on modules (starting with Rate Limiting).
- **Case Studies & Calculators:** Real-world architecture breakdowns and capacity estimation tools.

## Quick Start

**Prerequisites:** Node.js 20+ and npm (for development tooling and tests). You can also open `index.html` directly in a browser, though `npm start` is recommended so `fetch('./data/catalog.json')` works without `file://` CORS restrictions.

> **Troubleshooting:** Opening `index.html` directly via `file://` blocks `fetch('./data/catalog.json')` in browsers (local file requests are treated as cross-origin), so the Learning Labs section will not load. Run `npm start` to serve the site locally — the catalog fetch works when the page is served over HTTP.

```bash
git clone https://github.com/MeridionLabs/SystemAtlas.git
cd SystemAtlas
npm install
npm start
```

Other useful commands:

```bash
npm run lint          # Run ESLint on src/, tests/ and calculators/
npm run format        # Format files with Prettier
npm run format:check  # Check formatting without modifying files
npm test              # Run all Node.js tests
```

## Technology Stack

- HTML5
- CSS3 (CSS custom properties, light/dark themes)
- Vanilla JavaScript (ES Modules)
- Node.js 20+ (built-in test runner, ESLint, Prettier, `http-server`)

## Repository Structure

```text
SystemAtlas/
├── index.html          # Landing page
├── canvas.html         # Example architecture canvas page
├── package.json        # Scripts and devDependencies
├── styles/             # Design tokens and base styles
├── src/                # Application JavaScript and planned modules
├── data/               # JSON catalog for learning labs
├── cases/              # System design case studies
├── calculators/        # Capacity estimation calculators
├── assets/             # Static assets (favicon)
├── tests/              # Automated smoke and unit tests
├── docs/               # Architecture, roadmap, and contributor guides
└── .github/            # Issue/PR templates, labels, and workflows
```

## Roadmap & Contributing

- See [docs/roadmap.md](docs/roadmap.md) for the project roadmap.
- Read [CONTRIBUTING.md](CONTRIBUTING.md) to get started with code, content, documentation, or design contributions.
- Browse the [System Design Glossary](docs/glossary.md) for beginner-friendly definitions of common terms.

## License

Released under the [MIT License](LICENSE).
