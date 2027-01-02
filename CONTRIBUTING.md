# Contributing to SystemAtlas

Thank you for your interest in contributing to **SystemAtlas**! We welcome contributions from developers, designers, technical writers, and learners, including everyone joining through **Social Winter of Code (SWoC) 2027**.

By taking part, you agree to follow our [Code of Conduct](CODE_OF_CONDUCT.md).

## Quick Overview

1. Find an open issue labelled `available`.
2. Comment `/claim` to get it assigned to you.
3. Fork the repository, create a branch, and make your change.
4. Run the lint, format, and test checks.
5. Open a pull request linked to the issue within 3 days.

## Ways to Contribute

- **Code:** Build simulation engine modules, canvas interactions, UI components, or calculators.
- **Content:** Author learning labs, system design case studies, and explanations.
- **Documentation:** Improve guides, architecture notes, and onboarding docs.
- **Testing:** Add unit, integration, and smoke tests.
- **Design & Accessibility:** Improve visual hierarchy, responsive layouts, and keyboard/screen-reader support.

Adding a new module, lab, or calculator? Read [How to Contribute a Module](docs/how-to-contribute-a-module.md) first.

## Finding an Issue

Browse the [available issues](https://github.com/MeridionLabs/SystemAtlas/issues?q=is%3Aissue+is%3Aopen+label%3Aavailable). If you are new here, start with [good first issues](https://github.com/MeridionLabs/SystemAtlas/issues?q=is%3Aissue+is%3Aopen+label%3Aavailable+label%3A%22good+first+issue%22).

| Label                                                                          | Meaning                                |
| ------------------------------------------------------------------------------ | -------------------------------------- |
| `available`                                                                    | Free to claim                          |
| `claimed`                                                                      | Already assigned to a contributor      |
| `blocked`                                                                      | Waiting on another issue or a decision |
| `needs-triage`                                                                 | Not reviewed by a maintainer yet       |
| `good first issue`                                                             | Suitable for a first contribution      |
| `Easy`, `Medium`, `Hard`                                                       | Difficulty                             |
| `feature`, `bug`, `docs`, `ui`, `a11y`, `test`, `content`, `refactor`, `infra` | Type of work                           |
| `SWoC 2027`                                                                    | Part of Social Winter of Code 2027     |

## Claiming an Issue

Issues are assigned automatically by a bot. You do not need to wait for a maintainer.

### Claim: `/claim`

Comment `/claim` on an issue labelled `available`. The bot assigns you, changes the label to `claimed`, and replies to confirm. Start work once you see that reply.

- Your comment must start with `/claim`. "Please /claim this for me" will not work. `/assign` does the same thing.
- Do not delete your comment. GitHub cannot assign you without it.
- Only open issues labelled `available` can be claimed.
- If two people claim at the same moment, the first one assigned keeps the issue.
- If the bot cannot assign you, it replies with the reason.

### Step back: `/unclaim`

If you can no longer work on the issue, comment `/unclaim`. The bot unassigns you and makes the issue `available` again, so someone else can pick it up.

### The 3-issue limit

You can have up to 3 claimed issues at a time. If you try to claim a fourth, the bot will not assign it and will list the issues you already have.

To claim another one, complete one of your issues (it must be closed), or comment `/unclaim` on one you are not working on.

### The 3-day limit

Open a linked pull request within 3 days of claiming. If an issue has no activity for 3 days and you have no open pull request for it, the bot unassigns you and makes it `available` again.

- **Need more time?** Comment on the issue with a short progress update. Any new activity on the issue restarts the 3 days.
- **Waiting for a review?** Your claim is safe while your pull request is open, as long as its description mentions the issue (for example, `Closes #12`).
- **Claim expired?** Comment `/claim` again if the issue is still `available`.

## Proposing Something New

Have an idea, or found a bug that is not listed?

1. Search the [existing issues](https://github.com/MeridionLabs/SystemAtlas/issues?q=is%3Aissue) to avoid duplicates.
2. [Open a new issue](https://github.com/MeridionLabs/SystemAtlas/issues/new/choose) using the matching template: Bug Report, Feature Request, Documentation, or Content Contribution.
3. Wait for a maintainer to review it and mark it `available` before you start work.

**Security vulnerabilities:** do not open a public issue. Follow [SECURITY.md](SECURITY.md) instead.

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

Then open http://localhost:4173 in your browser. Use `npm start` rather than opening `index.html` directly, because the Learning Labs section cannot load from a `file://` address.

## Branch Naming Convention

Update your local `main`, then create a new branch from it for every change:

```bash
git checkout main
git pull upstream main
git checkout -b feat/<short-description>
```

Use the prefix that matches your change:

- `feat/<short-description>` — new features or modules
- `fix/<short-description>` — bug fixes
- `docs/<short-description>` — documentation updates
- `content/<short-description>` — learning labs or case studies
- `test/<short-description>` — new or improved tests
- `chore/<short-description>` — tooling, CI, or refactoring

## Commit Conventions

Use [Conventional Commits](https://www.conventionalcommits.org/):

- `feat: add rate limiting lab skeleton`
- `fix: handle empty catalog state`
- `docs: update architecture overview`
- `content: add load balancing catalog entry`
- `test: add catalog validation check`
- `chore: update eslint rules`

## Formatting, Linting, and Testing

Run these checks before opening a pull request. CI runs the same checks on every pull request.

```bash
npm run lint
npm run format:check
npm test
```

To run the Playwright browser tests (Chromium only), install the browser once and then run `test:browser`:

```bash
npx playwright install chromium
npm run test:browser
```

`npm test` runs only the Node.js unit and smoke tests; browser tests in `e2e/` run separately via `npm run test:browser` and in a dedicated CI job.

If `format:check` fails, run `npm run format` to fix the formatting, then commit the result.

For anything visible on the site, also check it in a browser in both light and dark themes, and at a mobile width.

## Pull Request Workflow

1. Push your branch to your fork:
   ```bash
   git push -u origin <your-branch-name>
   ```
2. Open a pull request against `main` in `MeridionLabs/SystemAtlas`.
3. Fill out the pull request template completely. Under **Related Issue**, write `Closes #<issue-number>` so the issue is linked and closes when the pull request is merged.
4. Keep the pull request focused on that one issue. Leave unrelated changes out.
5. Add a screenshot if you changed anything visible.
6. Make sure the CI checks pass.
7. Respond to review feedback by pushing more commits to the same branch. Do not open a new pull request.

If your branch falls behind or has conflicts, update it:

```bash
git fetch upstream
git merge upstream/main
git push
```

## Content Originality and Attribution

All learning labs, case studies, and diagrams must be original work or properly attributed under compatible open-source licenses. Do not copy proprietary or copyrighted material.

## Getting Help

- **Stuck on an issue you claimed?** Comment on that issue and describe what you have tried.
- **General questions or ideas?** Ask in [GitHub Discussions](https://github.com/MeridionLabs/SystemAtlas/discussions).
