# AGENTS.md - @semoss/ui Component Library

> **Inherits from:** [root AGENTS.md](../../AGENTS.md): non-negotiables, task skills, and [standards](../../docs/README.md#standards).

## Purpose

The design system: shadcn/ui components on Base UI (`base-vega`), styled with Tailwind CSS v4
(CSS-first; there is no `tailwind.config.*`) in the SEMOSS design aesthetic set by the design
board ([DESIGN.md: Source of Truth](../../DESIGN.md#source-of-truth)).
Components are flat files in [src/components/](src/components/); tokens and utilities are in
[src/styles/globals.css](src/styles/globals.css); shared class recipes are in
[src/lib/recipes.ts](src/lib/recipes.ts). To add or
change a component, use [build-component](../../skills/build-component.skill.md).

## Imports

Every file is its own entry; there is no root `@semoss/ui` entry and no barrel.

| Import | From |
|---|---|
| A component file | `@semoss/ui/<file>`, e.g. `@semoss/ui/button`, `@semoss/ui/form`, `@semoss/ui/flow` |
| `cn` | `@semoss/ui/utils` |
| A hook | `@semoss/ui/hooks/<file>`, e.g. `@semoss/ui/hooks/use-mobile` |
| The Monaco loader | `@semoss/ui/monaco-loader` |
| Tokens and utilities | `@import "@semoss/ui/globals.css";` once, at the top of each app's `index.css` |

- Adding `src/components/<name>.tsx` publishes `@semoss/ui/<name>`: `vite.config.ts` builds an
  entry per file and `package.json` maps `./*` onto them. There is no export list to update.
- The old Radix set (`@semoss/ui/next`) is deleted. `node libs/ui/scripts/rewrite-ui-imports.ts`
  remains for out-of-tree code still on it: it rewrites the import paths; API changes
  (`asChild` → `render`, Radix props → Base UI props) stay manual.
- The `@/*` alias (`@/lib/utils`, `@/lib/recipes`) is internal to this package. Consumers never
  use it; `recipes.ts` is not exported (consumers use components, or `surfaceVariants` from
  `@semoss/ui/surface` for a custom surface).

## Boundaries

- **Generic.** No imports of other `@semoss/*` packages (`i18n`, `sdk`, `utility`, `shared`) and
  no SEMOSS domain names. Every user-facing string is a prop or children, with an English default
  where one helps. [src/exports.test.ts](src/exports.test.ts) enforces the import rule.
- **No store.** Components keep state in React (`useState`, context, controlled props).
- **One look.** Every app's look comes from here: when an app needs a different look, change this
  package rather than overriding it in the app.
- Exception to the root rule: related parts share a file (`Card`, `CardHeader`, `CardContent`).
- Charts are deferred: no chart library and no chart components. `chart-theme.ts` builds an echarts
  theme object from the chart tokens without importing echarts.
- `flow.tsx` is the only file that imports `@xyflow/react`, an optional peer.

## Invariants

- **Tokens follow the board.** Values come from its Token map and Tokens artboards;
  [DESIGN.md: Tokens](../../DESIGN.md#tokens) gives each role. Keep shadcn's names so upstream
  components read them unedited; never rename one. `sidebar-primary`,
  `sidebar-primary-foreground`, `ring-offset`, `assistant`, and `secondary-background` are removed:
  map an upstream part that uses the first three to `primary` and `background`, and use `control`
  for the last.
- **A new token** must be on the board, show it has no shadcn or Tailwind equivalent, and get light
  (`:root`) and dark (`.dark`) values plus an `@theme inline` mapping. It changes every app.
  Remove a token once nothing reads it. Exceptions follow the
  [carve-outs](../../docs/standards/ui.md#carve-outs).
- **Radius is Tailwind's default scale** (no `--radius`); **lift is `shadow-xs` to `shadow-lg`**,
  redefined in `globals.css` as Tailwind's shadow plus an inset top light. Pick the class whose
  px value matches the board ([DESIGN.md: Radius](../../DESIGN.md#radius),
  [Lift](../../DESIGN.md#lift)).
- **Utilities from the board** are `@utility` rules in `globals.css`: `scroll-fade-x`,
  `scroll-fade-y`, `scrollbar-thin`, `scrollbar-none`, `no-scrollbar`, `shimmer` (also the skeleton
  sweep), and `shimmer-none`. A component that uses one needs its definition; `exports.test.ts`
  checks it.
- **Translucent surfaces keep their fallback.** `card`, `popover`, `sidebar`, and `control` get an
  opaque value under `prefers-reduced-transparency` and where `backdrop-filter` is unsupported. A
  new translucent token joins both blocks.
- **Surfaces live in components.** Blur, focus and invalid rings, field shells, popup surfaces, menu
  items, and status tints come from `recipes.ts` and `surfaceVariants`, whose levels (the
  unblurred workbench `panel` included) are in [DESIGN.md: Surface Levels](../../DESIGN.md#surface-levels);
  never copy their classes into a component. The frost stays light (`backdrop-blur-md`, `backdrop-blur-lg` for popups,
  `backdrop-saturate-140`): fix a legibility problem in the tokens, never by raising blur or opacity.
  Keyboard focus is `focusRing` (`ring-2 ring-ring ring-offset-2 ring-offset-background`); a hand-rolled ring spells the same
  classes. A control that cancels the ring so its parent can draw it instead (`InputGroupInput`,
  `InputGroupTextarea`) resets both `ring-0` and `ring-offset-0`: dropping only the ring width
  leaves the 2px offset width in place, so the ring color still paints there. One ring at a time:
  a trigger whose popup takes focus (`SelectTrigger`, `ComboboxSelectTrigger`) keeps its ring while
  open, so a field inside that popup (`ComboboxSearch`) shows focus only as `border-ring`. `statusTint` is
  static (badges, alerts); add `statusTintHover` only on interactive parts. `menuItem` targets
  Base UI's `data-highlighted`/`data-disabled`; cmdk items spell out
  `data-[selected=true]`/`data-[disabled=true]` themselves.
- **One owner per piece of logic.** Shared code lives once in `src/lib/` and components import
  it from `@/lib/<file>` (there are no `@/lib` / `@/hooks` barrels):
  `code-theme.ts` (the one code theme for Shiki and Monaco), `code-editor-menu.ts`,
  `css-tokens.ts` (`tokenReader`, `parseCssColor`), `chart-tone-classes.ts`, `file-match.ts`
  (accept patterns, size limits, and the `1.2 MB · CSV` line for FileDropzone and ImagePicker),
  `menu-recipes.ts`, `overlay-recipes.ts`, `recipes.ts`. lib files keep heavy libraries (Monaco, Shiki, xyflow) to
  `import type`, so a shared chunk never pulls them into another entry.
- **Restyle, don't restructure.** Matching the board changes classes, sizes and variants. Keep each
  component's parts, root element, state ownership and defaults unless the board cannot be met
  otherwise; prefer an additive opt-in prop (e.g. `PopoverContent` `anchor`,
  `CollapsibleTrigger` `showIndicator`) over new context or wrappers.
- **One picker per value.** Colour, files, one image, a day, a range, a time, a day and time, a
  password, and a search query each have one component (`color-picker`, `file-dropzone`,
  `image-picker`, `date-picker`, `time-picker`, `date-time-picker`, `password-input`,
  `search-input`) and, except search, a `Form*` wrapper in `form.tsx`
  ([DESIGN.md: Forms](../../DESIGN.md#forms)). They wrap the native `color`, `file`, `time`,
  `password`, and `search` inputs so apps never render them; no component renders a native `date`
  input. Field-shaped pickers build on `InputGroup` or `fieldShell`; file pickers check type and
  size themselves, because a drop skips the browser's `accept` filter, and report refusals through
  `onReject`. New picker props are additive; the existing FileDropzone props keep their
  defaults.
  Buttons whose text is the value or an action (date triggers, wells, Replace, Remove) take an
  `aria-labelledby` label id and are named by it plus their own text, so the value stays in the
  name and the name keeps the visible words; the Form wrappers pass `${id}-label`. A control
  that unmounts while focused (Remove) hands focus to the control that replaces it.
- **Keep open/close indicators.** Accordion, Collapsible (`CollapsibleIndicator`), Select and
  Combobox triggers keep a chevron that rotates with the open state. Accordion rows divide with
  `not-last:border-b` (no border under the last row).
- **Icons** are lucide-react at the default stroke; never pass `strokeWidth`.
- **Reuse existing `cva` variant names**; never add synonyms. Every part carries `data-slot`,
  `className` goes last in `cn()`, and polymorphic parts take `render`, never `asChild`.
- **Dependencies stay external.** `vite.config.ts` externalizes every `dependencies` and
  `peerDependencies` package so Monaco and xyflow load only through the entry that imports them.
  Peer versions stay in sync with consumers. Never edit `dist/`. Be careful with `vite.config.ts`,
  `package.json` `exports`, and `components.json`: they affect every consumer.

## Known follow-ups

Left as is because each needs a structure change or a product decision:

- `CodeEditor`'s clipboard toast titles ("The browser blocked clipboard access") are English
  literals; they need a `labels` prop on the editor and its menu items.
- The editors' context-menu JSX is duplicated across `code-editor`, `code-diff-editor`, and
  `diff-code-editor`.
- `ColorPicker` commits only 3- or 6-digit hex, stricter than `parseCssColor` (which also reads
  `rgb()` and alpha); it parses `rgb()` through `parseCssColor` but keeps its own hex rule on
  purpose.
- Apps still hand-build pickers: about 18 `<input type="color">` fields (mostly the block
  settings in `packages/client`), several image pickers (catalog images, the digital twin, the
  theme editor, the new-app modal), about six copied zip-import dropzones, and about 75 search
  inputs. Moving them to the components above is a follow-up in each app.
- About 25 app pickers still hand-build a `Popover` trigger with a chevron over a `Command` or
  `Input` list instead of `ComboboxSelectTrigger` and `ComboboxSearch`. The file-by-file list
  is in [TASKS.md](../../TASKS.md).
- Not installed from upstream `base-vega`: `carousel`, `input-otp`, `message-scroller`, and
  `questionnaire`. Add one from its upstream item, styled like its nearest board sibling, when a
  consumer needs it; `input-otp` also needs a new dependency.

## Validation

```bash
pnpm exec biome check libs/ui
pnpm --filter @semoss/ui test     # includes exports.test.ts
pnpm --filter @semoss/ui build
```

Then check the change in a consumer (`pnpm --filter @semoss/playground dev`).

## Reference

- [DESIGN.md](../../DESIGN.md) for composition and the board's values, and the
  [styling standard](../../docs/standards/ui.md#styling) for class usage
- [build-component](../../skills/build-component.skill.md) for the authoring pattern
- [react.md: Forms](../../docs/standards/react.md#forms) for the `@semoss/ui/form` contract
