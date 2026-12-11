# Contributing to SpecForge

Thank you for your interest in contributing to **SpecForge**!

## Local Setup

Requires **Node.js 20+**.

```bash
npm install
npm run typecheck
npm run build
npm test
```

## Project Structure

- `packages/core` — Headless engine (`@specforge/core`). Keep this package 100% free of terminal/UI dependencies so web, IDE, and bot adapters can reuse it directly.
- `packages/cli` — Interactive CLI (`@specforge/cli`).
- `examples/` — Bundled greenfield sample datasets.

## Pull Request Checklist

1. Run `npm run typecheck`, `npm run build`, and `npm test` cleanly.
2. Add or update Vitest tests in `packages/*/tests/` for any new schemas, traceability rules, or orchestrator behavior.
3. Keep schema changes backwards-compatible with `.specforge/state.json` or bump the state schema version cleanly.
