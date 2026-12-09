# TASKS - Liquid glass pivot

The tokens in [libs/ui/src/styles/globals.css](./libs/ui/src/styles/globals.css) and the
backdrop in [libs/shared/src/styles/globals.css](./libs/shared/src/styles/globals.css) are on
glass. Consumers still use the old composition. Every item below must reach zero before
`feat/glass-design` merges. Composition rules are in [DESIGN.md](./DESIGN.md).

Run the greps from the repo root. Each one counts the files still to move.

## 1. libs/ui components on shadcn Base UI

Swap `libs/ui/src/next/*` to shadcn's Base UI components (`base-vega`) and apply DESIGN.md's
component → material map. The per-component tasks, phases, and the Radix → Base UI translation
are in [libs/ui/TASKS.md](./libs/ui/TASKS.md).

- [ ] Every task in [libs/ui/TASKS.md](./libs/ui/TASKS.md) is checked

```bash
grep -rlE "backdrop-blur|backdrop-filter" libs/ui/src/next | wc -l   # should grow as recipes land
```

## 2. Typography in consumers

`libs/ui/src/next/typography.tsx` is on the DESIGN.md roles, including `Overline`. Consumers
still pick headings by size.

- [ ] Pages start at `H2`; `H1` only on branded surfaces
- [ ] Drop `font-bold` (700) for `font-semibold`
- [ ] Drop class overrides that restate the new defaults (for example `MultilineCode` with
      `bg-muted text-foreground` in `packages/client/src/features/audit-trail/audit-field-value.tsx`)

```bash
grep -rl "font-bold" --include=*.tsx libs packages | grep -v node_modules | wc -l
```

## 3. Flow colours (xyflow: automation, ontology)

- [ ] Edge stroke `#94a3b8` / `#475569` → `muted-foreground` at 55%
- [ ] Dot grid → `border`; minimap → `card` + `ring`
- [ ] Running `blue-500` → `ring`; done `emerald-500` → `success`
- [ ] Skipped `slate-*` → `muted`; interrupted `amber-*` → `warning`
- [ ] Legacy step colours (`blue-600`, `purple-600`, …) → `chart-N` by family. Use one category
      palette for Automation and Ontology, the Ontology families.

```bash
grep -rlE "#94a3b8|#475569|#334155|(blue|emerald|slate|amber|purple)-[0-9]{3}" --include=*.ts* packages/automation packages/client libs/workbench | grep -v node_modules | wc -l
```

## 4. Remove the bridge

- [ ] Move the files on `secondary-background` to `glass`, then delete the alias in `globals.css`

```bash
grep -rl "secondary-background" --include=*.ts* libs packages | grep -v node_modules | wc -l
```

## 5. Primary is graphite, not blue

`primary` changed from brand blue to graphite (`#1c1c1e`, light in dark). Keep it where it
means the main action. Use `ring` (selection, focus) or `info` (informational) where blue was
meant as a highlight.

- [ ] Review each `text-primary`, `bg-primary`, `border-primary` and `ring-primary` use

```bash
grep -rlE "(text|bg|border|ring|fill|stroke)-primary\b" --include=*.tsx libs packages | grep -v node_modules | wc -l
```

## 6. Hand-rolled glass and overlays

- [ ] Replace ad-hoc `backdrop-blur-*` and `supports-[backdrop-filter]` outside libs/ui with
      libs/ui components
- [ ] Replace `bg-black/50`-style overlays outside libs/ui with `bg-scrim` (libs/ui's Dialog,
      Sheet and Drawer already use it)
- [ ] Remove opaque full-page `bg-background` wrappers that hide the backdrop scene

```bash
grep -rlE "backdrop-blur|backdrop-filter|bg-black/[0-9]+" --include=*.tsx packages libs/shared libs/workbench libs/panels libs/renderer libs/connectors | grep -v node_modules | wc -l
```

## 7. Direct CSS variables in TS

- [ ] Undefined variables: `packages/client/src/utility/tags.ts`, `prompt-card.tsx`,
      `workspace-card.tsx` (`--color-background-secondary`, `--color-text-*`,
      `--color-border-tertiary`, `--base-border`)
- [ ] `hsl(var(--primary))` does nothing on hex or rgb tokens:
      `packages/automation/**/onboarding-tour.tsx`, `packages/client/**/FormMenu.tsx`

```bash
grep -rn "hsl(var(--" --include=*.ts* libs packages | grep -v node_modules | wc -l
```

## 8. App overrides

Every app takes its look from libs/ui. Delete app-level palettes, radii and theme overrides
instead of tuning them; anything an app needs goes into libs/ui once.

- [ ] `packages/collaboration/src/index.css`: remove the green `primary` palette, `--radius:
      0.5rem` and the `--ring-offset` line (the token is removed)
- [ ] `packages/browser-automation/src/index.css`: its own `@theme` palette and a hard-coded
      body background
- [ ] `packages/playground/src/stores/root/playground-theme.ts`: the runtime `--background`,
      `--primary` and `--secondary` overrides from the admin theme
- [ ] `packages/automation` and `packages/browser-automation`: import
      `@semoss/shared/globals.css` to get the scene
- [ ] Login: the `login-*` tokens and `.semoss-login-*` rules are removed. Drop the dead
      `semoss-login-page` class in `packages/client/src/pages/login.page.tsx` and restyle the
      page's inline styles for glass

## 9. Before merge

- [ ] Every count above is zero, or is an intended exception noted in DESIGN.md
- [ ] No bridge left in `globals.css`
- [ ] Every surface passes DESIGN.md's Definition of Done in light, dark and reduced transparency
