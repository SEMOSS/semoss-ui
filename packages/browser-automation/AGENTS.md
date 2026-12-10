# AGENTS.md - @semoss/browser-automation

> **Inherits from:** [root AGENTS.md](../../AGENTS.md): non-negotiables, task skills, and [standards](../../docs/README.md#standards).

## Purpose

A private Vite harness that drives a browser over sockets for Playwright and automation scenarios,
and exposes a SEMOSS MCP surface (`mcp/pixel_mcp.json`).

## Boundaries

- Generic helpers come from `@semoss/utility/<category>` ([utility guide](../../libs/utility/AGENTS.md));
  domain policy and UI behavior stay here. Keep public compatibility adapters when moving helpers.
- **State:** React state and hooks, no state library. Shared state uses `StoreState`
  ([state standard](../../docs/standards/react.md#state)).
- New features follow the [architecture standard](../../docs/standards/general.md#architecture);
  existing folders are not an implicit migration task.

## Styling

The app's look comes from `@semoss/ui/globals.css` with no local `@theme` block; use the semantic
classes per the [styling standard](../../docs/standards/ui.md#styling).

## Validation

```bash
pnpm check
pnpm --filter @semoss/browser-automation type-check
pnpm --filter @semoss/browser-automation build
```
