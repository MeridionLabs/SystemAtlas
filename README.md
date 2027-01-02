# SystemAtlas

**Where System Design Becomes Interactive.**

SystemAtlas is an open-source System Design Simulator and Learning Platform under [MeridionLabs](https://github.com/MeridionLabs). It aims to make system design an interactive learning experience where users can visually build architectures, simulate requests, understand system behaviour, experiment with failures, and explore real-world architecture case studies.

## Current Development Status

**Phase 1 — Technical Starter:**
The repository currently provides the initial static landing page, design tokens, catalog loader (`data/catalog.json`), contributor documentation, linting/formatting/testing setup, and GitHub Actions workflows. The interactive simulation engine, architecture canvas, and full learning labs are planned for upcoming contributor milestones.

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
├── package.json        # Scripts and devDependencies
├── styles/             # Design tokens and base styles
├── src/                # Application JavaScript and planned modules
├── data/               # JSON catalog for learning labs
├── cases/              # Planned system design case studies
├── calculators/        # Planned capacity estimation calculators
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
