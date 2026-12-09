# AGENTS.md - @semoss/ui Component Library

> **Inherits from:** [root AGENTS.md](../../AGENTS.md): non-negotiables, task skills, and [standards](../../docs/README.md#standards).

## Purpose

The single source of truth for design: shadcn/ui components styled with Tailwind CSS v4
(CSS-first; there is no `tailwind.config.*`) in the Liquid glass compact language
([DESIGN.md](../../DESIGN.md)). They are moving from Radix to shadcn's Base UI set (`base-vega`;
[TASKS.md](../../TASKS.md)). Tokens live in [src/styles/globals.css](src/styles/globals.css);
components live in [src/next/](src/next/), and `src/next/index.ts` is the inventory. To add or change a component, use
[build-component](../../skills/build-component.skill.md).

## Boundaries

- **Never import `@semoss/utility`**, and own no store: components keep state in React
  (`useState`, context, controlled props).
- Consumers import only from `@semoss/ui/next`, and add `@import "@semoss/ui/globals.css";` once
  at the top of each app's `index.css`. Every app's look comes from here: when an app needs a
  different look, change this package rather than overriding it in the app.
- The `@/*` alias (`@/lib/utils`) is internal to this package. Consumers never use it.
- Exception to the root rule: related components share a file (`Card`, `CardHeader`, `CardContent`).

## Invariants

- **Tokens follow the design board.** Values come from its Token map, and
  [DESIGN.md: Tokens](../../DESIGN.md#tokens) lists the set and each role. Keep shadcn's names so
  upstream components read them unedited; never rename one. `sidebar-primary`,
  `sidebar-primary-foreground`, and `ring-offset` are removed: map an upstream part that uses them
  to `primary` and `background`.
- **A new token** must be on the board, show it has no shadcn or Tailwind equivalent, and get light
  (`:root`) and dark (`.dark`) values plus an `@theme inline` mapping. It changes every app.
  Remove a token once nothing reads it. Exceptions follow the
  [carve-outs](../../docs/standards/ui.md#carve-outs).
- **Translucent surfaces keep their fallback.** `card`, `popover`, `sidebar`, and `glass` get an
  opaque value under `prefers-reduced-transparency` and where `backdrop-filter` is unsupported. A
  new translucent token joins both blocks.
- **Glass lives in components.** Blur and the glass recipe are applied in `src/next/`, never left
  to consumers.
- **Reuse existing `cva` variant names**; never add synonyms. Every part carries `data-slot`, and
  `className` goes last in `cn()`.
- Peer dependency versions stay in sync with consuming packages. Never edit `dist/`. Be careful
  with `src/next/index.ts`, `src/index.ts`, `vite.config.ts`, and `components.json`: they affect
  every consumer.

## Validation

```bash
pnpm exec biome check libs/ui
pnpm --filter @semoss/ui build
```

Then check the change in a consumer (`pnpm --filter @semoss/playground dev`).

## Reference

- [DESIGN.md](../../DESIGN.md) for composition, and the
  [styling standard](../../docs/standards/ui.md#styling) for class usage
- [build-component](../../skills/build-component.skill.md) for the authoring pattern
