# How to Contribute a Module

This guide explains how to add a new module, learning lab, or calculator to SystemAtlas.

## 1. Choose the Right Directory

- Simulation logic: `src/sim/`
- Interactive canvas features: `src/canvas/`
- UI components: `src/ui/`
- Learning lab logic: `src/labs/`
- Case studies: `cases/`
- Capacity calculators: `calculators/`

## 2. Keep Modules Focused

- Use ES Modules (`export` / `import`).
- Keep functions small, pure where possible, and easy to test.
- Avoid external runtime dependencies.

## 3. Add Tests

Add a corresponding test file in `tests/` using `node:test` and `node:assert/strict`.

## 4. Verify Locally

Run `npm run lint`, `npm run format:check`, and `npm test` before opening a Pull Request.

