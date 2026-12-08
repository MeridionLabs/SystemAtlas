# Contributing to SystemAtlas

Thank you for your interest in contributing to **SystemAtlas**! We welcome contributions from developers, designers, technical writers, and learners.

## Ways to Contribute

- **Code:** Build simulation engine modules, canvas interactions, UI components, or calculators.
- **Content:** Author learning labs, system design case studies, and explanations.
- **Documentation:** Improve guides, architecture notes, and onboarding docs.
- **Testing:** Add unit, integration, and smoke tests.
- **Design & Accessibility:** Improve visual hierarchy, responsive layouts, and keyboard/screen-reader support.

## Prerequisites

- Git
- Node.js 20+ and npm
- A modern web browser

## Fork and Clone

1. Fork the [SystemAtlas repository](https://github.com/MeridionLabs/SystemAtlas) on GitHub.
2. Clone your fork locally:
   ```bash
   git clone https://github.com/<your-username>/SystemAtlas.git
   cd SystemAtlas
   ```
3. Add the upstream remote:
   ```bash
   git remote add upstream https://github.com/MeridionLabs/SystemAtlas.git
   ```

## Local Setup

```bash
npm install
npm start
```

## Branch Naming Convention

Create a new branch from `main` for every change:

- `feat/<short-description>` — new features or modules
- `fix/<short-description>` — bug fixes
- `docs/<short-description>` — documentation updates
- `content/<short-description>` — learning labs or case studies
- `chore/<short-description>` — tooling, CI, or refactoring

## Commit Conventions

Use [Conventional Commits](https://www.conventionalcommits.org/):

- `feat: add rate limiting lab skeleton`
- `fix: handle empty catalog state`
- `docs: update architecture overview`
- `test: add catalog validation check`
- `chore: update eslint rules`

## Formatting, Linting, and Testing

Run these checks before opening a pull request:

```bash
npm run lint
npm run format:check
npm test
```

## Issue Claiming Process

1. Browse open issues and check the labels (`good first issue`, `ready`, `pts:*`).
2. Comment on the issue to ask to be assigned before starting work.
3. Wait for a maintainer to assign you (or confirm) so duplicate work is avoided.

## Pull Request Workflow

1. Keep your pull request focused on a single issue or improvement.
2. Fill out the Pull Request template completely.
3. Ensure CI checks (`lint`, `format:check`, `test`) pass.
4. Respond to review feedback on your branch.

## Content Originality and Attribution

All learning labs, case studies, and diagrams must be original work or properly attributed under compatible open-source licenses. Do not copy proprietary or copyrighted material.

## Getting Help

Ask questions in [GitHub Discussions](https://github.com/MeridionLabs/SystemAtlas/discussions) or open an issue if you are blocked.

