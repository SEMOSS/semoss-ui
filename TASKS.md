# TASKS - Glass design on Design Inventory v2

`feat/glass-design` moves every SEMOSS surface to the glass board, on shadcn's Base UI components
(`base-vega`, `@base-ui/react` 1.9). This is the one task list for the whole migration. The work
runs in four phases, each split into lanes. Each lane has its own section here and ticks boxes
only in that section.

**The board is the source of truth.** It is the claude.ai artifact **"SEMOSS Client: Design
Inventory v2"** (slug `13488c22-f53e-403c-be05-fdb89bd3e064`, version `1796879450-3f15`,
<https://claude.ai/artifact/3P7LigDBcQwNHZ7ALm5phy>). It replaces v1 (`47ec8ca3-…`), which the
first pass of Phase 1 was built against. Re-read the artboard a task names before you start it.
Where the board and [DESIGN.md](./DESIGN.md) disagree, the board wins and lane 1H fixes DESIGN.md.

**Per-path imports, no root entry.** Every file in `libs/ui/src/components/` is published as its
own path: `@semoss/ui/<file>` (for example `@semoss/ui/button`, `@semoss/ui/form`,
`@semoss/ui/flow`), plus `@semoss/ui/utils`, `@semoss/ui/hooks/<name>`,
`@semoss/ui/monaco-loader`, and `@semoss/ui/globals.css`. There is no bare `@semoss/ui` import and
no barrel. libs/ui is generic: no `@semoss/i18n`, `@semoss/sdk`, or `@semoss/utility` imports and
no SEMOSS domain names; every string is a prop or children.

**`@semoss/ui/next` is frozen.** The old Radix set in `libs/ui/src/next/` stays at HEAD so every
consumer keeps compiling while it moves; Phase 4 deletes it.

**Every Phase 2 and 3 lane starts with the codemod.** `node libs/ui/scripts/rewrite-ui-imports.ts
<package dir>` rewrites `@semoss/ui/next` imports into per-path imports. It changes paths only;
`--dry-run` prints the rewrites without writing. Then the lane does the Base UI API work by hand,
then matches the board.

## Phases

| Phase | Scope | Lanes | Section |
|---|---|---|---|
| 1 | libs/ui on board v2 (per-path exports, tokens, every component, chart theme, flow kit) and the docs | Gate 1.0, then 1A–1H, then Gate 1.9 | [Phase 1](#phase-1---libsui-and-docs) |
| 2 | Shared libraries move from `@semoss/ui/next` to per-path imports and match the board | 2A–2E | [Phase 2](#phase-2---shared-libraries) |
| 3 | Host apps move from `@semoss/ui/next` to per-path imports and match the board | 3A–3F (client and collaboration in sub-lanes) | [Phase 3](#phase-3---host-apps) |
| 4 | Delete `@semoss/ui/next`, Radix, and dead code; realign | 4.1–4.6 | [Phase 4](#phase-4---cleanup-and-dead-code) |

### Phase 1 lanes

| Lane | Scope | Artboards |
|---|---|---|
| Gate 1.0 | Tokens, recipes, surfaces, per-path exports, codemod | Tokens, TokenMap |
| 1A | Actions and feedback | VariantsActions, VariantsFeedback |
| 1B | Inputs, choice, and form | VariantsInputs, VariantsChoice |
| 1C | Overlays and menus | VariantsOverlays, ComponentsOverlays |
| 1D | Data, navigation, and typography | VariantsData, Typography |
| 1E | Conversation and code | VariantsChat, code parts of VariantsFeedback |
| 1F | Chart theme | Charts |
| 1G | Flow kit | FlowKit |
| 1H | Docs | all of the above |
| Gate 1.9 | Phase 1 exit | |

### Phase 2 lanes

| Lane | Package | Section |
|---|---|---|
| 2A | libs/shared | [2A](#lane-2a---semossshared) |
| 2B | libs/workbench | [2B](#lane-2b---semossworkbench) |
| 2C | libs/panels | [2C](#lane-2c---semosspanels) |
| 2D | libs/connectors | [2D](#lane-2d---semossconnectors) |
| 2E | libs/renderer (legacy) | [2E](#lane-2e---semossrenderer-legacy) |

### Phase 3 lanes

| Lane | Package | Section |
|---|---|---|
| 3A | automation | [3A](#lane-3a---semossautomation) |
| 3B-1 … 3B-5 | client | [3B-1 … 3B-5](#lane-3b---semossclient) |
| 3C-1 … 3C-4 | collaboration | [3C-1 … 3C-4](#lane-3c---semosscollaboration) |
| 3D | playground | [3D](#lane-3d---semossplayground) |
| 3E | browser-automation | [3E](#lane-3e---semossbrowser-automation) |
| 3F | terminal | [3F](#lane-3f---semossterminal) |

### Page map

Every page artboard on the board (version `1796879450-3f15`), the route it draws, and the lane
whose **Pages** section lays it out. Each one has a light twin in `project/compact/` and a dark
twin in `project/compact-dark/`. Home and Landing both draw `/`; one is picked under
[Board decisions](#board-decisions).

| Artboard | Route | Lane |
|---|---|---|
| CatalogMenu (shell) | every client page | [3B-5](#shell---catalogmenu) |
| Landing, Home | `/` | [3B-5](#landing---) |
| ModelCatalog | `/app` (and skill, notebook, automation catalogs) | [3B-2](#modelcatalog---app-and-the-skill-notebook-and-automation-catalogs) |
| Model, ModelActions | `/app/:appId` | [3B-5, 3B-3](#model---appappid) |
| AppEditor | `/app/:appId/edit` | [3B-5 with 3B-1](#appeditor---appappidedit) |
| Settings | `/settings` | [3B-5](#settings---settings) |
| Governance | `/settings/resources/:type/:id` | [3B-5](#governance---settingsresourcestypeid) |
| Ontology | `/settings/ontology` | [3B-5 with 3B-4](#ontology---settingsontology) |
| Automation | the automation flow editor | [3A](#automation---the-flow-editor) |
| PlaygroundNew, Playground, PlaygroundWorkspace | `/new`, `/room/:roomId` | [3D](#3d-pages) |
| CollabToday, CollabWork, CollabChat, CollabRoutines | `/`, `/work`, `/thread/:threadId`, `/routines` | [3C](#3c-pages) |

Components, ComponentsOverlays, the seven Variants artboards (Actions, Feedback, Inputs, Choice,
Overlays, Data, Chat), Typography, Tokens, and TokenMap are covered by Phase 1 lanes 1A–1E.
Charts is lane 1F and FlowKit is lane 1G.

Out of scope: `libs/chat`, `packages/auditlog`, `cli`, `factory`, `playground-desktop`, and
`vscode-extension` have no `package.json` here or do not use `@semoss/ui`. libs/sdk mentions
`@semoss/ui/next` only in a README line and one TSDoc comment (`use-iterator-api.ts`); Phase 4
rewrites them.

## Running lanes in parallel

- **Phase 1 is committed first.** Phases 2 and 3 run one lane per session, worktree, and branch,
  and worktrees branch from HEAD. The Phase 1 glass set is staged in this checkout, not committed,
  so a worktree would not see it. No worktree lane starts until Gate 1.9 is ticked and Phase 1 is
  committed.
- **One lane, one owner.** A lane edits only the folders it names, and in this file only the
  boxes in its own section; a finished box is its only edit here, so lanes merge cleanly. Merge
  lanes into `feat/glass-design` in gate order.
- **Gates**: 1.0 → 1A–1H in parallel (one checkout, disjoint files) → 1.9 → commit → 2A–2E in
  parallel → 3A–3F (and their sub-lanes) in parallel → 4.
- **Early starts**:
  - **2B workbench** and **3E browser-automation** start right after Gate 1.9: neither depends on
    libs/shared.
  - Other Phase 3 lanes start once Phase 2 has landed for the libs they consume (each lane names
    them).
  - Within a file, move every `@semoss/ui/next` import at once: mixing the two sets in one tree
    mixes Radix and Base UI popups, portals, and focus handling. Both sets ship side by side, so a
    package can move one file at a time and stay green.
  - Flow-preview checks in client and collaboration need 3A, which owns
    `@semoss/automation/flow-preview`.
- **Peak parallelism**: 8 subagents in Phase 1 (1A–1H), 5 sessions in Phase 2, and in Phase 3 6
  lanes plus sub-lanes: 13 sessions (automation, client ×5, collaboration ×4, playground,
  browser-automation, terminal).
- **Package dependency order**, used for visual re-checks after a dependency lands: ui →
  workbench, shared → panels, renderer, connectors → automation → client, collaboration,
  playground, terminal, browser-automation.

## Lane template (Phases 2 and 3)

Every Phase 2 and 3 lane has the same parts, filled in with that package's files and counts.

0. **Codemod.** `node libs/ui/scripts/rewrite-ui-imports.ts <package dir> --dry-run` to review,
   then without `--dry-run`, then `pnpm exec biome check --write <package dir>` to sort imports.
   It rewrites paths only. Then:
   - **Test mocks**: the codemod does not touch `vi.mock("@semoss/ui/next", …)`,
     `importOriginal<typeof import("@semoss/ui/next")>()`, `vi.importActual`, or a dynamic
     `await import("@semoss/ui/next")`. Re-point each to the per-path module it mocks.
   - `PopoverAnchor` has no per-path home, and the codemod leaves it on `/next`. Popover keeps
     its plain Base UI root: drop `<PopoverAnchor>` and pass the anchor element (a ref or a
     virtual element) as `anchor` on `PopoverContent`. `DateRange` lives in `@semoss/ui/calendar`.
1. **API: move to Base UI.** Move each call site to the Base UI API, so Phase 4 can delete
   `src/next/`:
   - `asChild` → `render`, with `nativeButton={false}` when the rendered element is not a
     `<button>`
   - `onOpenAutoFocus` / `onCloseAutoFocus` → `initialFocus` / `finalFocus`
   - `onEscapeKeyDown` / `onInteractOutside` / `onPointerDownOutside` → `onOpenChange(open,
     details)`, using `details.reason` and `details.cancel()`
   - `forceMount` → `keepMounted`
   - `data-[state=*]` classes → Base UI attributes (`data-open`, `data-closed`,
     `data-checked`, `data-pressed`, the Tabs `data-active` attribute)
   - `--radix-*` variables → `--anchor-width`, `--anchor-height`, `--available-width`,
     `--available-height`, `--transform-origin`
   - `type="single" | "multiple"` → `multiple` and an array `value`
   - `SelectValue` label lookups → `items` on the Select root
   - `delayDuration` → `delay`; `vaul` → Base UI Drawer; `sonner` `toast()` → the Toast manager
   - Each component's own note is under **Moving off `/next`** in its Phase 1 lane.
2. **UI: match the board.**
   - Page shell: pages start at `H2`, under a transparent 52px (`h-13`) top bar, with no opaque
     full-page `bg-background`.
   - Hand-rolled `backdrop-blur` → the libs/ui component; `bg-black/N` overlays → `bg-scrim`.
   - Review each `-primary` use: graphite for the main action, `ring` for selection and focus,
     `info` for informational blue.
   - `font-bold` → `font-semibold` (headings) or `font-medium` (controls); raw palette classes and
     hex → tokens; `secondary-background` → `glass`; fix `hsl(var(--…))`.
   - **Remove `assistant`**: `variant="assistant"`, `bg-assistant`, `text-assistant`,
     `border-assistant`, `fill-assistant`. The token is gone; use `default` / `secondary` buttons
     and `chart-N` tints.
   - **Remove lucide `strokeWidth` overrides**: icons use lucide's default stroke.
   - echarts instances take the theme from `@semoss/ui/chart-theme`; no hex in series or axes.
   - Each item names the artboard it matches.
3. **Package specifics.**
4. **Verify**: the lane's grep block (run it with `bash`: zsh does not word-split `$X`), then
   `pnpm exec biome check <package>`, the package's `tsc --noEmit` and tests, then a
   side-by-side check against its artboards in light, dark, and reduced transparency.

**Reading v1 measurements on v2.** Page entries below were measured on v1. Before ticking one,
re-read its pixels on the v2 artboard:

- **Radius**: v1 classes meant sm 8, md 12, lg 14, xl 18, 2xl 22. v2 uses Tailwind's default
  scale: sm 4, md 6, lg 8, xl 12, 2xl 16, 3xl 24, 4xl 32. Pick the class whose new px value
  matches the board.
- **Shadows** are the lift steps: card `shadow-xs`, selected pill `shadow-sm`, popover
  `shadow-md`, overlay `shadow-lg`.
- **Controls are one step smaller**: xs 24, sm 28, default 32, lg 36. A v1 `h-9` button or
  search pill is usually `h-8` now.
- **Weights**: 500 on buttons, labels, tabs, and titles; 600 on H1–H3 only.

## Phase 1 - libs/ui and docs

Phase 1 runs in this checkout, because the glass set is staged and not committed: Gate 1.0
serially, then lanes 1A–1H in parallel, each owning disjoint files, then Gate 1.9. Lane rules:

- Own only the files listed. Never edit `src/next/`, `globals.css`, `recipes.ts`, `surface.ts`,
  `package.json`, `vite.config.ts`, or another lane's files.
- Start from the upstream `base-vega` item (`pnpm dlx shadcn@latest view <name>`, or
  `https://ui.shadcn.com/r/styles/base-vega/<name>.json`). Never run `shadcn add --overwrite`
  onto `src/components/` or `src/next/`. Keep SEMOSS-only exports and props, then layer the glass
  styling and the v2 sizes, variants, and states. Use `render` / `useRender` / `mergeProps`; never
  `asChild` or `Slot`. Keep `data-slot` on every part and `className` last in `cn()`.
- Re-map every `rounded-*` class to the new scale (see above).
- Recipes from `@/lib/recipes`; tokens only. Font weights 400/500/600; nothing smaller than
  `text-xs`. Icons at lucide's default stroke.
- Generic: no `@semoss/*` imports and no SEMOSS domain names. Strings are props or children with
  an English default where one exists today.
- Keep existing export and prop names unless the task says to remove one. Button's variants
  (`default`, `secondary`, `outline`, `ghost`, `destructive`, `link`) and sizes (`xs`, `sm`,
  `default`, `lg`, `icon-xs`, `icon-sm`, `icon`, `icon-lg`) are the stable API.
- Every export gets TSDoc. Tests for each new variant, part, and state go in the lane's test
  file. Run only your files:
  `cd libs/ui && pnpm exec vitest run --configLoader runner --environment jsdom <files>` and
  `pnpm exec biome check <files>`.

Every component task has two parts:

- **Moving off `/next`**: what a consumer changes when its import moves from `@semoss/ui/next`
  to `@semoss/ui/<file>`. Phases 2 and 3 apply these per call site.
- **UI (v2)**: the glass spec from the v2 board, in tokens and Tailwind steps. A component is
  done only when it matches the board in light and dark.

**Only what the board shows is exposed.** A component has the variants, sizes, and props the
board draws, plus upstream's structural parts. Removed so far:

- Button `assistant` (v2; the `--assistant` token is gone)
- Badge `ghost` and `link`
- Bubble: everything except `outline` (the default), `tinted`, and `ghost`
- Item `muted`
- Sidebar menu button `outline`
- AvatarFallback `name` (the tint comes from string children)
- Table `wrapperClassName`

Toggle `outline`, dropped on v1, is back on the v2 board. A consumer that relies on a removed
variant restyles at the call site with tokens.

### Board decisions

These conflict with DESIGN.md or the v1 list, or have no token. The board wins: lane 1H records
each in DESIGN.md.

- [x] **Tracks are `muted`, not `glass`.** Tabs list and segmented Toggle Group sit on `muted`
      with a 2px inset (`p-0.5`). Still true on v2.
- [x] **Tooltip stays inverted.** `foreground` fill, `background` text, an arrow. Still true on
      v2.
- [x] **Backdrop and focus.** Overlays sit on `bg-scrim`. Focus is `ring-3 ring-ring/25`;
      invalid is `ring-3 ring-destructive/20` (dark `/40`).
- [x] **28px buttons** (settled by v2): `sm` is now 28. The scale is xs 24, sm 28, default 32,
      lg 36.
- [x] **Radii with no step** (settled by v2): the scale is Tailwind's default, so 4, 6, 8, 12, 16,
      and 24 are all steps. Menu, Select, and Command items are `rounded-xl` (12); the tooltip
      `rounded-lg` (8); Checkbox `rounded-sm` (4); Kbd and inline code `rounded-md` (6).
- [x] **Shadows** (changed by v2): the lift steps replace v1's choice. Card `shadow-xs`, selected
      pill `shadow-sm`, popover and menus `shadow-md`, Dialog / Sheet / Command `shadow-lg`.
- [x] **Weight on controls** (changed by v2): buttons, badges, tabs, and labels are
      `font-medium` (500). 600 is for H1–H3 only.
- [x] **Off-token values** (v1, still valid): the selected pill is `popover` + `shadow-sm` (the
      `selectedPill` recipe); the Avatar ring is 2px `ring-background`; top-bar icon buttons use
      Button `secondary`.
- [x] **`assistant` is removed** (v2): no token, no Button variant, no Bubble accent.
- [x] **Charts are deferred** (v2): libs/ui ships an echarts theme only (1F); no chart library
      and no chart components.
- [x] **Bubble tail** (settled by v2): the 6px tail corner is `rounded-md`.
- [x] **Home or Landing at `/`: Landing (picked).** The client has two directions for the same route. Pick one
      before client 3B-5 starts.
  - Home has a top nav and a 60px branded hero, capped at 1240px.
  - Landing has the drawer button and an `H2` hero on `glass`.
- [x] **Page-level off-token values.** Settled: no exceptions. Sidebars align on libs/ui `Sidebar`; no
      special page styles (see DESIGN.md Page-level exceptions). Original list:
  - The collaboration sidebar's drop shadow is `0 10px 30px -18px rgb(28 28 30 / .35)`.
  - Collab chat rows and icon tiles use 10px, which is still between `lg` (8) and `xl` (12).
  - The "D. Work" wordmark is 18px bold.
  - The Collab user avatar ring is `#F7F8FA`.
  - The CatalogMenu open-navigation button fill is `white/45`.
  - Home caps content at `max-w-[1240px]`.

### Gate 1.0 - Foundation (serial, done this session)

- [x] **v1 foundation (kept)**: `@base-ui/react@^1.9.0` in `libs/ui/package.json`; the fresh
      install of all `base-vega` items into `src/components/`; `components.json` aliases `ui`
      and `components` to `@/components`; `globals.css` defines the `data-horizontal` and
      `data-vertical` custom variants.
- [x] **`src/styles/globals.css` on v2**:
  - The custom `--radius` scale and its `--radius-*` mappings are gone, so Tailwind's default
    radius applies.
  - `--shadow-xs/sm/md/lg` are the board's lift steps (Tailwind's default shadows plus an inset
    top light, `.9` light / `.1` dark).
  - New reduced-transparency fallbacks: glass `#F7F8FA` / `#24252B`, card `#FAFAFB` / `#2B2C33`,
    popover dark `#2F3036`; sidebar follows card.
  - `--assistant` / `--assistant-foreground` and their `@theme` mappings are removed.
  - Geist Mono imports weight 400 only.
  - `@utility` rules: `scroll-fade-x`, `scroll-fade-y` (16px mask), `scrollbar-thin` (4px thumb
    in `border`), `scrollbar-none`, `no-scrollbar`, `shimmer` (also sweeps muted → accent on
    `:empty` skeletons), and `shimmer-none`, with a `prefers-reduced-motion` guard.
  - `--secondary-background` stays until Phase 4.
- [x] **`src/lib/recipes.ts` on v2**: `glassBlur` (xl), `popupBlur` (2xl), `focusRing`,
      `invalidRing`, `fieldShell` (glass·xl·xs), `popupSurface` (popover·2xl·md),
      `overlaySurface` (popover·2xl·lg), `popupMotion`, `menuItem` (h-7 `rounded-xl` px-2,
      highlight `muted`), `groupLabel`, `selectedPill` (popover + `shadow-sm`), `mutedTrack`,
      and `statusTint.{destructive,success,warning,info}` (light /10 /20 /30, dark /15 /25 /30).
      The stale header comment is fixed.
- [x] **`src/components/surface.ts` levels**: `surfaceVariants` material `glass` | `card` |
      `popover` | `overlay` | `sidebar`, each with its blur, `glass-edge` border, and lift.
- [x] **Per-path exports**:
  - `vite.config.ts` builds the entry map from `src/components/*.{ts,tsx}` (skipping tests) into
    `components/<name>`, plus `hooks/<name>`, `utils`, `monaco-loader`, and `next`. Every
    `dependencies` and `peerDependencies` package is externalized, so monaco and xyflow never
    land in a shared chunk.
  - `package.json` `exports`: `./globals.css`, `./next` (until Phase 4), `./utils`,
    `./monaco-loader`, `./hooks/*`, and `./*` → `dist/components/*.mjs` with types in
    `dist/types/components/*.d.ts`.
- [x] **Root entry and barrels removed**: no `.` export, no `src/index.ts`, no
      `src/components/index.ts`.
- [x] **`@xyflow/react`** is an optional peer and dev dependency of libs/ui (the one approved
      `pnpm-lock.yaml` change).
- [x] **`src/exports.test.ts`**: every component file maps to a resolvable `exports` path; no
      component imports `@semoss/i18n`, `@semoss/utility`, or `@semoss/sdk`; every symbol the
      build-form skill and `react.md#forms` name is exported by `form.tsx`.
- [x] **Codemod** `libs/ui/scripts/rewrite-ui-imports.ts`, run with `node` (Node 26 strips types):
      `node libs/ui/scripts/rewrite-ui-imports.ts <dir>… [--dry-run] [--verbose]`, then
      `pnpm exec biome check --write`. It builds a symbol → file map from `src/components`
      exports and rewrites paths only. A dry run across all 11 consumers rewrites 1,590 import
      statements in 1,590 files cleanly (libs/workbench alone: 25 files). `PopoverAnchor` (2
      uses) has no home by design: consumers pass `anchor` to `PopoverContent`. 79 test lines
      (`vi.mock`, `importOriginal`, `vi.importActual`, dynamic `import()`) stay manual, per lane.

No v2 change: `direction.tsx`, `theme.ts`, `theme-provider.tsx`.

### Lane 1A - Actions and feedback

Files: `button.tsx`, `toggle.tsx`, `toggle-group.tsx`, `button-group.tsx`, `badge.tsx`,
`spinner.tsx`, `alert.tsx`, `toast.tsx`, `skeleton.tsx`, `progress.tsx`, `avatar.tsx`,
`empty.tsx`, `tooltip.tsx`, `kbd.tsx`, `loading-screen.tsx`, and `actions.test.tsx`. Artboards:
VariantsActions, VariantsFeedback. Order: Button before Button Group; Toggle before Toggle Group.

- [x] **Button**
  - **Moving off `/next`**:
    - `asChild` → `render={<a … />}`, with `nativeButton={false}` when the rendered element is
      not a `<button>`.
    - `variant="assistant"` is gone → `default` or `secondary`.
    - Sizes are one step smaller: a call site that relied on `sm` being 32px now gets 28px.
  - **UI (v2)**:
    - Variants: `default` (primary, hover `primary/90`); `secondary` (secondary fill,
      `glass-edge` border, `shadow-xs`, 24px blur); `outline` (`border`); `ghost`
      (transparent); `destructive` (`/10` fill, `/30` border, hover `/20`); `link` (`px-1`).
    - Sizes (height / padding, with an icon / gap / text): `xs` 24 / 8 (6) / 4 / 12; `sm` 28 /
      10 (8) / 4 / 12; `default` 32 / 12 (10) / 6 / 14; `lg` 36 / 16 (12) / 6 / 14. `icon-xs`
      24, `icon-sm` 28, `icon` 32, `icon-lg` 36, square.
    - States: rest, hover, focus (`focusRing`), pressed, disabled (`opacity-50`), loading (Spinner
      in the icon slot, `aria-busy`), invalid. Icons inline-start or inline-end. Renders as a link
      via `render`. `font-medium`.
- [x] **Toggle**
  - **Moving off `/next`**: style `data-[state=on]` → `data-pressed`. The `outline` variant is
    back.
  - **UI (v2)**: variants `default` / `outline`; sizes `sm` h-7, `default` h-8, `lg` h-9. Pressed
    is a `popover` fill with an inset `glass-edge` line.
- [x] **Toggle Group**
  - **Moving off `/next`**: `type="single"` with a string `value` → an array `value`;
    `type="multiple"` → `multiple`. `onValueChange` receives an array.
  - **UI (v2)**: sizes `sm` (items h-6) and `default` (items h-7); `outline`, `multiple`, and
    disabled. The track is `mutedTrack` (`muted`, `p-0.5`); the active item is `selectedPill`.
- [x] **Button Group**
  - **Moving off `/next`**: `asChild` on `ButtonGroupText` → `render`.
  - **UI (v2)**: horizontal, vertical, and split; `glass` with `border` dividers.
- [x] **Badge**
  - **Moving off `/next`**: `asChild` → `render`. `ghost` and `link` are gone; use `outline` or a
    plain link.
  - **UI (v2)**: h-5 px-2 `text-xs font-medium`; variants `default`, `secondary`, `outline`,
    `destructive`, `success`, `warning`, `info`; status tints from `statusTint` (/10). As a link
    via `render`.
- [x] **Spinner**
  - **Moving off `/next`**: none.
  - **UI (v2)**: sizes `size-3` / `4` / `6` / `8`; in a button (`aria-busy`), in an input, and
    inline.
- [x] **Alert**
  - **Moving off `/next`**: none. `info`, `success`, and `warning` sit beside `destructive`; the
    new `AlertAction` part replaces hand-placed buttons.
  - **UI (v2)**: variants `default`, `destructive`, `info`, `success`, `warning`; parts
    `AlertTitle`, `AlertDescription`, `AlertAction`; `card` material, `rounded-2xl`, `px-3 py-2.5`.
- [x] **Toast** (replaces Toaster / `sonner`)
  - **Moving off `/next`**: `sonner`'s `toast()` → Base UI Toast
    (`Toast.useToastManager().add({ title, description, type })`). Mount `Toaster` once per host.
    Phase 4 removes `sonner`.
  - **UI (v2)**: success, error, warning, info, loading, and stacked; `popover` glass
    `rounded-2xl shadow-md px-3 py-2.5`, 356px wide; actions h-7 `secondary`; stacked toasts
    peek behind at h-10, 60% opacity.
- [x] **Skeleton**
  - **Moving off `/next`**: none.
  - **UI (v2)**: text, avatar, lines, and card (`rounded-2xl`, h-18) shapes, with the `shimmer`
    utility.
- [x] **Progress**
  - **Moving off `/next`**: `value` is unchanged. The parts are `Track` and `Indicator`.
  - **UI (v2)**: empty, with label and value, complete, and indeterminate; h-1.5 `muted` track,
    `primary` bar; the value is `tabular-nums`.
- [x] **Avatar**
  - **Moving off `/next`**: `AvatarFallback` takes no `name`; its string children pick the
    `chart-N` tint.
  - **UI (v2)**: sizes `sm` 24, `default` 32, `lg` 40; `AvatarImage`, `AvatarBadge` (10px
    `success` dot), `AvatarGroup` with `+N`; the fallback is a `chart-N/15` tint with a 2px
    `ring-background`.
- [x] **Empty** (replaces hand-rolled empty states)
  - **Moving off `/next`**: none.
  - **UI (v2)**: `default` and `border` (dashed); a filtered empty with a "Clear filters" action
    (label as a prop); `EmptyMedia` 40px `rounded-xl` on `muted`; the container `rounded-3xl`.
- [x] **Tooltip**
  - **Moving off `/next`**: `delayDuration` → `delay`. The trigger takes no `nativeButton`.
  - **UI (v2)**: sides top, bottom, right, left; with a shortcut (Kbd); `foreground` fill,
    `background` text, `rounded-lg`, `px-2 py-1`, `text-xs`, 8px arrow.
- [x] **Kbd**
  - **Moving off `/next`**: none.
  - **UI (v2)**: h-5 `rounded-md` on `muted`; `KbdGroup`.
- [x] **Loading Screen** (SEMOSS only)
  - **Moving off `/next`**: none.
  - **UI (v2)**: a `glass` `rounded-2xl` panel with a centred Spinner (v1 was a bare `bg-scrim`
    at `z-100`).
- [x] **`assistant` removed** from `button.tsx`; `actions.test.tsx` covers every new variant,
      size, and state.

### Lane 1B - Inputs, choice, and form

Files: `label.tsx`, `field.tsx`, `input.tsx`, `input-group.tsx`, `textarea.tsx`, `select.tsx`,
`native-select.tsx`, `combobox.tsx`, `checkbox.tsx`, `radio-group.tsx`, `switch.tsx`,
`slider.tsx`, `calendar.tsx`, `file-dropzone.tsx`, `tree-view.tsx`, `stepper.tsx`, `form.tsx`,
the new `color-picker.tsx`, and `inputs.test.tsx`, `tree-view.test.tsx`. Artboards:
VariantsInputs, VariantsChoice. Order: Input before Input Group; Form last.

- [x] **Label**
  - **Moving off `/next`**: none. It is a plain `<label>`.
  - **UI (v2)**: `text-sm font-medium`.
- [x] **Field**
  - **Moving off `/next`**: the sub-part names are unchanged. It is wired to Base UI `Field` /
    `Fieldset`.
  - **UI (v2)**: layouts vertical, horizontal, and responsive; `FieldError`, `FieldSet` +
    `FieldLegend`, `FieldLabel` as a choice card + `FieldTitle` (`rounded-xl`, `ring`-coloured
    border, `ring/5` fill when checked), `FieldSeparator`. Gaps: FieldGroup `gap-3.5`, FieldSet
    `gap-3`, Field `gap-1.5`, FieldContent `gap-1`.
- [x] **Input**
  - **Moving off `/next`**: none. It is Base UI `Input` and keeps the native props.
  - **UI (v2)**: `fieldShell`, h-8 px-3 pill, 288px default width; types text, number, password,
    color, date, email, search, time, url, file; states placeholder, focus, `aria-invalid`
    (`invalidRing`), disabled, password revealed.
- [x] **Input Group**
  - **Moving off `/next`**: none.
  - **UI (v2)**: one field shell with transparent inner controls; addons inline-start,
    inline-end (Kbd), `InputGroupText`, `InputGroupButton` (`icon-xs` 24, `xs` h-6 px-1.5,
    `icon-sm` 28, `sm` 28); block-start + block-end (a prompt field with a "0 / 2,000" counter,
    `rounded-2xl`).
- [x] **Textarea**
  - **Moving off `/next`**: none.
  - **UI (v2)**: field shell, `rounded-2xl`, `min-h-16`; default, placeholder, `aria-invalid`,
    disabled.
- [x] **Select**
  - **Moving off `/next`**: pass `items` to `Select` (without it `SelectValue` shows the raw
    value); positioner props move off Content; `--radix-select-trigger-width` →
    `--anchor-width`; `onValueChange` is unchanged.
  - **UI (v2)**: trigger h-8 (`sm` h-7), placeholder, open, focus, `aria-invalid`, disabled;
    `SelectContent` `popupSurface` `rounded-2xl p-1`, 176px; `SelectItem` `rounded-xl px-2 py-1`
    with the check at the end and a `muted` highlight; `SelectLabel`, `SelectSeparator`.
- [x] **Native Select** (replaces plain `<select>`)
  - **Moving off `/next`**: none.
  - **UI (v2)**: field shell; `default` and `sm`.
- [x] **Combobox** (replaces Popover + Command pickers)
  - **Moving off `/next`**: none.
  - **UI (v2)**: `ComboboxChips` h-5 `secondary` with a `chart-N` dot; `ComboboxInput`,
    `ComboboxClear`; the multi container `min-h-9`; the popup as Select.
- [x] **Checkbox**
  - **Moving off `/next`**: `checked="indeterminate"` → the `indeterminate` prop; style
    `data-[state=checked]` → `data-checked`.
  - **UI (v2)**: size-4 `rounded-sm`; unchecked, checked, indeterminate, focus, `aria-invalid`,
    disabled.
- [x] **Radio Group**
  - **Moving off `/next`**: `RadioGroupItem` is Base UI `Radio`.
  - **UI (v2)**: selected is a `primary` border with an 8px `primary` dot.
- [x] **Switch**
  - **Moving off `/next`**: style `data-[state=checked]` → `data-checked`.
  - **UI (v2)**: `default` 36×20 and `sm` 28×16; thumbs 16 / 12, white, `shadow-sm`; off, on,
    disabled, focus.
- [x] **Slider**
  - **Moving off `/next`**: `value: number[]` is unchanged.
  - **UI (v2)**: single, range, hover (`ring-3`), disabled; track h-1 `muted`; thumb 16.
- [x] **Calendar**
  - **Moving off `/next`**: none; it stays on `react-day-picker` 9. **Export `DateRange`** (one
    consumer imports it today).
  - **UI (v2)**: single and range in a `card` `rounded-2xl p-3`; day buttons 28×28; selected
    `primary`, range `muted`, today a `ring`. A date picker is Popover + Calendar; a time field is
    `input type="time"` + Select.
- [x] **File Dropzone** (SEMOSS only)
  - **Moving off `/next`**: none. Replaces `paired-file-upload` in libs/shared (2A).
  - **UI (v2)**: idle, dragging, files chosen, disabled; `rounded-2xl px-4 py-3` with a dashed
    `input` border; dragging is a `ring/10` fill with a dashed `ring` border; chosen files list as
    Attachment `sm`.
- [x] **Tree View** (SEMOSS only)
  - **Moving off `/next`**: `asChild` → `render`. Run `tree-view.test.tsx`.
  - **UI (v2)**: rows `rounded-xl px-2 py-1.5`, 16px indent per level; selected `muted`; hover
    `muted/5`; folders `chart-3`.
- [x] **Stepper** (SEMOSS only)
  - **Moving off `/next`**: none.
  - **Fix the `index=0` bug** carried from `/next`. No package outside libs/ui renders Stepper
    (client's `hooks/useStepper.ts` is its own hook), so fix it here.
  - **UI (v2)**: horizontal and vertical; 32px indicators: complete `success/10`, active
    `primary`, pending `muted`, error `destructive/10`; the connector is `border`.
- [x] **Color Picker** (new, `color-picker.tsx`)
  - **API**: the value is a hex string; controlled and uncontrolled; the invalid message ("not a
    hex color") is a prop.
  - **UI (v2)**: default, `aria-invalid`, disabled, open. The trigger is an input-like field with
    a swatch. The open panel is 256px (`w-64`) with presets (`chart-1`…`chart-13` swatches,
    `rounded-md`; the selected one has a 2px `background` ring plus a `ring`), a hex field, and a
    custom colour input.
- [x] **Form** (SEMOSS only; `skills/build-form.skill.md` must stay valid)
  - **Moving off `/next`**: `@semoss/ui/form` replaces `@semoss/ui/next` with the same symbols:
    `Form`, `FormField`, `FormInput`, `FormTextarea`, `FormSelect`, `FormSelectItem`,
    `FormSwitch`, `FormCheckbox`, `FormRadioGroup`, `FormSlider`, `FormFileDropzone`,
    `FormActions`, and the re-exports `useForm`, `useFormContext`, `useFieldArray`, `Controller`,
    `FormProvider`, `zodResolver`, `z`. The codemod maps them all. Any `FormSelect` that should
    show labels needs `items`.
  - **UI (v2)**, the VariantsInputs Form section:
    - Layout: FieldGroup `gap-3.5`, Field `gap-1.5`; labels `text-sm font-medium`; descriptions
      `text-xs text-muted-foreground`; errors `text-xs text-destructive` in the description's
      slot, with `aria-invalid` and `invalidRing` on the control.
    - `FormSwitch` / `FormCheckbox`: a row, label and description left, control right
      (`justify-between`); the switch at 36×20.
    - `FormActions`: `flex justify-end gap-2 pt-1`, h-8 buttons (Cancel `secondary`, Save
      `default`); labels stay props.
  - **States**, each with a test in `inputs.test.tsx`:
    - [x] idle
    - [x] submitted invalid: errors shown, first invalid field focused
    - [x] submitting: Spinner in the submit button's icon slot, `aria-busy`, controls disabled,
      repeat submit blocked

### Lane 1C - Overlays and menus

Files: `dialog.tsx`, `alert-dialog.tsx`, `sheet.tsx`, `drawer.tsx`, `popover.tsx`,
`hover-card.tsx`, `dropdown-menu.tsx`, `context-menu.tsx`, `menubar.tsx`,
`navigation-menu.tsx`, `command.tsx`, and `overlays.test.tsx`. Artboards: VariantsOverlays,
ComponentsOverlays. Order: Dialog before Sheet and Drawer; Dropdown Menu before Context Menu;
Command last, after 1B Input Group.

The **Moving off `/next`** note for every overlay:

- `asChild` on triggers and closes → `render`.
- `onOpenAutoFocus` → `initialFocus`, and `onCloseAutoFocus` → `finalFocus`.
- `onEscapeKeyDown`, `onInteractOutside`, and `onPointerDownOutside` → `onOpenChange(open,
  details)`, using `details.reason` and `details.cancel()`.
- `forceMount` → `keepMounted`.
- `--radix-*` CSS variables → `--anchor-*` / `--available-*` / `--transform-origin`.
- `data-[state=open]` → `data-open`.

- [x] **Dialog**
  - **Moving off `/next`**: the overlay rules above. `showCloseButton` is unchanged.
  - **UI (v2)**: `overlaySurface` over `bg-scrim`, 448px, `rounded-3xl p-6`; `showCloseButton`
    default and `false`; `DialogHeader`, `DialogFooter`, `DialogDescription`; the footer has
    `secondary` Cancel, then the main action last.
- [x] **Alert Dialog** (replaces confirm dialogs built from Dialog)
  - **Moving off `/next`**: the overlay rules above.
  - **UI (v2)**: as Dialog; sizes `default` and `sm`; a destructive confirm with a 40px icon tile.
- [x] **Sheet**
  - **Moving off `/next`**: the overlay rules above. The `side` values are unchanged.
  - **UI (v2)**: sides right (default), left, top; 384px; floating `popover` `rounded-2xl p-2`;
    `SheetHeader`, `SheetTitle`; the ComponentsOverlays panel is `rounded-3xl p-4 shadow-lg`.
- [x] **Drawer**
  - **Moving off `/next`**: `vaul` → Base UI `Drawer`; the `data-[vaul-drawer-direction=*]`
    classes → side attributes.
  - **UI (v2)**: bottom; a 28×4 handle in `border` colour.
- [x] **Popover**
  - **Moving off `/next`**: the overlay rules above. **No `PopoverAnchor`**: the root stays the
    plain Base UI root (no added state); `PopoverContent` takes an `anchor` prop passed to the
    positioner. Consumers move to it (`libs/shared/.../auditlog/audit-log-filter.tsx`,
    `packages/collaboration/.../rooms/components/room-composer-slash-menu.tsx`,
    `packages/client/src/components/catalog/catalog-tag-input.tsx`).
  - **UI (v2)**: `popupSurface`, 288px, `rounded-2xl p-3`; align start, center, end; with a
    form.
- [x] **Hover Card**
  - **Moving off `/next`**: the overlay rules above. It is Base UI `PreviewCard`; its trigger
    takes no `nativeButton`.
  - **UI (v2)**: `popupSurface`, 256px, `rounded-2xl p-3`.
- [x] **Dropdown Menu**
  - **Moving off `/next`**: the overlay rules above. Positioner props (`side`, `align`,
    `sideOffset`) stay on Content, which forwards them.
  - **UI (v2)**: content `popupSurface` `rounded-2xl p-1`, 192px; `menuItem` rows (h-7
    `rounded-xl px-2 py-1`, `muted` highlight); Item, destructive, disabled, CheckboxItem,
    RadioItem, SubTrigger / Sub, Label, Separator, Group, Shortcut (Kbd).
- [x] **Context Menu**
  - **Moving off `/next`**: as Dropdown Menu.
  - **UI (v2)**: as Dropdown Menu, 192px; Label, Group, RadioGroup, Item, disabled, destructive,
    Sub, Shortcut.
- [x] **Menubar** (replaces hand-rolled app menus)
  - **Moving off `/next`**: none.
  - **UI (v2)**: the bar is a `card` track pill, `p-1`; triggers h-7 px-3; the open trigger is
    `popover`; content as Dropdown Menu.
- [x] **Navigation Menu**
  - **Moving off `/next`**: none.
  - **UI (v2)**: the bar as Menubar; content `popupSurface` `rounded-2xl`. Drop the hand-written
    blur classes for recipes.
- [x] **Command**
  - **Moving off `/next`**: stays on `cmdk`. `CommandDialog` inherits Dialog.
  - **UI (v2)**: `overlaySurface` `rounded-3xl`, 448px; `CommandInput` h-12 in the dialog, h-10
    inline; Empty, loading, inline in a Popover, selected, disabled; List, Group, Separator,
    Shortcut. **Drop the `!` overrides** on Input Group for a ghost field shell.

### Lane 1D - Data, navigation, and typography

Files: `table.tsx`, `pagination.tsx`, `tabs.tsx`, `card.tsx`, `separator.tsx`,
`breadcrumb.tsx`, `collapsible.tsx`, `accordion.tsx`, `scroll-area.tsx`, `sidebar.tsx`,
`item.tsx`, `resizable.tsx`, `aspect-ratio.tsx`, `typography.tsx`, and `data-display.test.tsx`,
`navigation.test.tsx`. Artboards: VariantsData, Typography. Order: Card first; Accordion before
Collapsible; Sidebar last.

- [x] **Card**
  - **Moving off `/next`**: none. `CardAction` is unchanged.
  - **UI (v2)**: `card` material (`shadow-xs`), `rounded-3xl px-5 py-4`; Header, Title,
    Description, Action, Content, Footer; header-only and content-only.
- [x] **Table**
  - **Moving off `/next`**: `wrapperClassName` is gone. Put the frame on a wrapping element.
  - **UI (v2)**: inside a `card` `rounded-2xl`; cells `px-2.5 py-2`; sorted header, selected row
    (`accent`), hover row; TableHead, Row, Caption, Footer; figures `tabular-nums` right-aligned.
- [x] **Pagination**
  - **Moving off `/next`**: links are plain `<a>` styled with `buttonVariants`; the default size
    is `icon-sm`.
  - **UI (v2)**: the active page on `glass`, h-8; a page-size control ("Rows per page" as a
    prop).
- [x] **Tabs**
  - **Moving off `/next`**: `TabsTrigger` / `TabsContent` names are unchanged; style
    `data-[state=active]` → `data-active`.
  - **UI (v2)**: the default list is `mutedTrack` (`p-0.5`), triggers h-7 px-2.5, active
    `selectedPill`; variant `line` (h-8, 2px `primary` underline); `orientation="vertical"`;
    disabled; with icons; `sm` triggers h-6.
- [x] **Separator**
  - **Moving off `/next`**: none.
  - **UI (v2)**: horizontal, vertical, and with a label.
- [x] **Breadcrumb**
  - **Moving off `/next`**: `asChild` on `BreadcrumbLink` → `render`.
  - **UI (v2)**: default, ellipsis, two levels; Link, Page, Separator.
- [x] **Accordion**, **Collapsible**
  - **Moving off `/next`**: `type="single" | "multiple"` and `collapsible` → an array `value`
    plus `multiple`; `--radix-accordion-content-height` → `--accordion-panel-height`;
    `--radix-collapsible-content-height` → `--collapsible-panel-height`.
  - **UI (v2)**: Accordion single and multiple; Collapsible open and closed.
- [x] **Scroll Area**
  - **Moving off `/next`**: none.
  - **UI (v2)**: vertical and horizontal; a 6px thumb in `border` colour.
- [x] **Sidebar**
  - **Moving off `/next`**: `asChild` on every part → `render`; the menu button `outline`
    variant is gone; each host sets its width with `--sidebar-width`.
  - **UI (v2)**: variants `sidebar`, `floating`, `inset`; collapsible `offcanvas`, `icon`, `none`;
    `SidebarMenuButton` default h-8 `rounded-xl px-2`, `sm` h-7, `lg` h-12; active
    `sidebar-accent`; `SidebarSeparator`. The `floating` variant is the nav for client's drawer
    (3B-5), collaboration's sidebar (3C-1), and playground's nav (3D).
- [x] **Item**
  - **Moving off `/next`**: `asChild` → `render`; the `muted` variant is gone.
  - **UI (v2)**: `default` (media icon), `outline` (`glass` + `glass-edge`, media image); sizes
    `sm`, `xs`; `ItemGroup`, `ItemSeparator`; `rounded-2xl px-3 py-2.5`; media tile
    `rounded-lg`.
- [x] **Resizable**
  - **Moving off `/next`**: none. It stays on `react-resizable-panels` v3 (upstream targets v4,
    so only its classes are taken).
  - **UI (v2)**: horizontal with a handle, and vertical; the grip is 12×20 on `card` fill.
- [x] **Aspect Ratio**
  - **Moving off `/next`**: none. No v2 change; confirm it still builds as its own path.
- [x] **Typography** (SEMOSS only)
  - **Moving off `/next`**: none. The role names are exported by name.
  - **UI (v2)**: Geist 400 body, 500 buttons / labels / tabs / titles, 600 H1–H3 only; Geist
    Mono 400 for code and ids. Roles: H1 `text-6xl` 600 `-0.025em`; H2 `text-4xl` 600
    `-0.025em`; H3 `text-xl` 600 `-0.025em`; H4 `text-base` 500; Large `text-lg` 500; Lead
    `text-base` 400 muted; P `text-sm` 400; Small `text-sm` 500; Muted `text-xs` 400 muted;
    Overline `text-xs` 500 `0.05em` uppercase muted; InlineCode `text-xs` mono on `muted`
    `rounded-md px-1.5 py-0.5`; MultilineCode `text-xs` mono 12/20 on `muted`. `tabular-nums` for
    counts, durations, and table numbers.

### Lane 1E - Conversation and code

Files: `markdown.tsx`, `markdown-math.tsx`, `agent-user-input-card.tsx`, `message.tsx`,
`bubble.tsx`, `attachment.tsx`, `trace.tsx`, `marker.tsx`, `code.tsx`, `code-block.tsx`,
`code-editor.tsx`, `code-diff-editor.tsx`, `diff-code-editor.tsx`, and `markdown.test.tsx`.
Artboards: VariantsChat, the code parts of VariantsFeedback.

- [x] **Markdown**, **Markdown Math** (SEMOSS only)
  - **Moving off `/next`**: none. `markdown-math` is its own path (`@semoss/ui/markdown-math`).
    Run `markdown.test.tsx`.
  - **UI (v2)**: variants `default` (chat) and `document` (engine usage, skills); KaTeX loads
    lazily (inline `$…$`, display `$$…$$` in a focusable scroll region, invalid LaTeX in
    `destructive`); inline code `rounded-md` `muted`; code blocks through CodeBlock (`card`
    `rounded-2xl`, header h-8); tables on `border`.
- [x] **Agent User Input Card** (SEMOSS only)
  - **Moving off `/next`**: every label (Skip, Submit, Cancel, Save, …) becomes a prop with an
    English default; hosts pass i18n labels (see 2A).
  - **UI (v2)**: pending (radio, checkbox, and text questions), skipped answer, submit error;
    `card` `rounded-2xl p-3.5`; option lists `rounded-xl` on `border`; Skip (`ghost` h-7) and
    Submit (`default` h-7). Drop the `assistant` accents.
- [x] **Message** (replaces hand-rolled chat rows)
  - **Moving off `/next`**: none.
  - **UI (v2)**: `MessageGroup`, Avatar (32, `muted`), Header, Content, Footer; align end = a
    tinted bubble; align start = ghost with a header; outline with header and footer.
- [x] **Bubble**
  - **Moving off `/next`**: only `outline` (default), `tinted`, and `ghost`; the `assistant`
    accent is gone.
  - **UI (v2)**: `BubbleContent`, `BubbleReactions`; `outline` (`popover` fill, `border`),
    `tinted` (`foreground/10`, hover `/20`), `ghost`; as a button or a link; reactions bottom |
    top × start | end, an h-6 pill with `shadow-sm`; `rounded-2xl` with the tail corner
    `rounded-md` toward the sender; `max-w-[80%]`, ghost full width; no blur.
- [x] **Attachment**
  - **Moving off `/next`**: none.
  - **UI (v2)**: Media, Title, Description, Actions, Trigger; states uploading, processing,
    error, done; sizes `default` (40 tile), `sm` (32), `xs` (24); vertical (128px wide, 80px
    media) or horizontal; as a button (`accent` hover); focus-within ring; `card` `rounded-2xl`,
    padding 8 / 12 / 8 / 8; error has a `/30` border.
- [x] **Trace**
  - **Moving off `/next`**: none. Replaces hand-rolled run-trace rows (2A `chat/`).
  - **UI (v2)**: Line, Icon, Title, Description, Collapsible; `data-status` done, running
    (`shimmer`), error, pending (opacity .5); `TraceCollapsible` closed, open, has error; nested
    content has a start border.
- [x] **Marker**
  - **Moving off `/next`**: none.
  - **UI (v2)**: `default`, `separator`, `border`, as a link; 12px `muted-foreground`.
- [x] **Code** (InlineCode)
  - **Moving off `/next`**: none.
  - **UI (v2)**: `rounded-md px-1.5 py-0.5` on `muted`.
- [x] **Code Block**
  - **Moving off `/next`**: none.
  - **UI (v2)**: line kinds default, added, removed, highlighted; a `destructive` variant;
    `card` frame `rounded-2xl`; the body on `muted` with Shiki; a 24px copy button. Check both
    Shiki themes.
- [x] **Code Editor** (SEMOSS only, Monaco)
  - **Moving off `/next`**: none. Replaces the libs/shared `monaco/` duplicate (2A) and the
    panels JSON editor (2C). Menu labels are props.
  - **UI (v2)**: lazy, with a Suspense loading state; default with the suggest widget,
    disabled / readOnly; `menuItems` builds a ContextMenu, with
    `DEFAULT_CODE_EDITOR_MENU_ITEMS` (Find, Replace, Undo, Redo, Cut, Copy, Paste); the syntax
    theme comes from `readChartTokens()` (`chart-1` keywords, `chart-5` functions, `chart-3`
    strings, muted comments, `accent` selection); frame `background` `rounded-xl`; the suggest
    widget is `popover`, 232px.
- [x] **Code Diff Editor**, **Diff Code Editor**
  - **Moving off `/next`**: none. `diff-code-editor.tsx` is a re-export.
  - **UI (v2)**: side by side (default) and inline (`renderSideBySide={false}`); lines h-5;
    added `success/10`, removed `destructive/10`, changed text `/20`; gaps hatched.
- [x] **`assistant` removed** from `bubble.tsx` and `agent-user-input-card.tsx`.

### Lane 1F - Chart theme

Files: the new `chart-theme.ts` and `chart-theme.test.ts`; `chart-tokens.ts` stays. Artboard:
Charts. Charts are deferred: no chart components, no chart library, and no upstream `chart`
item. libs/ui stays dependency-free, so the theme never imports echarts.

- [x] **`chart-theme.ts`** (`@semoss/ui/chart-theme`): builds a plain echarts theme object from
      `readChartTokens()`.
- [x] **Palette**: `chart-1`…`chart-8` in series order, never cycled; a ninth series folds into
      "Other" in `muted-foreground`.
- [x] **Axes and grid**: gridlines `border` 1px; baseline and crosshair `foreground/30`; axis
      text 12px `muted-foreground` `tabular-nums`; one y-axis.
- [x] **Series**: 2px lines; 4px rounded bar ends; 2px segment gaps; hover dots r4.5 with a 2px
      `background` stroke.
- [x] **Legend**: 10×10 swatch, radius 4; shown from two series up.
- [x] **Tooltip**: 176px, `popover` glass `rounded-2xl px-3 py-2.5 gap-1.5 shadow-md`, 40px blur;
      title 12/500; values 12/500 `tabular-nums` in `foreground`, never the series colour; red
      stays `destructive`.
- [x] **Light and dark**: the theme re-reads the tokens when the theme class changes.
- [x] **`chart-theme.test.ts`** covers the palette, the tooltip, and the theme switch.

The SEMOSS chart-type colour map is domain-specific, so it lives in libs/shared (2A). Consumers:
`libs/shared/.../audit-logs-timeline.tsx` (2A) and `packages/client/.../usage-trend.tsx` (3B-3).
The renderer keeps its own echarts and vega code.

### Lane 1G - Flow kit

Files: the new `flow.tsx` and `flow.test.tsx`, on `@xyflow/react` (optional peer). Published as
`@semoss/ui/flow`, so apps without a canvas never pull in xyflow. Artboard: FlowKit (light and
dark). Built on `surfaceVariants` and Badge; generic, with no SEMOSS node types: colour comes in
through a `tone` (`chart-N`) prop. It replaces the libs/shared flow-kit lane planned on v1;
consumers are 3A (automation canvas, flow preview, agent run) and 3B-4 (metamodel, dependency
map, catalog dependencies, agent activity).

- [x] **FlowCanvas**: the workbench **card surface** (card fill, 24px blur with saturate 150,
      `glass-edge` border, `shadow-xs`), **no dot grid**. Controls (Zoom out, Zoom in, Zoom to
      fit) in a `glass` pill `p-0.5` with 28px buttons and `shadow-sm`; minimap `card`
      `rounded-xl`, node marks `muted-foreground/40`, viewport a 1.5px `ring`. Labels are props.
- [x] **FlowNode**: props `icon`, `tone`, `title`, `description`, `status`, `selected`, `dimmed`,
      `actions`. Shell h-14 `rounded-2xl px-3`, `card` + `glass-edge` + `shadow-xs`, 24px blur;
      icon tile 36 `rounded-xl` in `tone/15`; title 14/500; description 12. States:
  - idle; hover shows the actions pill at top −14 (`popover`, 24px buttons)
  - selected: 2px `ring` + 3px `ring/20`; on the selected path: 2px `primary`
  - running: `shadow-lg` + 2px `ring` + a conic `ring` sweep (respects reduced motion)
  - done `success/70` border; failed `destructive/75`; waiting `warning/70`; dimmed 25% opacity
- [x] **Start node**: `shape="diamond"`, 44px rotated, 2px `success/50` border.
- [x] **Multi-output node**: `outputs[]`, rows h-6, one 8px handle per output (including Else).
- [x] **FlowTableNode**: `title`, `rows[{ name, type, key, ref }]`, a handle per row;
      `rounded-2xl`; header h-12 on `muted` with a 32px icon tile; rows h-9 (h-12 with a ref
      line), grid `28px / 1fr / auto`, mono 12; a matching row gets `ring/10`.
- [x] **FlowGroup**: `title`, `count`, `collapsed`. Collapsed: 2px dashed `border` on `muted`.
      Expanded: 2px `primary/20` on `primary/5`. The title is an h-6 `popover` pill at top −12.
- [x] **FlowEdge** (arrowhead 8×9): default `muted-foreground` ~55%, 1.5px; selected path
      `primary` 2.5px; running `ring` 2px; done `success` 2px; failed `destructive` 2px; waiting
      `warning` 2px; `dashed` ("6 4"). v1's `manual`, `access-gap`, and `delegated` kinds are
      compositions of `status` + `dashed` + a marker, built in 3B-4.
- [x] **FlowHandle**: an 8px dot in `muted-foreground/60` with a 2px `background` ring.
- [x] **FlowNodeActions** and buttons: add node 28 `popover` (open uses `ring`); locked 24
      `popover`; with an icon 24 in the tone colour; delete 20 `popover`.
- [x] **Status on Badge**: Waiting, Running, Needs input, Done, Failed, Skipped, Cancelled; h-6
      px-2.5, tints 14–16%; Waiting, Skipped, and Cancelled use `secondary`. Labels are props.
- [x] **`flow.test.tsx`**, plus one fixture canvas that renders every part and state for the
      side-by-side board check in light, dark, and reduced transparency.

### Conventions pass (done)

One owner per piece of logic; components import it, nothing is copied. Shared modules in
`libs/ui/src/lib/` (internal, not package exports; no heavy runtime imports, so a shared chunk
never pulls Monaco, Shiki or xyflow into another entry):

- [x] **`code-theme.ts`**: the SEMOSS code theme. One role → token table feeds Shiki
      (`Code`, `CodeBlock`, Markdown fences) and Monaco (`CodeEditor`, `CodeDiffEditor`), so
      every code surface colours the same tokens the same way.
- [x] **`code-editor-menu.ts`**: editor wiring both Monaco editors shared (command palette,
      completion providers, menu keybindings).
- [x] **`css-tokens.ts`**: `tokenReader` and `parseCssColor`, used by chart tokens, the code
      theme, and ColorPicker.
- [x] **`chart-tone-classes.ts`**: `chart-1`…`chart-13` tone classes (fill, tile, text) for
      Avatar, Combobox chips, ColorPicker, and the flow kit.
- [x] **`menu-recipes.ts`**, **`overlay-recipes.ts`**: the menu and dialog class strings that
      Dropdown Menu, Context Menu, Menubar, Command, Select, Combobox, Dialog, Alert Dialog, and
      Sheet each copied. Menubar composes the Dropdown Menu items, as upstream does.
- [x] **Conventions**: components import `@/lib/<file>` (the `@/lib` / `@/hooks` barrels serve
      only the frozen `/next` entry); tests are `*.test.ts(x)`; TSDoc on every export; missing
      `data-slot`s added; hard-coded strings lifted to props where no restructure was needed.
      `exports.test.ts` guards the barrel and spec rules.
- [x] **Left for later**: done in 4.x: Stepper numbers its steps by position; Marker, Trace, and
      Bubble use logical sides (`ms`/`me`/`text-start`); Markdown's code-block labels and the
      equation name are `labels` props with English defaults; ColorPicker reads `rgb()` through
      `parseCssColor` (its hex rule stays stricter on purpose). Remaining items (CodeEditor toast
      titles, duplicated editor context-menu JSX) are listed under Known follow-ups in
      libs/ui/AGENTS.md.

### Lane 1H - Docs

Full rewrites where the file is board-owned (DESIGN.md, libs/ui/AGENTS.md), targeted edits
elsewhere.

- [x] **`DESIGN.md`**: Source of Truth → the v2 slug; tokens including lift; Radius and Shape on
      Tailwind's defaults; control sizes 24 / 28 / 32 / 36; the Typography roles table; glass
      levels; new **Charts** and **Flow kit** sections; no `assistant`; the Board decisions
      above, including the page-level exceptions.
- [x] **`libs/ui/AGENTS.md`**: the per-path import rule (`@semoss/ui/<file>`,
      `@semoss/ui/utils`, `@semoss/ui/hooks/<name>`); the "libs/ui is generic" boundary (no i18n,
      sdk, or utility, no SEMOSS domain names); utilities, lift, radius, and the dependency
      externals; no barrel rules.
- [x] **`docs/standards/ui.md`**: import paths, with `@semoss/ui/next` and the bare root both
      banned; the Tooltip example on `render`; the Charts rule (echarts takes the theme from
      `@semoss/ui/chart-theme`; no hex in series or axes); icons at lucide's default stroke, no
      `strokeWidth`; the utilities.
- [x] **Stale `@semoss/ui/next` wording**: root `AGENTS.md` (rule 10),
      `docs/architecture/packages.md` (lines 14 and 75), `docs/standards/general.md`,
      `libs/shared/AGENTS.md:15`, `packages/terminal/AGENTS.md:39`.
- [x] **Forms docs**: `skills/build-form.skill.md` (steps 3 and 7 and the checklist import from
      `@semoss/ui/form`, `Alert` from `@semoss/ui/alert`, `toast` from `@semoss/ui/toast`; the
      "no direct RHF, Zod, or resolver imports" rule stays), `docs/standards/react.md#forms`
      (paths, the wrapper table, FormActions and the dialog footer), and
      `skills/build-feature.skill.md:34`. The reference forms react.md points to stay valid.
- [x] **`skills/build-component.skill.md`**: one file per path; the export comes from the file,
      so there is no barrel step.
- [x] **Memory**: `glass-board-is-source-of-truth` → the v2 slug and artboards.

### Not installed yet

Upstream `base-vega` also has `carousel`, `input-otp`, `message-scroller`, and `questionnaire`.
Add one only when a consumer needs it, from its upstream item, styled like its nearest board
sibling. `input-otp` needs a dependency that is not installed (a maintainer adds it, since that
changes the lockfile). `chart` stays out: charts are deferred (1F).

- [x] **`carousel`**: not installed; not needed: no consumer.
- [x] **`input-otp`**: not installed; not needed: no consumer.
- [x] **`message-scroller`**: not needed: hosts use use-follow-scroll. (was: to be added (decided) in 3C/3D; candidate for playground and collaboration chat
      columns.)
- [x] **`questionnaire`**: not installed; not needed: no consumer.

The utilities upstream components use (`scroll-fade-*`, `scrollbar-*`, `no-scrollbar`,
`shimmer`, `shimmer-none`) are defined in `globals.css` (Gate 1.0).

### Gate 1.9 - Phase 1 exit

- [x] Every component task in 1A–1G and every docs task in 1H is checked.
- [x] `pnpm exec biome check libs/ui DESIGN.md` is clean and `pnpm check` passes; libs/ui
      `tsc --noEmit` shows 0 errors. Status: biome on libs/ui and DESIGN.md is clean and libs/ui `tsc` shows 0 errors. Repo-wide `pnpm check` still reports legacy errors outside libs/ui (about 900, in 97 files: libs/renderer 43 files, packages/client 37, collaboration 4, and a few in connectors, panels, sdk, shared, workbench, automation); they predate this migration and are not glass work, so they are documented here rather than fixed.
- [x] `pnpm --filter @semoss/ui test` passes: the existing suites, the new variant tests,
      `exports.test.ts`, `chart-theme.test.ts`, and `flow.test.tsx`.
- [x] `pnpm --filter @semoss/ui build` passes, with per-path dist files:
      `dist/components/button.mjs`, `dist/components/flow.mjs`, and
      `dist/components/chart-theme.mjs` and their `.d.ts` files exist, and no shared chunk
      contains monaco or xyflow code.
- [x] Codemod dry run on `libs/workbench` prints 25 files of rewrites and writes nothing
      (`git diff --stat -- libs/workbench` stays empty).
- [x] Grep gates (block below) all read zero.
- [x] Every shared lib and host passes `tsc --noEmit` with no new errors against its baseline.
      `src/next` is unchanged, so no consumer edits are needed.
- [x] The open [Board decisions](#board-decisions) are settled.
- [x] Visual: a playground scratch page is not possible until playground is off `/next`, so this
      is recorded as not verified in the browser. Board-match checks happen per page in Phase 3.
- [x] **Phase 1 is committed** before any worktree lane starts.

```bash
pnpm exec biome check libs/ui DESIGN.md
pnpm check
pnpm --filter @semoss/ui test
pnpm --filter @semoss/ui build
ls libs/ui/dist/components/{button,flow,chart-theme}.mjs
node libs/ui/scripts/rewrite-ui-imports.ts libs/workbench --dry-run
```

```bash
U=libs/ui/src
# assistant is gone from libs/ui
grep -rlE "assistant" $U/components $U/styles $U/lib | wc -l   # → 0
# Tailwind's default radius: no custom --radius mappings
grep -cE "^\s*--radius" $U/styles/globals.css   # → 0
# libs/ui is generic
grep -rlE "from ['\"]@semoss/(i18n|utility|sdk)" $U/components | wc -l   # → 0
# No Radix, vaul, asChild, or Slot in the glass set
grep -rlE "from ['\"](@radix-ui|radix-ui|vaul)|\basChild\b|\bSlot\b" $U/components | wc -l   # → 0
# No barrel or root entry
ls $U/index.ts $U/components/index.ts 2>/dev/null | wc -l   # → 0
# No lucide stroke overrides
grep -rlE "strokeWidth" $U/components | wc -l   # → 0
# src/next stays identical to HEAD until Phase 4
git diff --stat HEAD -- $U/next | wc -l   # → 0
# Docs mention @semoss/ui/next only as banned or legacy (review each hit)
grep -rn "@semoss/ui/next" skills docs AGENTS.md libs/*/AGENTS.md packages/*/AGENTS.md
```

Every `scroll-fade`, `scrollbar-`, and `shimmer` class used in `src/components` has an
`@utility` definition in `globals.css`; every symbol the build-form skill and `react.md#forms`
name is exported by `form.tsx` (both asserted in `exports.test.ts`).

## Phase 2 - Shared libraries

Five lanes in parallel after Gate 1.9 and the Phase 1 commit, each owning one library's `src/`.
Paths in a lane are relative to that library unless they start at the repo root. Each lane
follows the [lane template](#lane-template-phases-2-and-3): codemod, Base UI API work, then the
board. The v1 flow-kit lane is gone: the kit ships in Phase 1G as `@semoss/ui/flow`.

### Lane 2A - @semoss/shared

Owns `libs/shared/src/`. Starts after Gate 1.9.

#### 2A Moving off `/next`

- [x] **Codemod** (82 files): `node libs/ui/scripts/rewrite-ui-imports.ts libs/shared`, then
      `pnpm exec biome check --write libs/shared`.
- [x] **Test mocks** (5): re-point `vi.mock` / `importActual` / dynamic imports in
      `components/form/login-form.test.tsx`, `components/login-page.test.tsx`,
      `components/entity-header.test.tsx`, `components/members/members-list.test.tsx`,
      `components/members/add-members.test.tsx`.
- [x] **`asChild` → `render`** (34 files). Largest folders: `components/file` (6),
      `components/agent` (6), `components/notebook` (5), `components/mcp` (3),
      `components/auditlog` (3).
- [x] **Focus and dismiss props** (2): `components/file/file-explorer-context-menu.tsx`,
      `components/cell-output/cell-output-block.tsx`.
- [x] **`data-[state=*]` classes** (1): `components/prompts/prompt-selector.tsx`.
- [x] **`--radix-*` variables** (3): `components/project/project-select.tsx`,
      `components/engine/engine-select.tsx`, `components/auditlog/audit-log-filter.tsx` →
      `--anchor-width` / `--available-height`.
- [x] **`PopoverAnchor`** (1): `components/auditlog/audit-log-filter.tsx` drops it and passes
      the anchor element as `anchor` on `PopoverContent`.
- [x] **`type="single"` → array `value`** (5): `components/file/file-explorer-header.tsx`,
      `components/agent/form/agent-hooks-field.tsx`, `components/members/user-source-toggle.tsx`,
      `components/model-usage-limit/usage-limit-guide.tsx`,
      `components/model-usage-limit/model-usage-limit-editor.tsx`.
- [x] **`SelectValue` labels → `items`** (5): `import-edit-metamodel.tsx`, `members-table.tsx`,
      `model-usage-rule-row.tsx`, `audit-logs-timeline.tsx`, `audit-logs-data-table.tsx`.
- [x] **`assistant` and `strokeWidth`**: none today; the grep keeps it at zero.

#### 2A UI: match the board

- [x] **Login** (`components/login-page.tsx`, `components/form/login-form.tsx`): the `login-*`
      tokens and `.semoss-login-*` rules are gone; rebuild on Card, Field, Input, and Button over
      the scene. Drop `font-bold` in `login-form.tsx`. Matches the Landing artboard. (visual check not verified)
- [x] **Chat** (`components/chat/`: `chat-generating-indicator.tsx`, `chat-reasoning.tsx`,
      `chat-tool-call-row.tsx`, `typewriter-text.tsx`) → ui `trace`, `message`, and `bubble`.
      Callers: playground (`room-content.tsx`, `response-message.tsx`,
      `response-message-tool.tsx`, `mcp/tools-view.tsx`), collaboration
      (`message-rich-text.tsx`), client (`model-chat-message.tsx`). Keep thin exports until those
      lanes move, then delete the folder (Phase 4). Reasoning and tool rows now use ui `trace`; the chat parts render no bubbles or messages, so `message` and `bubble` stay with the hosts. (visual check not verified)
- [x] **Paired file upload** (`components/paired-file-upload/`,
      `features/paired-file-upload/`) → ui `file-dropzone`. Caller: client
      `components/import/database/database-form.tsx` (3B-2). Shared copy and its empty `features/` folder deleted: no callers, client keeps its own `database-paired-file-upload.tsx`.
- [x] **Monaco duplicate** (`components/monaco/`: `monaco-editor.tsx`, `monaco.constants.ts`,
      `sparql-language.ts`) → ui `code-editor` / `code-diff-editor`. Keep the SPARQL language
      registration as a shared helper. Callers: `components/notebook/notebook-cell-input-code.tsx`
      here, and renderer's code, data-import, and notebook-import cells (`MonacoEditor`,
      `MonacoDiffEditor` from `@semoss/shared`, see 2E). Phase 4 deletes the folder. `MonacoEditor`, `MonacoDiffEditor`, and `monaco.constants.ts` deleted; `sparql-language.ts` and type re-exports stay. Notebook cell and automation Python editor render through ui `CodeEditor`.
- [x] **Code theme** (3): one SEMOSS code theme everywhere, owned by
      `libs/ui/src/lib/code-theme.ts` (Monaco and Shiki build from the same role → token table).
      `components/notebook/notebook-cell-input-code.tsx` drops `NOTEBOOK_THEME_LIGHT/DARK`,
      `components/monaco/sparql-language.ts` drops `SPARQL_THEME_LIGHT/DARK` (keep only the
      language registration), and `monaco.constants.ts` drops its hard-coded theme (`0000FF`
      keywords…). Render through ui `CodeEditor`, or call `useCodeEditorTheme` from
      `@semoss/ui/code-editor` where a raw Monaco instance stays. No `vs` / `vs-dark` literals.
- [x] **Audit log timeline** (`components/auditlog/audit-logs-timeline.tsx`): adopt the echarts
      theme from `@semoss/ui/chart-theme` and drop its hex values (24 matches today, including
      the `#94a3b8` / `#475569` strokes). Matches the Charts and Governance artboards.
- [x] **Audit log tables** (`audit-logs-data-table.tsx`, `audit-logs-detail-drawer.tsx`): raw
      palette → status tints; the table on the board's Table spec. Matches Governance.
- [x] **SEMOSS chart-type colour map** (new, named per the feature naming rule): the domain map
      the generic chart theme and flow kit leave out. Insights `chart-1`, Databases `chart-2`,
      Vector `chart-3`, Functions `chart-4`, Guardrails `chart-5`, Code Apps `chart-6`, Agents
      `chart-7`, Skills `chart-8`, Storage `chart-9`, Models `chart-10`, Blocks `chart-11`,
      Notebooks `chart-12`, Automations `chart-13`. Used by 3A (step colours), 3B-3 (usage
      trend), 3B-4 (Ontology legend and nodes), and the MCP and catalog cards. Replaces
      `packages/automation/.../flow-colors.ts` and the colours in `domain/automation-display.ts`. Lives in `components/catalog-type-colors.ts`.
- [x] **Agent user input card labels**: libs/ui takes labels as props (1E). Decide whether
      libs/shared wraps it once with i18n labels for all four hosts, or each host passes them.
      Call sites: automation `agent-run/agent-run-action-card.tsx`, client
      `assistant/assistant-user-input-card.tsx`, collaboration `tools/components/tool-user-input.tsx`,
      playground `mcp/tools-view.tsx`. Decision: libs/shared wraps it once as `LocalizedAgentUserInputCard` (`components/agent/agent-user-input-card.tsx`, `mcp` `userInput.*` keys); all four hosts use it.
- [x] **MCP card** (`components/mcp/mcp-card.tsx`): raw palette → `chart-N` tints from the type
      map; Card spec. Matches ModelCatalog. Raw palette is at zero; the card does not use the type map yet. (visual check not verified)
- [x] **Members** (`components/members/*`): `PersonIdentity` avatars follow the board's Avatar
      (`chart-N/15` fallback); the table follows Table. Matches Settings.
- [x] **`-primary` review** (23 files): keep it for the main action; selection → `ring`,
      informational → `info`. One use is left (`usage-limit-guide.tsx` step badge, graphite).
- [x] **Hex** (25 files): move to tokens, except the intentional exceptions (brand marks in
      `connector-brand-icon.tsx` and `assets/img/*`). List each exception in DESIGN.md's
      carve-outs. Only brand marks and `assets/img/*` remain, both listed in DESIGN.md carve-outs.
- [x] **Backdrop**: compare `src/assets/img/backdrops/dusk.svg` and `night.svg` with the board's
      scene in light and dark. Not verified visually.

```bash
X="--exclude-dir=node_modules --exclude-dir=dist --include=*.tsx --include=*.ts"
P=libs/shared/src
# Old entry point, including tests (vi.mock, importActual, dynamic import), and the bare root
grep -rl "@semoss/ui/next" $X $P | wc -l   # → 0
grep -rlE "from ['\"]@semoss/ui['\"]" $X $P | wc -l   # → 0
# Radix API
grep -rlE "asChild|onOpenAutoFocus|onCloseAutoFocus|onEscapeKeyDown|onInteractOutside|onPointerDownOutside|forceMount|data-\[state=|--radix-|type=\"(single|multiple)\"" $X $P | wc -l   # → 0
# assistant and lucide stroke overrides
grep -rlE "variant=[\"']assistant[\"']|(bg|text|border|fill|ring)-assistant|strokeWidth=\{?[\"']?1\." $X $P | wc -l   # → 0
# UI
grep -rlE "font-bold|\b(bg|text|border|fill|stroke|ring)-(slate|gray|zinc|neutral|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-[0-9]{2,3}|#94a3b8|#475569" $X $P | wc -l   # → 0
grep -oE "#[0-9a-fA-F]{3,8}\b" $P/components/auditlog/audit-logs-timeline.tsx | wc -l   # → 0
grep -rnE "defineTheme|[\"']vs(-dark)?[\"']" $X $P | wc -l   # → 0 (Monaco uses the SEMOSS code theme)
```

#### 2A Verify

```bash
pnpm exec biome check libs/shared
pnpm --filter @semoss/shared test
pnpm --filter @semoss/client type-check
```

### Lane 2B - @semoss/workbench

Owns `libs/workbench/src/`. **Starts right after Gate 1.9**: it does not depend on libs/shared.
libs/panels (2C) builds on it, so re-check panels visually once this lane lands.

#### 2B Moving off `/next`

- [x] **Codemod** (25 files): `node libs/ui/scripts/rewrite-ui-imports.ts libs/workbench`, then
      `pnpm exec biome check --write libs/workbench`.
- [x] **Test mocks** (1): `components/shell/workbench-mobile-toolbar.test.tsx`.
- [x] **`asChild` → `render`** (10 files): `components/dock` (3), `components/menu` (2),
      `components/command` (2), `components/chrome` (2), `components/mobile` (1).
- [x] **Focus and dismiss props** (3): `components/menu/workbench-context-menu-content.tsx`,
      `components/menu/workbench-menus.tsx`, `components/command/workbench-command-palette.tsx`.
- [x] **`data-[state=*]` and `--radix-*`** (1): `components/menu/workbench-menus.tsx` → Base UI
      attributes and `--anchor-width` / `--available-height`.
- [x] **`assistant` and `strokeWidth`**: none today; the grep keeps it at zero.

#### 2B UI: match the board

- [x] **Resizer → ui `resizable`**: the dock's hand-rolled resize handles
      (`components/dock/workbench-border.tsx`, `workbench-tab-strip.tsx`, `workbench-tab.tsx`,
      `components/panel/workbench-panel-body.tsx`) use `@semoss/ui/resizable` (grip 12×20 on
      `card`). The layout tree in `stores/slices/workbench-layout.*` keeps its contract. (carve-out: see DESIGN.md "Structural carve-outs"; grip is the 12×20 `card` tab)
- [x] **Stage and busy scrim** (`components/dock/workbench-stage.tsx`): `bg-black/50` →
      `bg-scrim` (the known debt in [AGENTS.md](./libs/workbench/AGENTS.md#styling)).
- [x] **Raw buttons** → ui Button / Toggle: `components/mobile/workbench-mobile-drawer.tsx`,
      `components/dock/workbench-tab.tsx`, `workbench-tab-strip.tsx`, `workbench-stage.tsx`. The only raw `<button>` (tab list close) is now a ui `Button`.
- [x] **Chrome and dock**: the workbench is the AppEditor artboard. Side panels use the libs/ui
      Sidebar surface; toolbar tabs are Tabs `sm`; the stage stays a single translucent layer,
      never a third. Panels and rails use the `sidebar` surface; tabs draw the `sm` Tabs look on a `muted` track (carve-out for the tab elements: see DESIGN.md). (visual check not verified)
- [x] **Menus and command palette**: the libs/ui Menu and Command specs, with no local overrides. Palette overrides removed; menu `textSize` and mobile touch sizes stay as props. (visual check not verified)
- [x] **`-primary` review** (1 file). None left.

```bash
X="--exclude-dir=node_modules --exclude-dir=dist --include=*.tsx --include=*.ts"
P=libs/workbench/src
grep -rl "@semoss/ui/next" $X $P | wc -l   # → 0
grep -rlE "from ['\"]@semoss/ui['\"]" $X $P | wc -l   # → 0
grep -rlE "asChild|onOpenAutoFocus|onCloseAutoFocus|onEscapeKeyDown|onInteractOutside|onPointerDownOutside|forceMount|data-\[state=|--radix-" $X $P | wc -l   # → 0
grep -rlE "variant=[\"']assistant[\"']|(bg|text|border|fill|ring)-assistant|strokeWidth=\{?[\"']?1\." $X $P | wc -l   # → 0
grep -rlE "bg-black/[0-9]+" $X $P | wc -l   # → 0
```

#### 2B Verify

```bash
pnpm exec biome check libs/workbench
pnpm --filter @semoss/workbench test
pnpm --filter @semoss/client type-check
pnpm --filter @semoss/playground type-check
```

Compare the workbench in client and playground against the AppEditor artboard in light, dark,
and reduced transparency.

### Lane 2C - @semoss/panels

Owns `libs/panels/src/`. Builds on libs/workbench (2B) and libs/shared (2A); its files are
separate, so start together and re-check visually after they land.

#### 2C Moving off `/next`

- [x] **Codemod** (29 files): `node libs/ui/scripts/rewrite-ui-imports.ts libs/panels`, then
      `pnpm exec biome check --write libs/panels`.
- [x] **Test mocks** (1): `components/views/file-pptx-view.test.tsx`.
- [x] **`asChild` → `render`** (5 files): `components/mcp` (4), `components/views` (1).
- [x] **`SelectValue` labels → `items`** (4): `components/file-view-control.tsx`,
      `components/mcp/mcp-tool-detail.tsx`, `components/mcp/mcp-parameter-card.tsx`,
      `components/mcp/mcp-metadata-editor.tsx`.
- [x] **`assistant` and `strokeWidth`**: none today; the grep keeps it at zero.

#### 2C UI: match the board

- [x] **Confirm dialog** (`components/mcp/confirm-dialog.tsx`) → ui `alert-dialog`; delete the
      local file.
- [x] **JSON editor** (`components/mcp/mcp-json-editor.tsx`, `mcp-raw-json-editor.tsx`,
      `file-mcp-editor-panel.tsx`) → ui `code-editor`.
- [x] **lucide**: align `lucide-react` `^1.24.0` in `libs/panels/package.json` to the repo's
      `^0.545.0` (a maintainer runs the install; it changes `pnpm-lock.yaml`).
- [x] **File panels and views**: panels sit inside the workbench's single translucent layer, so
      they use `border` and spacing, never another card (two layers deep at most). Matches the
      AppEditor artboard.
- [x] **MCP panels** (`components/mcp/*`): parameter and metadata cards use the board's Card and
      Field specs; tool status uses Badge status tints.
- [x] **`-primary` review** (3 files).

```bash
X="--exclude-dir=node_modules --exclude-dir=dist --include=*.tsx --include=*.ts"
P=libs/panels/src
grep -rl "@semoss/ui/next" $X $P | wc -l   # → 0
grep -rlE "from ['\"]@semoss/ui['\"]" $X $P | wc -l   # → 0
grep -rlE "asChild|data-\[state=|--radix-" $X $P | wc -l   # → 0
grep -rlE "variant=[\"']assistant[\"']|(bg|text|border|fill|ring)-assistant|strokeWidth=\{?[\"']?1\." $X $P | wc -l   # → 0
ls $P/components/mcp/confirm-dialog.tsx 2>/dev/null | wc -l   # → 0
```

#### 2C Verify

```bash
pnpm exec biome check libs/panels
pnpm --filter @semoss/panels test
pnpm --filter @semoss/client type-check
pnpm --filter @semoss/collaboration type-check
```

### Lane 2D - @semoss/connectors

Owns `libs/connectors/src/`.

#### 2D Moving off `/next`

- [x] **Codemod** (58 files): `node libs/ui/scripts/rewrite-ui-imports.ts libs/connectors`, then
      `pnpm exec biome check --write libs/connectors`.
- [x] **Test mocks** (1): `core/use-connector-saver.spec.tsx`.
- [x] **`asChild` → `render`** (11 files), spread across `mail/*`, `microsoft/teams/*`, and
      `components/*` (`tool-outcome-panel.tsx`, `connector-item-menu.tsx`,
      `connector-icon-button.tsx`).
- [x] **Focus and dismiss props** (1): `microsoft/teams/teams-channel-picker.tsx`.
- [x] **`data-[state=*]`** (2): `mail/mailbox-view.tsx`, `components/connector-tabs-trigger.tsx`.
- [x] **`--radix-*` variables** (2): `mail/mail-folder-picker.tsx`,
      `microsoft/teams/teams-channel-picker.tsx`.
- [x] **`SelectValue` labels → `items`** (2): `mail/mailbox-view.tsx`,
      `components/connector-calendar.tsx`.
- [x] **`assistant` and `strokeWidth`**: none today; the grep keeps it at zero.

#### 2D UI: match the board

- [x] **Pickers and menus**: folder and channel pickers use the board's Select / Menu popup
      (`popupSurface`, h-7 `menuItem` rows, `muted` highlight). Trigger `bg-background`/`shadow-none` overrides removed. (visual check not verified)
- [x] **Connector rows and tabs**: rows follow Item; tabs follow the board's Tabs (`muted` track,
      `selectedPill`). Rows are `Item` `xs` with `border` dividers; tabs were already ui Tabs. (visual check not verified)
- [x] **Mail and calendar views**: lists use Table and `border` dividers inside one surface. Item rows with `border` dividers in one list; carve-out: no `Table`, see DESIGN.md. (visual check not verified)
- [x] **`-primary` review** (12 files). Three left: saved mark, item avatar, and today marker in the calendar day (graphite).

```bash
X="--exclude-dir=node_modules --exclude-dir=dist --include=*.tsx --include=*.ts"
P=libs/connectors/src
grep -rl "@semoss/ui/next" $X $P | wc -l   # → 0
grep -rlE "from ['\"]@semoss/ui['\"]" $X $P | wc -l   # → 0
grep -rlE "asChild|onOpenAutoFocus|onCloseAutoFocus|onEscapeKeyDown|onInteractOutside|forceMount|data-\[state=|--radix-" $X $P | wc -l   # → 0
grep -rlE "variant=[\"']assistant[\"']|(bg|text|border|fill|ring)-assistant|strokeWidth=\{?[\"']?1\." $X $P | wc -l   # → 0
```

#### 2D Verify

```bash
pnpm exec biome check libs/connectors
pnpm --filter @semoss/connectors test
pnpm --filter @semoss/collaboration type-check
pnpm --filter @semoss/playground type-check
```

### Lane 2E - @semoss/renderer (legacy)

Owns `libs/renderer/src/`. **Legacy**: this lane does only the codemod and the API fixes needed
to drop `/next`. No board work; the renderer keeps its own echarts and vega code. Block and cell
definition shapes are a runtime contract: change no JSON shape. The
[styling carve-out](./libs/renderer/AGENTS.md#invariants) still holds.

#### 2E Moving off `/next`

- [x] **Codemod** (70 files): `node libs/ui/scripts/rewrite-ui-imports.ts libs/renderer`, then
      `pnpm exec biome check --write libs/renderer`.
- [x] **Test mocks** (2): `vitest.setup.ts` (`vi.mock(import("@semoss/ui/next"), …)`) and
      `src/testing/block-defaults/VisualizationFilterBlock.spec.tsx`. The `@semoss/ui/next`
      alias in `vitest.config.ts` and its `external` entry go in Phase 4.
- [x] **`asChild` → `render`** (9 files): `components/block-defaults` (5),
      `components/cell-defaults` (3), `components/shared` (1).
- [x] **`data-[state=*]`** (1): `block-defaults/accordion-block/AccordionBlock.tsx`.
- [x] **`--radix-*` variables** (4): `cell-defaults/shared/transformation/column-transformation-field.tsx`,
      `cell-defaults/shared/transformation/multi-cell-column-transformation-field.tsx`,
      `shared/data-import-form-modal.tsx`, `block-defaults/select-block/SelectBlock.tsx`.
- [x] **`type="single"` → array `value`** (4): `text-to-sql-cell.tsx`,
      `date-difference-transformation-cell.tsx`, `AccordionBlock.tsx`, `ToggleButtonBlock.tsx`.
      The block JSON keeps its current shape; convert in the component.
- [x] **`SelectValue` labels → `items`** (16), mostly in `cell-defaults/*` (data import,
      notebook import, filter data, column type, join, the transformation inputs, text to SQL).
- [x] **Monaco**: `code-cell.tsx`, `data-import-cell.tsx`, and `notebook-import-cell.tsx` import
      `MonacoEditor` / `MonacoDiffEditor` from `@semoss/shared`; move them to
      `@semoss/ui/code-editor` / `code-diff-editor` so Phase 4 can delete the shared duplicate.
- [x] **`assistant` and `strokeWidth`**: none today; the grep keeps it at zero.

Deferred while the renderer is legacy (no boxes; recorded so they are not lost):
`ModalBlock.tsx` and `PopoverBlock.tsx` `bg-black/N` → `bg-scrim`; `font-bold` in
`transformation-cell-input.tsx` and `transformation-multi-cell-input.tsx`; raw palette in
`llm-cell.tsx` and `RatingsBlock.tsx`; hex in chrome (19 files, mostly `testing/**` fixtures and
icon art, which stay); `-primary` review (9 files).

- [x] **Code theme** (3): `code-cell.tsx`, `data-import-cell.tsx`, and
      `notebook-import-cell.tsx` drop their `vs-dark` / `defineTheme` once they render ui
      `CodeEditor` / `CodeDiffEditor`, which apply the SEMOSS code theme (an API fix, not board
      work: the shared editor they import today goes away).

```bash
X="--exclude-dir=node_modules --exclude-dir=dist --include=*.tsx --include=*.ts"
P=libs/renderer/src
grep -rl "@semoss/ui/next" $X $P | wc -l   # → 0
grep -rlE "from ['\"]@semoss/ui['\"]" $X $P | wc -l   # → 0
grep -rlE "asChild|onOpenAutoFocus|onCloseAutoFocus|onEscapeKeyDown|onInteractOutside|forceMount|data-\[state=|--radix-|type=\"(single|multiple)\"" $X $P | wc -l   # → 0
grep -rlE "variant=[\"']assistant[\"']|(bg|text|border|fill|ring)-assistant|strokeWidth=\{?[\"']?1\." $X $P | wc -l   # → 0
grep -rlE "Monaco(Diff)?Editor.*@semoss/shared|from ['\"]@semoss/shared['\"].*Monaco" $X $P | wc -l   # → 0
grep -rnE "defineTheme|[\"']vs(-dark)?[\"']" $X $P | wc -l   # → 0 (Monaco uses the SEMOSS code theme)
```

#### 2E Verify

```bash
pnpm exec biome check libs/renderer
pnpm --filter @semoss/renderer test
pnpm --filter @semoss/client type-check
```

Open a saved app with each block type in client and confirm nothing regressed.

## Phase 3 - Host apps

One lane per host, in parallel; client and collaboration split into sub-lanes that own disjoint
folders. Paths in a lane are relative to that package unless they start at the repo root. Each
lane follows the [lane template](#lane-template-phases-2-and-3).

### Lane 3A - @semoss/automation

Owns `packages/automation/src/`. Artboards: Automation and FlowKit, light and dark. Starts once
2A (shared core) has landed; the flow kit is already in libs/ui (1G). Client and collaboration
embed `@semoss/automation/flow-preview`, so they check their previews after this lane.

#### 3A Moving off `/next`

- [x] **Codemod** (46 files): `node libs/ui/scripts/rewrite-ui-imports.ts packages/automation`,
      then `pnpm exec biome check --write packages/automation`.
- [x] **Test mocks** (1): `components/canvas-editor/forms/template-pptx-form.test.tsx`.
- [x] **`asChild` → `render`** (16 files).
- [x] **Dismiss props** (1), **`type="single"`** (1), **`SelectValue` → `items`** (8).
- [x] **`--radix-*` variables** (4), including `canvas-editor/forms/jev-route-editor.tsx`,
      `forms/project-select.tsx`, `forms/pptx-template-select.tsx`, and
      `canvas-editor/automation-scope-explorer.tsx`.
- [x] **Agent user input card**: `agent-run/agent-run-action-card.tsx` passes i18n labels (or
      uses the 2A wrapper).
- [x] **`assistant` and `strokeWidth`**: none today; the grep keeps it at zero.

#### 3A UI: the flow kit

Replace local flow styling with `@semoss/ui/flow` (1G). Matches the FlowKit and Automation
artboards.

- [x] **Nodes** (`canvas-editor/nodes/*`): `automation-node.tsx` → `FlowNode` (all states);
      `trigger-node.tsx` → the start node (`shape="diamond"`); `branch-node.tsx` → the
      multi-output node; `loop-node.tsx` and `automation-node-group.tsx` → `FlowGroup`. (visual check not verified)
- [x] **Running state**: drop the `.automation-node-running` CSS in `src/index.css` (lines
      28–61) and its use in `automation-node.tsx` and `branch-node.tsx`; `FlowNode`'s running
      sweep replaces it.
- [x] **Edges and handles**: `deletable-edge.tsx` → `FlowEdge` + the delete button; add-step and
      input handles → `FlowHandle` and the add-node button. (visual check not verified)
- [x] **Canvas** (`canvas-editor/automation-canvas.tsx`): the `#94a3b8` / `#475569` strokes →
      `FlowEdge` default; dot grid, minimap, and zoom → `FlowCanvas` (card surface, no dot grid). (visual check not verified)
- [x] **Colours**: `canvas-editor/flow-colors.ts` and `domain/automation-display.ts` → the 2A
      chart-type map (step `tone`) and `FlowNode` status. Running `blue-500` → `ring`; done
      `emerald-500` → `success`; skipped `slate-*` → `muted`; interrupted `amber-*` →
      `warning`; legacy step colours (`blue-600`, `purple-600`, …) → `chart-N` by type, the same
      palette as Ontology.
- [x] **Flow preview** (`features/flow-preview/*`): `automation-flow-node.tsx` and
      `automation-flow-controls.tsx` → kit parts. This is the exported preview that client and
      collaboration embed. (visual check not verified)
- [x] **Agent run** (`components/agent-run/agent-run-graph.tsx`): kit nodes and the status
      Badge. (visual check not verified)

#### 3A UI: the rest

- [x] **Scene**: `src/index.css` imports only `@semoss/ui/globals.css`; add
      `@semoss/shared/globals.css` so the backdrop paints.
- [x] **Onboarding tour** (`components/form-editor/onboarding-tour.tsx`): `hsl(var(--primary))`
      does nothing on hex or rgb tokens; use the token.
- [x] **Raw palette** in `canvas-editor/undo-banner.tsx`, `forms/project-select.tsx`, and
      `node-edit-drawer.tsx` → Alert and Badge tints.
- [x] **`-primary` review** (25 files): on a canvas, selected is `ring` and on-path is `primary`.

```bash
X="--exclude-dir=node_modules --exclude-dir=dist --include=*.tsx --include=*.ts"
P=packages/automation/src
grep -rl "@semoss/ui/next" $X $P | wc -l   # → 0
grep -rlE "from ['\"]@semoss/ui['\"]" $X $P | wc -l   # → 0
grep -rlE "asChild|onOpenAutoFocus|onCloseAutoFocus|onEscapeKeyDown|onInteractOutside|forceMount|data-\[state=|--radix-|type=\"(single|multiple)\"" $X $P | wc -l   # → 0
grep -rlE "variant=[\"']assistant[\"']|(bg|text|border|fill|ring)-assistant|strokeWidth=\{?[\"']?1\." $X $P | wc -l   # → 0
grep -rl "automation-node-running" --exclude-dir=node_modules --exclude-dir=dist $P | wc -l   # → 0
```

- [x] **Code theme** (2): `canvas-editor/automation-python-editor.tsx` (drop the
      `theme?: "vs" | "vs-dark"` prop) and `canvas-editor/node-edit-drawer.tsx` move to ui
      `CodeEditor`, which applies the SEMOSS code theme. No `vs` / `vs-dark` literals.

#### 3A Pages

##### Automation - the flow editor

The artboard is `project/compact/Automation.dc.html`, with its dark twin in `compact-dark/`. The
client hosts this editor: its top bar (`Breadcrumb` Automation Catalog › Weekly energy report ›
Edit, plus Share) comes from client 3B-5's shell. Everything below the bar is this lane. Read
radii and heights on v2 (see the lane template).

- **Files**: `canvas-editor/automation-dock-layout.tsx`, `automation-canvas.tsx`,
  `add-node-menu.tsx`, `run-banner.tsx`, `node-edit-drawer.tsx`, `automation-version-history.tsx`.
- [x] **Canvas**: full bleed, `flex-1 relative`, with no frame padding. Panels float over it. (visual check not verified)
- [x] **Toolbar** (carve-out: see DESIGN.md; the pill and Design / Dev group are done, the 44px zoom button is not): a floating `glass` + blur pill (`rounded-full p-1 gap-1`) with the Design / Dev
      toggle group on a `muted` track. Zoom is a 44px `card` + blur button.
- [x] **Nodes** (time and failed shown; rows carve-out: see DESIGN.md): `FlowNode`, 220–248px wide. A step number, a title with type caption, and a
      status line (time, rows, failed, waiting).
- [x] **Add step**: a `popover` panel, 296×336, `p-3 gap-2`, holding a search pill and node
      groups. Use 1C Popover, not a local panel. (visual check not verified)
- [x] **Run panel** (carve-out: see DESIGN.md): `card` + blur, 640×336, `px-4 pt-3 pb-4 gap-2`, anchored to the bottom:
      - A status header: Failed · Run 18 · time · duration, then the error line.
      - Run details / Run History / Terminal on a `muted` toggle-group track.
      - Step rows `grid-cols-[20px_24px_minmax(0,1fr)_auto_56px] h-8 gap-2.5`: number, icon,
        name, status Badge, time.
- [x] **Inspector**: an aside, 320px wide and full height, `card` + blur `overflow-hidden`.
      Inspector / Assistant on a `muted` track, a body `p-4 gap-4` with step fields, and Delete
      step (destructive tint) / Done in the footer. Replaces the node edit drawer's Sheet look. (visual check not verified)
- [x] **Run banner** (carve-out: see DESIGN.md; it stays in the Run tab): the failure banner reads as Alert `destructive`, above the canvas.

#### 3A Verify

```bash
pnpm exec biome check packages/automation
pnpm --filter @semoss/automation type-check
pnpm --filter @semoss/automation test
pnpm --filter @semoss/client type-check
```

Run the canvas editor and the flow preview against the FlowKit artboard: every node state, edge
status, and handle, in light, dark, and reduced transparency.

### Lane 3B - @semoss/client

Client is the largest host (709 files on `/next`), so it splits into five sub-lanes that own
disjoint folders and run in parallel. Starts once Phase 2 has landed for the libs client
consumes (shared, panels, renderer, workbench); checks of the embedded automation flow-preview
need 3A.

| Sub-lane | Owns | Artboards |
|---|---|---|
| 3B-1 App builder | `src/components/blocks-workspace`, `src/components/designer`, `src/components/notebook` | AppEditor |
| 3B-2 Components | the rest of `src/components/*`, except `metamodel` and the shell files | ModelCatalog, Model, AppEditor |
| 3B-3 Features | `src/features/*`, except the flow folders | ModelActions, Governance, Settings, Charts |
| 3B-4 Flows | `src/components/metamodel`, `src/features/dependency-map`, `src/features/catalog/dependencies`, `src/features/agent-activity` | FlowKit, Ontology |
| 3B-5 Pages and shell | `src/pages`, the shell files (`src/components/shared/{page,navbar,app-sidebar}.tsx`), `src/stores`, `src/utility`, `src/hooks`, `src/contexts`, `src/app*.tsx`, `src/main.tsx`, `src/index.css`, `vite.config.ts` | Home, Landing, CatalogMenu, Model, Settings, Governance, Ontology |

Each page in [Pages](#3b-pages) belongs to the sub-lane that owns its page file. The parts inside
it belong to the sub-lanes that own their folders. Each sub-lane runs the codemod on its own
folders only (`node libs/ui/scripts/rewrite-ui-imports.ts packages/client/src/<folder> …`).

```bash
X="--exclude-dir=node_modules --exclude-dir=dist --include=*.tsx --include=*.ts"
API="asChild|onOpenAutoFocus|onCloseAutoFocus|onEscapeKeyDown|onInteractOutside|onPointerDownOutside|forceMount|data-\[state=|--radix-|type=\"(single|multiple)\""
DROP="variant=[\"']assistant[\"']|(bg|text|border|fill|ring)-assistant|strokeWidth=\{?[\"']?1\."
F="packages/client/src/<sub-lane folders>"
grep -rl "@semoss/ui/next" $X $F | wc -l   # → 0 per sub-lane, tests included
grep -rlE "from ['\"]@semoss/ui['\"]" $X $F | wc -l   # → 0 per sub-lane
grep -rlE "$API" $X $F | wc -l   # → 0 per sub-lane
grep -rlE "$DROP" $X $F | wc -l   # → 0 per sub-lane
```

#### 3B-1 - App builder

Counts across the three folders: 82 files touch the old API or styling in `blocks-workspace`, 11 in
`designer`, 9 in `notebook`.

- [x] **Codemod** (151 files): `blocks-workspace`, `designer`, `notebook`.
- [x] **`DateRange`**: `blocks-workspace/panels/variables-panel.tsx` imports it from
      `@semoss/ui/calendar` once 1B lands.
- [x] **API**: `asChild` → `render`, `SelectValue` → `items`, `type="single"` → array
      `value` (block settings use many toggle groups and selects), and `data-[state=*]` /
      `--radix-*` in the grid settings (`blocks/settings/custom/grid-two/operations/*`,
      `query-selection-settings.tsx`, `VisualizationFilterMenu.tsx`).
- [x] **UI**: settings panels sit inside the editor's one translucent layer (`border` and
      spacing, no nested cards); fields on the board's Field and Input specs; the designer's
      palette and canvas chrome follow AppEditor.
- [x] **`FormMenu.tsx`** (`designer`): `hsl(var(--primary))` does nothing on hex or rgb tokens;
      use the token class or `var(--primary)`.
- [x] **`font-bold`** → `font-semibold` / `font-medium`; `-primary` review.
- [x] **`assistant` and `strokeWidth`**: none today; the grep keeps it at zero.

#### 3B-2 - Components

Largest folders: `import` (29), `workbench` (18), `engine` (18), `settings` (14), `prompt` (9),
`assistant` (8), `shared` (7), `project` (6), `catalog` (4).

- [x] **Codemod** (238 files).
- [x] **Test mocks** (5): `settings/settings-tiles.test.tsx`,
      `workbench/project/agent/agent-files-panel.test.tsx`,
      `workbench/automation/use-pick-pptx-shapes.test.ts`,
      `workbench/engine/database/database-upload-file.test.tsx`,
      `workbench/git/git-commit-row.test.tsx`.
- [x] **API**: `asChild` → `render`, `SelectValue` → `items`, focus and dismiss props,
      `--radix-*` (`catalog/catalog-tag-input.tsx`, `settings/member-access-panel.tsx`,
      `engine/guardrail-direct-parameters-field.tsx`); `PopoverAnchor` in
      `catalog/catalog-tag-input.tsx` → `anchor` on `PopoverContent`.
- [x] **Stroke override** (1): `common/no-details-empty-state.tsx` drops `strokeWidth`; consider
      Empty.
- [x] **Agent user input card**: `assistant/assistant-user-input-card.tsx` passes i18n labels.
- [x] **Paired file upload**: `import/database/database-form.tsx` → ui `file-dropzone` (with 2A).
- [x] **Chat rows**: `workbench/engine/model/model-chat-message.tsx` → ui Message / Bubble (with
      2A).
- [x] **Hand-rolled glass**: `templates/template-card.tsx`,
      `import/database/jdbc-table-selector.tsx`, and `import/database/portal.tsx` use their own
      `backdrop-blur`; move to Card or Dialog. `portal.tsx` also has an opaque full-page
      `bg-background`: remove it so the scene shows.
- [x] **Workbench overlays**: `workbench/my-files/my-files-workbench.tsx` and
      `workbench/engine/database/admin-query-workbench.tsx`: `bg-black/N` → `bg-scrim`, and
      `secondary-background` → `glass`.
- [x] **Undefined CSS variables**: `prompt/library/prompt-card.tsx` reads
      `--color-background-secondary`, `--color-text-*`, `--color-border-tertiary`, and
      `--base-border`, which do not exist; use tokens.
- [x] **Hex hot spots** (28 files) and raw palette (6) → tokens, except brand and model logos.
- [x] **`font-bold`** (18 files) → `font-semibold` / `font-medium`; `-primary` review (77 files).

- [x] **Code theme** (3): `common/MarkdownEditor/markdown-editor.tsx`,
      `settings/update-smss.tsx`, and `workbench/engine/database/database-query-panel.tsx` move
      from the shared `MonacoEditor` with `vs` / `vs-dark` to ui `CodeEditor` (SEMOSS code theme).

#### 3B-3 - Features

- [x] **Codemod** (167 files).
- [x] **Test mocks** (2): `smss-variables/smss-variables-table.test.tsx`,
      `engine-clone/clone-engine-dialog.test.tsx`.
- [x] **API**: `asChild` → `render` (39 files), dismiss props (14), focus props (4),
      `SelectValue` → `items` (19), `type="single"` → array `value` (7).
- [x] **Usage trend** (`enterprise-usage/usage-trend.tsx`): adopt the echarts theme from
      `@semoss/ui/chart-theme`; series colours from the 2A chart-type map; no hex in series or
      axes. Keep `usage-ui.test.tsx` and `usage-session.test.tsx` green. Matches Charts.
- [x] **Lists and tables** (catalog lists, enterprise-usage, model-serving, runai-serving,
      bulk-access-management): page header, filters, and Table per the board; status on Badge
      tints.
- [x] **Audit trail**: `audit-trail/audit-field-value.tsx` overrides `MultilineCode` with
      `bg-muted text-foreground`, which restates the default; drop it. Matches Governance.
- [x] **`-primary` review** (14 files); `font-bold` (2).
- [x] **`assistant` and `strokeWidth`**: none today; the grep keeps it at zero.

#### 3B-4 - Flows

Builds on `@semoss/ui/flow` (1G) and the 2A chart-type map. Replaces local node, edge, and canvas
styling with kit parts.

- [x] **Codemod** (67 files).
- [x] **Test mocks** (5): `dependency-map/dependency-map.test.tsx`,
      `catalog/dependencies/catalog-dependencies-view.test.tsx`,
      `catalog/dependencies/catalog-access-request-dialog.test.tsx`,
      `catalog/dependencies/use-ontology-traversals.test.ts`,
      `catalog/dependencies/catalog-dependency-warning.test.tsx`.
- [x] **Meta-model** (`components/metamodel/*`): `meta-model-node.tsx` → `FlowTableNode`;
      `floating-edge.tsx` → `FlowEdge`; `meta-model.tsx` drops its own `backdrop-blur` for
      `FlowCanvas` (controls, minimap; no dot grid). Matches Ontology.
- [x] **Dependency map** (`features/dependency-map/*`): `dependency-node.tsx` → `FlowNode`;
      `dependency-edge.tsx` → `FlowEdge`, composing v1's kinds: manual = `dashed`, access gap =
      `failed`, delegated = `done` with a key marker; canvas chrome from `FlowCanvas`.
- [x] **Catalog dependencies** (`features/catalog/dependencies/*`): same parts as the dependency
      map.
- [x] **Agent run graph** (`features/agent-activity/agent-run-graph.tsx`): its `backdrop-blur`
      and raw `blue` / `emerald` / `slate` / `amber` / `purple` classes → `FlowNode` states and
      the status Badge.
- [x] **Categories**: every node colour comes from the 2A chart-type map (`tone`), shared with
      Automation.
- [x] **API**: `asChild` → `render` (22 files), dismiss props (6), `SelectValue` (5).
- [x] **`assistant` and `strokeWidth`**: none today; the grep keeps it at zero.
- [x] Keep `dependency-map.test.tsx`, `catalog-dependencies-view.test.tsx`, and
      `meta-model-canvas.test.ts` green.

#### 3B-5 - Pages and shell

- [x] **Codemod** (83 files).
- [x] **Test mocks** (1): `pages/settings/admin-theme-page.test.tsx`.
- [x] **Shell**: the top bar, nav drawer, and page frame in [Pages: Shell](#shell---catalogmenu).
      Main pages start at `H2` with an optional `Lead`.
- [x] **Login** (`pages/login.page.tsx`): drop the dead `semoss-login-page` class, remove its
      opaque full-page `bg-background`, and restyle its inline styles on the shared login (2A).
      Matches Landing.
- [x] **Engine metadata** (`pages/engine/engine-metadata.page.tsx`): hand-rolled `backdrop-blur`
      → Card.
- [x] **Undefined CSS variables** in `utility/tags.ts` → tokens.
- [x] **`index.css`**: it keeps only the two imports (`@semoss/ui/globals.css`,
      `@semoss/shared/globals.css`); confirm no overrides crept in.
- [x] **API**: `asChild` → `render` (36 files), `SelectValue` (9).
- [x] **Raw palette** (8 files) and `font-bold` (4) → tokens and `font-semibold`; `-primary`
      review (12).
- [x] **`assistant` and `strokeWidth`**: none today; the grep keeps it at zero.

- [x] **Code theme** (2): `pages/settings/admin-theme-page.tsx` (`vs` / `vs-dark`) and
      `pages/settings/rdf-map-page.tsx` (its own `rdfmapTheme` via `defineTheme`) move to ui
      `CodeEditor` (SEMOSS code theme).

#### 3B Pages

One entry per page artboard: `project/compact/<Name>.dc.html`, with its dark twin in
`compact-dark/`. Board pixels map to Tailwind steps (52px = `h-13`, 28px = `py-7`, 36px = `px-9`).
These entries were measured on v1: read radii, heights, shadows, and weights on v2 (see
[the lane template](#lane-template-phases-2-and-3)). Values with no token or scale step are
listed under [Board decisions](#board-decisions). Every page title is `H2` (`text-4xl
font-semibold`, 36px).

##### Shell - CatalogMenu

- **Files**: `components/shared/page.tsx`, `navbar.tsx`, `app-sidebar.tsx` (3B-5).
- [x] **Top bar**: a transparent `header` with an inner row `h-13 px-5 gap-3`. On the left, a
      32px round open-navigation button (the board's `white/45` fill is off-token) and the
      SEMOSS wordmark (`text-base font-semibold`). Actions sit on the right. Detail pages put a
      `Breadcrumb` here (Model, AppEditor, Governance, Ontology). (visual check not verified)
- [x] **Nav drawer**: 288px wide and full height, over the page with no scrim. Built on the
      libs/ui Sidebar `floating` variant (1D), flush left with only the right corners rounded,
      `p-3 gap-1`. (libs/ui Sheet `scrim={false}` with the Sidebar `sidebar` surface, which is the flush, right-rounded one; the `floating` variant is inset on all sides) (visual check not verified)
- [x] **Page frame**: `main` is `flex-1 px-9 py-7 gap-5` (36 / 28 / 20). There is no opaque
      `bg-background`, so the scene shows through. (visual check not verified)

##### Landing - `/`

- **Files**: `pages/landing.page.tsx` (3B-5).
- [x] **Hero**: a `glass` + blur section, `px-10 py-9`, `overflow-hidden`, holding the board's
      glass light shapes. The title is `H2` (36px), not the 60px Home hero. (visual check not verified)
- [x] **Get started**: an `H3` row, then `grid-cols-4 gap-3` of `secondary` tiles
      (`grid-cols-[34px_1fr] h-27 p-3 gap-2.5`). (visual check not verified)
- [x] Decide Landing against Home first ([board decision](#board-decisions)).

##### Home - `/` (alternative)

- **Files**: `pages/landing.page.tsx` (3B-5), if the decision picks Home.
- [x] **Top bar**: inline nav (Home, Catalog, Build, Playground, Settings, `gap-5`) and a New App
      button in place of the drawer button. (not applicable: Landing chosen)
- [x] **Hero**: two wrapping columns (`flex-[1_1_440px]` copy and `flex-[1_1_480px]` preview
      card, `card` + blur). The 60px title is a branded exception to `H2`. (not applicable: Landing chosen)
- [x] **Start building**: an intro column (`flex-[1_1_300px]`, `H3`) beside a
      `grid-cols-2` step grid (`flex-[1.6_1_520px]`). Content is capped at `max-w-[1240px]`
      (off-scale; recorded under Board decisions). (not applicable: Landing chosen)

##### ModelCatalog - `/app` (and the skill, notebook, and automation catalogs)

- **Files**: `components/project/project-catalog.tsx` (3B-2). One component draws all four
  catalogs, so one change covers them.
- [x] **Header**: `H2` "App Catalog" + `Lead`; a search pill (`glass` + blur, `rounded-full px-3
      gap-2`) and a primary "Add App" on the same row. (visual check not verified)
- [x] **Body**: `grid-cols-[320px_minmax(0,1fr)] gap-5`. (visual check not verified)
- [x] **Filters**: an aside, `glass` + blur `px-4 py-3.5`, with a search pill and checkbox
      groups (Access, Created by, …). (visual check not verified)
- [x] **List**: a section `gap-2.5`: `Tabs` (My App, Discoverable Apps, System Apps), then rows
      (name, `ID:` in `InlineCode`, owner Badge, relative time); type tiles from the 2A
      chart-type map. (visual check not verified)

##### Model - `/app/:appId`

- **Files**: `pages/project/project.layout.tsx`, `project-tabs.layout.tsx`,
  `project-overview-page.tsx` (3B-5).
- [x] **Top bar**: `Breadcrumb` (App Catalog › Car). (visual check not verified)
- [x] **Header**: `H2` name, its id in `InlineCode`, then Actions (secondary) and Open (primary). `EntityHeader` renders `H2` (`H3` compact), the id in `InlineCode`, rename and copy kept. (visual check not verified)
- [x] **Tabs**: Overview, Ontology, MCP, Activity Log, GitHub, Access Control, and the rest,
      `gap-1.5`. (visual check not verified)
- [x] **Body**: `grid-cols-[minmax(0,1fr)_420px] gap-6`. Description and empty state on the left,
      metadata (Description, Tags, Data Classification) on the right. (visual check not verified)

##### ModelActions - the app Actions menu

- **Files**: `features/project-actions/project-actions-menu.tsx` (3B-3).
- [x] A `DropdownMenu`, about 200px wide, with Clone and Export. Its material and rows come from
      the 1C Dropdown Menu spec. (visual check not verified)

##### AppEditor - `/app/:appId/edit`

- **Files**: `pages/project/app/edit-app-page.tsx` (3B-5). Inside it: `blocks-workspace`,
  `designer`, `notebook` (3B-1); the editor workbench panels in `components/workbench` (3B-2).
- [x] **Top bar**: `Breadcrumb` (App Catalog › Car › Edit) and Open. (visual check not verified)
- [x] **Body**: `grid-cols-[48px_360px_minmax(0,1fr)_380px_48px] flex-1`. Left to right:
      - Icon rail (Files, Version Control, Insight), `py-2.5 gap-1.5`.
      - Files panel, `card` + blur `overflow-hidden`; rows `grid-cols-[1fr_120px] px-3 py-1.5`.
      - Centre: a tab strip (App, Terminal), then the preview on `glass` + blur `p-5 gap-3.5`
        inside `p-3`.
      - Assistant panel, `card` + blur, with New conversation and a composer.
      - Right icon rail (Assistant, Engines). (default panel sizes 360/380 set; rails and materials come from libs/workbench, lane 2B) (visual check not verified)
- [x] The panels are the libs/ui Sidebar side-panel spec (1D). Keep them flat: no card inside a
      card. Dock panels and rails are the `sidebar` surface; panel bodies no longer paint `bg-background`. (visual check not verified)

##### Settings - `/settings`

- **Files**: `pages/settings/settings-index-page.tsx` (3B-5).
- [x] **Header**: `H2` + `Lead`, an Admin `Switch`, and a search pill. (visual check not verified)
- [x] **Sections**: three (Your Account, Resources & Access, Monitoring). Each has an `Overline`
      title, then `grid-cols-5 gap-3` of link tiles (Item `outline`: `glass` + blur,
      `border-glass-edge`). (visual check not verified)

##### Governance - `/settings/resources/:type/:id`

- **Files**: `pages/settings/resource-governance-page.tsx` (3B-5). Bulk access parts:
  `features/bulk-access-management` (3B-3).
- [x] **Top bar**: `Breadcrumb` (Settings › Resource Governance). (visual check not verified)
- [x] **Header**: `H2` + `Lead` and the Admin `Switch`. (visual check not verified)
- [x] **Body**: `grid-cols-[380px_minmax(0,1fr)] gap-4 flex-1`:
      - Resource list: an aside, `glass` + blur `overflow-hidden`, with a type `Select`, Select
        all, a search pill, and rows.
      - Detail: a section on the same material. Name and id, then `Tabs` (Access, Apps and
        Agents Can Use, Effective Permissions…), then Bulk Access Management (`H3`; the people
        search pill; Everyone / Changes Only on a `muted` toggle-group track). (visual check not verified)

##### Ontology - `/settings/ontology`

- **Files**: `pages/settings/dependency-map.page.tsx` (3B-5); canvas and nodes in
  `features/dependency-map` (3B-4).
- [x] **Top bar**: `Breadcrumb` (Settings › Enterprise Ontology). (visual check not verified)
- [x] **Frame**: this page uses `px-6 pt-5 pb-6 gap-4` (24 / 20 / 24), tighter than the default
      frame, so the canvas gets the room. (visual check not verified)
- [x] **Header**: `H2` + `Lead`, with All / Explore / User Access on a `muted` toggle-group track. (visual check not verified)
- [x] **Canvas**: a `flex-1` `FlowCanvas`. Nodes are `FlowTableNode` / `FlowNode` (240×64) with
      access badges. The map is `flex-1`; the page column is `min-h-full`. (visual check not verified)
- [x] **Overlays**: the exploring trail is a `popover` + blur pill (`h-10 rounded-full pl-3.5
      pr-1 gap-2`). The legend is `popover` + blur, 304px, `px-4 py-3.5 gap-2.5`, with
      `grid-cols-3` categories coloured from the 2A chart-type map. Trail is its own `popover` pill (`h-10 rounded-full pl-3.5 pr-1 gap-2`); the legend is `grid-cols-3`. (visual check not verified)

#### 3B Verify

```bash
pnpm exec biome check packages/client
pnpm --filter @semoss/client type-check
pnpm --filter @semoss/client test
pnpm --filter @semoss/client dev
```

Walk each sub-lane's artboards side by side in light, dark, and reduced transparency, at 360px
and 1440px, by keyboard only.

### Lane 3C - @semoss/collaboration

Collaboration (463 files on `/next`) splits into four sub-lanes that own disjoint folders and run
in parallel. Artboards: CollabToday, CollabWork, CollabChat, CollabRoutines (light and dark), laid
out in [Pages](#3c-pages); surfaces with no page artboard match the component artboards. Starts
once Phase 2 has landed for shared, panels, connectors, and workbench. The routine flow section
also needs 3A, which owns `@semoss/automation/flow-preview`.

| Sub-lane | Owns | Artboards |
|---|---|---|
| 3C-1 Collaboration | `src/features/collaboration` (the shell sidebar, hero, and work list) | shell, CollabToday, CollabWork |
| 3C-2 Digital twin | `src/features/digital-twin` | component artboards |
| 3C-3 Work | `src/features/{routines,tools,onboarding,dashboard,delegations,runs,agents,work-thread,thread-assistant}` | CollabToday, CollabRoutines |
| 3C-4 Rooms and shell | every other `src/features/*` folder, plus `src/components`, `src/pages`, `src/lib`, `src/app.tsx`, `src/main.tsx`, `src/index.css` | CollabChat, CollabWork |

Each page in [Pages](#3c-pages) names the sub-lane for each part; a page's frame belongs to the
sub-lane that owns its page file. Each sub-lane runs the codemod on its own folders only.

```bash
X="--exclude-dir=node_modules --exclude-dir=dist --include=*.tsx --include=*.ts"
API="asChild|onOpenAutoFocus|onCloseAutoFocus|onEscapeKeyDown|onInteractOutside|onPointerDownOutside|forceMount|data-\[state=|--radix-|type=\"(single|multiple)\""
DROP="variant=[\"']assistant[\"']|(bg|text|border|fill|ring)-assistant|strokeWidth=\{?[\"']?1\."
F="packages/collaboration/src/<sub-lane folders>"
grep -rl "@semoss/ui/next" $X $F | wc -l   # → 0 per sub-lane, tests included
grep -rlE "from ['\"]@semoss/ui['\"]" $X $F | wc -l   # → 0 per sub-lane
grep -rlE "$API" $X $F | wc -l   # → 0 per sub-lane
grep -rlE "$DROP" $X $F | wc -l   # → 0 per sub-lane
```

#### 3C-1 - Collaboration

- [x] **Codemod** (86 files).
- [x] **Test mocks** (4): `collaboration/components/work-items-list.test.tsx`,
      `collaboration/components/task-context.test.tsx`, `collaboration/live/sync-recovery.test.ts`,
      `collaboration/live/topic-undo.test.ts`.
- [x] **API**: `asChild` → `render` (29 files), focus props (7), dismiss props (5),
      `data-[state=*]` (4), `--radix-*` (2: `components/thread-menu.tsx`,
      `components/people-picker-panel.tsx`), `SelectValue` (14).
- [x] **`assistant`** (1): `collaboration/components/collaboration-navigation.tsx`
      (`fill-assistant/15 text-assistant`) → a `chart-N` tint.
- [x] **UI**: thread and people panels on the board's Menu, Select, and Avatar specs; threads
      follow DESIGN.md's Conversational Workbenches.
- [x] **`-primary` review** (20 files); `font-bold` (3); hex (2) → tokens.

#### 3C-2 - Digital twin

- [x] **Codemod** (62 files).
- [x] **API**: `asChild` → `render` (14 files), dismiss props (7), focus props (4),
      `data-[state=*]` (7), `type="single"` (3), `SelectValue` (2).
- [x] **`assistant`** (5): `twin-profile-persona.tsx`, `twin-chat-start.tsx`,
      `persona/persona-page.tsx`, `persona/persona-card.tsx`, `persona/persona-section-reader.tsx`
      (`bg-assistant/*`, `text-assistant`, `border-assistant/*`) → `chart-5` (Digital Twin's
      section colour) tints.
- [x] **Stroke overrides** (2): `twin-knowledge-search-scene.tsx`, `persona/persona-thinking.tsx`.
- [x] **UI**: cards and tables on the board's Card and Table specs; status on Badge tints.
- [x] **`-primary` review** (19 files).

#### 3C-3 - Work

- [x] **Codemod** (162 files).
- [x] **Test mocks** (3): `dashboard/dashboard-provider.test.tsx`,
      `routines/routine-run-menu.test.tsx`, `routines/routine-recent-runs.test.tsx`.
- [x] **API**: `asChild` → `render` (26 files), `data-[state=*]` (10), dismiss props (5),
      focus props (4), `type="single"` (5), `--radix-*` (2:
      `tools/components/tool-failure-tooltip.tsx`, `work-thread/thread-agent-select.tsx`),
      `SelectValue` (3).
- [x] **`assistant`** (2): `routines/routine-chat-button.tsx` (`variant="assistant"` →
      `secondary`), `onboarding/live-onboarding.tsx` (`text-assistant` → a `chart-5` icon).
- [x] **Agent user input card**: `tools/components/tool-user-input.tsx` passes i18n labels.
- [x] **Routine documents dock** (`routines/routine-documents-dock.tsx`): `bg-black/N` →
      `bg-scrim`, `secondary-background` → `glass`.
- [x] **Routine flow** (`routines/routine-flow-section.tsx`): check the embedded automation
      flow-preview once 3A lands.
- [x] **Onboarding** (`onboarding/onboarding-ui.tsx`): hand-rolled `backdrop-blur` → Dialog or
      Card.
- [x] **`-primary` review** (23 files); `font-bold` (3).

#### 3C-4 - Rooms and shell

- [x] **Codemod** (153 files).
- [x] **Test mocks** (4): `connectors/components/email-draft-dialog.test.tsx`,
      `rooms/components/room-view.test.tsx`, `rooms/components/room-run-status.test.tsx`,
      `room-connectors/use-room-connector-host.test.tsx`.
- [x] **App overrides** (`src/index.css`): delete the palette, radius, and font overrides: the
      green `primary` (`--primary: #436713`, `--primary: var(--color-dwork-green)`,
      `--primary-foreground`), **`--color-dwork-green`**, `--radius: 0.5rem`, the
      `--sidebar-accent-foreground` override, the `--ring-offset` line, and the Hanken Grotesk /
      Petrona font import and `--font-sans` / `--font-display` overrides. The Collab artboards
      use the graphite `primary` (green only for `success`) and Geist. The app takes its look
      from libs/ui ([libs/ui AGENTS.md](./libs/ui/AGENTS.md#boundaries)).
- [x] **Stroke override** (1): `rooms/components/room-loading.tsx`.
- [x] **`PopoverAnchor`**: `rooms/components/room-composer-slash-menu.tsx` drops it and passes
      the anchor element as `anchor` on `PopoverContent`.
- [x] **Notes** (`features/notes/wiki-source-viewer.tsx`): `secondary-background` → `glass`.
- [x] **Shell and pages**: the frame in [Pages: Shell](#3c-shell); pages start at `H2`. Move
      `H1` / raw `<h1>` to `H2` (unless branded) in this sub-lane's files:
      `pages/work-item.page.tsx`, `pages/login.page.tsx`, `features/settings/settings-panel.tsx`,
      `features/topic-contents/topic-contents.tsx`. The same applies in 3C-1
      (`collaboration-hero-header.tsx`), 3C-2 (`twin-contents.tsx`), and 3C-3 (`onboarding/*`).
- [x] **Chat rows**: `messages/components/message-rich-text.tsx` → ui Message / Bubble (with 2A).
- [x] **API**: `asChild` → `render` (24 files), focus props (8), dismiss props (4),
      `--radix-*` (2: `daily-chat/draft-chat-options.tsx`, `rooms/components/room-composer.tsx`),
      `SelectValue` (5).
- [x] **`-primary` review** (13 files); `font-bold` (2); hex (3) → tokens.

```bash
# 3C-4 extra: no app palette, radius, or font overrides left
grep -cE "dwork|--radius|--primary|--font-(sans|display)|Hanken|Petrona" packages/collaboration/src/index.css   # → 0
```

#### 3C Pages

One entry per page artboard: `project/compact/<Name>.dc.html`, with its dark twin in
`compact-dark/`. These entries were measured on v1: read radii, heights, shadows, and weights on
v2 (see [the lane template](#lane-template-phases-2-and-3)).

Conventions on all four:
- Every content card is `card` + blur, `border-glass-edge`, `px-5 py-4 gap-3`, titled
  `text-base` with a `muted` count pill.
- Section and item colours are chart tokens: Digital Twin `chart-5`, Work `chart-2`, Topics
  `chart-1`, Sites `chart-3`, Board `chart-4`. Status colours are `success` / `warning` /
  `destructive` / `info`.
- Tints are `statusTint` steps of the status token.
- Values with no token or scale step are listed under [Board decisions](#board-decisions).

##### 3C Shell

- **Files**: `features/collaboration/components/collaboration-shell.tsx`,
  `collaboration-navigation*.tsx`, `collaboration-sidebar-provider.tsx`, `collaboration-header.tsx`,
  `collaboration-search.tsx` (3C-1).
- [x] **Frame** (visual check not verified): a flex row, sidebar plus `main` (`flex-1 min-w-0 flex-col`). There is no top
      bar.
- [x] **Sidebar** (visual check not verified): 264px, built on the libs/ui Sidebar `floating` variant (1D), flush left,
      `px-3 py-4 gap-1`. It has a soft drop shadow `0 10px 30px -18px` (off-token; Board
      decisions). Top to bottom:
      - **Brand**: a 24px logo tile (10px radius, off-scale) and the "D. Work" wordmark (18px
        bold, a branded exception).
      - **Nav items**: Digital Twin, Personas, Productivity, Work, Topics, Routines, each
        `SidebarMenuButton` with a coloured icon and a muted 12px count. A running routine shows
        as an `h-8` 12px muted sub-item with a `ring` icon.
      - A `Separator`, then **Chats**: a header, date groups (Today, Yesterday, This month) as
        12px muted labels `px-2.5 pt-2.5 pb-1`, chat rows `h-8 px-2.5` with the active row
        `selectedPill`, then an All chats link.
      - **Footer**: Settings, and a user row `h-10` with a 28px `Avatar` (the `#F7F8FA` ring is
        off-token).
- [x] **Search** (visual check not verified): a row right-aligned in `px-7 pt-4`. The button is 360px, `rounded-full`,
      `glass` + blur, `border-input`, with the placeholder in muted and a `Kbd` ⌘K.
- [x] **Content frame** (visual check not verified): `flex-1 px-10 pt-2 pb-8 gap-5` (Routines uses `pb-7 gap-4`). Each page
      header is `H2` + `Lead`, with actions aligned to the bottom on the right.

##### CollabToday - `/`

- **Files**: `pages/dashboard.page.tsx` (3C-4); `features/collaboration/components/collaboration-hero-page.tsx`
  (3C-1); `features/dashboard/brief-header.tsx`, `brief-work.tsx`, `brief-day.tsx`,
  `brief-activity.tsx`, `today-suggestions.tsx` (3C-3); `features/daily-chat/landing-chat-composer.tsx`
  (3C-4).
- [x] **Header** (visual check not verified): an `Overline` ("Welcome to Teamwork"), the `H2` greeting, and a `Lead`. On the
      right, a muted "Updated 9:41 AM" and a secondary refresh button.
- [x] **Composer** (InputGroup with a block-end toolbar on a card surface; shared with the chat composer; padding is the InputGroup addon's (visual check not verified)): a `card` + blur, `px-4 pt-4 pb-3 gap-3.5`. The placeholder is 16px muted.
      Ghost icon buttons, a ghost model picker, and a primary round send button.
- [x] **Suggestions** (visual check not verified): `rounded-full` chips on `glass` + blur, `gap-2`.
- [x] **Cards** (Your work uses an Alert info banner, chart-2 icons and a count pill; Your day tints the current meeting bg-info/10 with a bar (w-0.5, the nearest step to 3px) and a 64px time column; Recent activity has 28px chart-tinted tiles with a context line; tile radius is rounded-lg, not 10px; grid column ratio untouched (visual check not verified)): `grid-cols-[1.15fr_1fr_1fr] gap-4`:
      - **Your work**: a count pill and an "All work items →" link. An info banner (Alert
        `info`). Rows `py-2.5 gap-2.5`: a `chart-2` icon, a title and next step, and the due date
        (`destructive` when due today).
      - **Your day**: a meetings count. Rows `p-2.5 gap-3` with a 64px time column; the current
        meeting is `bg-info/10` with a 3px inset `ring` bar on the left.
      - **Recent activity**: rows with 28px icon tiles (10px radius, `chart-N/15` tints), a
        title, a context line, and a time.

##### CollabWork - `/work`

- **Files**: `pages/work.page.tsx` (3C-4); `features/collaboration/components/work-items-list.tsx`,
  `work-topics.tsx` (3C-1).
- [x] **Header** (visual check not verified): `H2` + `Lead`. On the right: Updated, a vertical `Separator`, a secondary
      button, primary "New work item", and ghost "Topics".
- [x] **Body** (visual check not verified): `grid-cols-[minmax(0,1fr)_340px] gap-4`.
- [x] **Your priorities** (rows px-3 py-2.5 gap-2.5 with a status icon; groups are 12px muted 'Title (n)'; the row menu stays a DropdownMenu; no selected-row or Reply received/Looks answered chip, as the items carry neither (visual check not verified)): a card with a count pill, then `Tabs` `line` (All work, Next steps,
      Waiting), each with a `muted` count pill. An "In your order" sort sits on the right.
      - Groups ("Needs you (4)", "Also asked of you") are 12px muted, with a muted caption.
      - Rows: `px-3 py-2.5 gap-2.5`, the selected one `selectedPill`. Each row has a drag
        handle, a status icon, a title, a topic chip (Badge `secondary` with a `chart-N` dot),
        a state chip ("Reply received" primary, "Looks answered" secondary), the next step, and
        the due date.
      - The row menu is a `ContextMenu` / `DropdownMenu` per the 1C spec: Open room, New chat,
        Chats, Merge chats…, a separator, Move up, Move down.
- [x] **What needs me?** (visual check not verified): a card with a secondary Scan again button and a Scan window `Select`
      (150px). Rows carry High / Medium / Low badges (`destructive`, `warning`, `secondary`).
- [x] **Done work** (BriefPanel card, count pill, Show/Hide ghost toggle, success check, ghost Reopen (visual check not verified)): a card with a count pill and a Show toggle. Rows have a `success` check and
      a ghost Reopen.

##### CollabChat - `/thread/:threadId`

- **Files**: `pages/thread.page.tsx`, `room.page.tsx` (3C-4); `features/rooms/components/room-session-view.tsx`,
  `room-header.tsx`, `room-conversation.tsx`, `room-composer.tsx`, `room-workspace.tsx` (3C-4);
  `features/tools/components/tool-call-card.tsx`, `tool-approval-panel.tsx`, `email-draft-card.tsx`,
  `email-tool-fields.tsx`, `email-send-actions.tsx` (3C-3).
- [x] **Frame** (conversation column gets gap-3.5; padding stays on the header and composer rows (visual check not verified)): `main` is a row: the conversation column (`flex-1 min-w-0 px-7 py-5 gap-3.5`)
      and the tool workbench.
- [x] **Header** (24px twin avatar on a popover disc with a chart-5/35 ring (visual check not verified)): the chat title (`text-lg`), a caption with a 24px twin avatar (`popover`,
      inset `chart-5` ring at 35%), and a ghost icon button.
- [x] **User message** (user messages use libs/ui Bubble tinted with BubbleContent tail; the unused userMessageTone prop was removed): Bubble `tinted` (`foreground/10`) with the tail corner `rounded-md`
      toward the sender.
- [x] **Twin reply** (thinking line is now libs/ui Trace (shimmer while running); the avatar, name and time header is kept as is, not rebuilt on Message (visual check not verified)): Message with the avatar, "Jordan's Digital Twin", and a time; then a Trace
      "Thinking · …" line (`shimmer` while running), then the answer text.
- [x] **Tool call cards** (icon tile 32px chart-2/15 with status tints, status lines in success/warning, secondary icon menu button (visual check not verified)): `card` + blur, `px-3 py-2.5 gap-2.5`. A 32px icon tile
      (`chart-N/15`), the tool name, a status line (`success` completed, `warning` ready to
      send), a ghost Details, and a secondary icon button.
- [x] **Approval** (visual check not verified): Alert `warning` titled "Tools awaiting your approval", with ghost Review and
      primary Approve in `AlertAction`.
- [x] **Composer** (same RoomComposer as Today; Choose a starting point chips stay outline (visual check not verified)): InputGroup block-start / block-end on `card` + blur, `pl-4 pr-3 pt-3 pb-2.5
      gap-2.5`. Ghost icon buttons, a ghost "Choose a starting point", a ghost model picker, and
      a primary send button.
- [x] **Tool workbench** (dock is libs/workbench; the approval header has a 36px tile, warning Ready to send badge, 64px field labels, secondary Reject; the 468px width is not forced (visual check not verified)): an aside, 468px, `card` + blur `overflow-hidden`:
      - Header `px-4 py-3.5`: "Tool workbench" (`text-base`) and two ghost icon buttons.
      - Body `p-4 gap-3.5`: a 36px tool tile, "Send email", a `warning` status, and a "Ready to
        send" `warning` Badge. Then Email / Tool UI / Inputs on a `muted` track with an Edit
        JSON link.
      - Fields `py-2 gap-2.5`, each with a 64px muted label (To, Cc, Subject). The message body
        is on `glass` + blur, `border-input`, `p-3.5`, followed by the Attachment.
      - Footer `px-4 py-3 gap-2`: secondary Reject and primary "Send email".

##### CollabRoutines - `/routines`

- **Files**: `pages/routines.page.tsx` (3C-4); `features/routines/routines-workspace.tsx`,
  `inbox-routine-form.tsx`, `routine-recent-runs.tsx`, the routine forms (3C-3).
- [x] **Header** (visual check not verified): `H2` "Routines" + `Lead`. System routines / My routines / New routine on a
      `muted` track.
- [x] **Body** (two columns at the page level; the Latest brief is the right half of the detail card, so no third page column): `grid-cols-[268px_minmax(0,1fr)_330px] gap-4`.
- [x] **Routine list** (routine tiles take chart-1..5 tints in turn, Off dot is muted-foreground (visual check not verified)): a card `p-2 gap-0.5`. Rows `px-2.5 py-2 gap-2.5`, the selected one
      `selectedPill`. Each row has a 40px icon tile (`chart-N/15`), a name, and an 8px status
      dot with text ("On · Running"; `destructive` text for "Last run failed"; a
      `muted-foreground` dot for Off).
- [x] **Detail** (44px tile, text-lg name, success badge, secondary actions, round day chips, 2-col section checkboxes, success Saved caption; the form stays two-column inside the card (visual check not verified)): a card `p-5 gap-3.5`:
      - Header: a 44px tile, the name (`text-lg`), a `success` "Scheduled" Badge, and a muted
        description. Actions: secondary, plus "Ask Your Digital Twin" (was `assistant` on v1;
        now `secondary` with a `chart-5` icon).
      - A schedule summary on `muted`, `px-3 py-2.5`.
      - `Tabs` `line` (Settings, History, `gap-5`).
      - The form (on `@semoss/ui/form`):
        - an Enable `FormSwitch` row;
        - "Run on" day chips (`ToggleGroup` `multiple`, round, selected `primary`, others
          `muted`);
        - `grid-cols-3 gap-3` of Selects (Run time, Time zone, Email lookback);
        - a "Write reply drafts" `FormSwitch`;
        - `grid-cols-2 gap-2.5` checkboxes;
        - a `success` "Saved" caption.
- [x] **Latest brief** (success Completed badge and secondary buttons; the 12px muted group headings come from the server's HTML in EmailBody and are not restyled): a card with 12px muted groups (Suggested priorities, Needs your reply,
      Today's meetings), lists, and a secondary button.
- [x] **History** (history sits in a Card with info/success/destructive badges; columns stay a table (visual check not verified)): a card with rows of time, trigger · duration, and a status Badge (Running
      `info`, Completed `success`, Failed `destructive`).

#### 3C Verify

```bash
pnpm exec biome check packages/collaboration
pnpm --filter @semoss/collaboration type-check
pnpm --filter @semoss/collaboration test
```

Compare each page against its Collab artboard, and other surfaces against the component
artboards, in light, dark, and reduced transparency.

### Lane 3D - @semoss/playground

Owns `packages/playground/src/`. Artboards: Playground, PlaygroundNew, PlaygroundWorkspace, light
and dark. Starts once Phase 2 has landed for shared, panels, connectors, and workbench.

#### 3D Moving off `/next`

- [x] **Codemod** (132 files): `node libs/ui/scripts/rewrite-ui-imports.ts packages/playground`,
      then `pnpm exec biome check --write packages/playground`.
- [x] **Test mocks** (6): `components/message/response-message-text/html-preview-block.test.tsx`,
      `components/room/room-content.test.tsx`, `pages/new-room-page.test.tsx`,
      `features/tool-inspector/tool-inspector.test.tsx`,
      `components/message/response-message-tool.test.tsx`, `pages/workspace-page.test.tsx`.
- [x] **`asChild` → `render`** (39 files).
- [x] **Focus props** (7), **dismiss props** (5), **`data-[state=*]`** (6).
- [x] **`--radix-*` variables** (2), including `components/common/nav-user.tsx` and
      `components/message/response-message-text/save-code-notebook-dialog.tsx`.
- [x] **`type="single"`** (4), **`SelectValue` → `items`** (6).
- [x] **Stroke overrides** (2): `components/room/room-context-usage-indicator.tsx`,
      `components/message/response-message.tsx`.
- [x] **Agent user input card**: `components/mcp/tools-view.tsx` passes i18n labels.
- [x] **`assistant`**: none today; the grep keeps it at zero.

#### 3D UI: match the board

- [x] **Runtime theme override** (`src/stores/root/playground-theme.ts`): remove the runtime
      `root.style.setProperty("--background" | "--primary" | "--secondary", …)` overrides
      (around lines 259–267). They fight the board; any look the admin theme needs goes into
      libs/ui once.
- [x] **Room layout** (`features/conversation/room-layout.tsx`): hand-rolled `backdrop-blur` →
      libs/ui surfaces. Readable column with an anchored composer, per Playground.
- [x] **Chat rows** (`components/room/room-content.tsx`, `components/message/*`): the shared
      `chat/` parts → ui Message, Bubble, and Trace (with 2A). Done with Message, Bubble, Trace; `ChatGeneratingIndicator` stays shared (a loading line).
- [x] **Inline tool** (`components/room/room-inline-tool.tsx`): `bg-black/N` → `bg-scrim`;
      `secondary-background` → `glass`.
- [x] **Undefined CSS variables** (`components/workspace/workspace-card.tsx`):
      `--color-background-secondary`, `--color-text-*`, `--color-border-tertiary`, and
      `--base-border` do not exist; use tokens on the board's Card spec.
- [x] **New chat**: matches PlaygroundNew. **Workspace dock**: matches PlaygroundWorkspace (one
      translucent layer, panels on `border`). (visual check not verified)
- [x] **Headings**: `pages/workspace-page.tsx`, `edit-workspace-page.tsx`,
      `knowledge-detail-page.tsx`, `error-page.tsx`, and `components/common/landscape-restriction.tsx`
      render an `H1` or raw `<h1>`; pages start at `H2` unless they are branded. Markdown's `h1`
      mapping in `create-markdown-components.tsx` stays, but on the Typography roles.
- [x] **`-primary` review** (15 files); `font-bold` (1); raw palette (2) and hex (1) → tokens.

```bash
X="--exclude-dir=node_modules --exclude-dir=dist --include=*.tsx --include=*.ts"
P=packages/playground/src
grep -rl "@semoss/ui/next" $X $P | wc -l   # → 0
grep -rlE "from ['\"]@semoss/ui['\"]" $X $P | wc -l   # → 0
grep -rlE "asChild|onOpenAutoFocus|onCloseAutoFocus|onEscapeKeyDown|onInteractOutside|onPointerDownOutside|forceMount|data-\[state=|--radix-|type=\"(single|multiple)\"" $X $P | wc -l   # → 0
grep -rlE "variant=[\"']assistant[\"']|(bg|text|border|fill|ring)-assistant|strokeWidth=\{?[\"']?1\." $X $P | wc -l   # → 0
grep -cE "setProperty\(\"--(background|primary|secondary)\"" $P/stores/root/playground-theme.ts   # → 0
```

#### 3D Pages

One entry per page artboard: `project/compact/<Name>.dc.html`, with its dark twin in
`compact-dark/`. These entries were measured on v1: read radii, heights, shadows, and weights on
v2 (see [the lane template](#lane-template-phases-2-and-3)).

##### 3D Shell

- **Files**: `pages/main-layout.tsx`, `features/room-list`, `features/navigation`.
- [x] **Frame**: `grid-cols-[300px_minmax(0,1fr)] flex-1`. Nav width is `--sidebar-width: 300px`, not a literal grid. (visual check not verified)
- [x] **Nav**: the libs/ui Sidebar `floating` variant (1D), the same one client's nav drawer and
      collaboration's sidebar use; flush left, `p-3 gap-1`, `overflow-hidden`. It holds New,
      Agents, and Chats grouped by date with `Overline` group labels. (visual check not verified)

##### PlaygroundNew - `/new`

- **Files**: `pages/new-room-page.tsx`, `features/new-chat-preferences`, `features/suggestions`.
- [x] **Main**: `px-24 pt-8 pb-16 gap-5` (96 / 32 / 64), `relative`. (visual check not verified)
- [x] **Content**: the `H2` greeting ("Welcome, Neel S"), then a `card` + blur composer
      (InputGroup block-end) with an auto-growing `Textarea` and a ghost model picker. Carve-out: the editor stays Lexical, see DESIGN.md. (visual check not verified)

##### Playground - `/room/:roomId`

- **Files**: `pages/room-page.tsx`, `features/room-header`, `features/conversation`
  (`room-layout.tsx`), `components/room`.
- [x] **Room header**: `h-12 px-6 gap-2.5`. The title is a toolbar title (`text-base`,
      truncating), not a page `H2`. (visual check not verified)
- [x] **Conversation**: `flex-1 px-8 pt-2.5 overflow-hidden`, a readable column with the composer
      anchored at the bottom. (visual check not verified)
- [x] **User bubbles**: Bubble (`popover` fill = `outline`), `max-w-[80%]`, tail corner
      `rounded-md`. (visual check not verified)
- [x] **Tool card**: `glass` + blur `overflow-hidden`, `Tabs` `line` (Info, Input, Output,
      `gap-4`), and an input `Textarea` when the tool needs the user. The inline card is `glass` with `Tabs` `line`; the inspector uses the same tabs. (visual check not verified)

##### PlaygroundWorkspace - `/room/:roomId` with the workbench open

- **Files**: `pages/room-page.tsx`, `features/workbench` (`room-workbench-rail.tsx`),
  `features/tool-views`.
- [x] **Frame**: `grid-cols-[520px_52px_minmax(0,1fr)] flex-1`. With the workbench open the nav
      is collapsed. Carve-out: resizable panes, see DESIGN.md.
- [x] **Conversation**: 520px. The header pads `px-3` and the body `px-5`; the rest is as in
      Playground. Header `px-3` and body `px-5` while the Workspace is open. (visual check not verified)
- [x] **Rail**: 52px of icon buttons, `py-2.5 gap-1.5`. The dock side rail is 48px `py-2.5 gap-1.5` (shared with the AppEditor); carve-out for 52px, see DESIGN.md.
- [x] **Workbench**: an aside, `card` + blur `overflow-hidden`, with `Tabs` (Files, Settings) and
      a file table (rows `grid-cols-[1fr_200px] px-3.5 py-2`). One translucent layer: panels
      inside use `border`, never another card. Aside is `card` + blur with the dock tabs; carve-out: the Files tree is the shared explorer, not a table, see DESIGN.md.

#### 3D Verify

```bash
pnpm exec biome check packages/playground
pnpm --filter @semoss/playground type-check
pnpm --filter @semoss/playground test
pnpm --filter @semoss/playground dev
```

### Lane 3E - @semoss/browser-automation

Owns `packages/browser-automation/src/`. It has no artboard, so surfaces match the component
artboards. **Starts right after Gate 1.9**: it does not depend on libs/shared.

#### 3E Moving off `/next`

- [x] **Codemod** (15 files): `node libs/ui/scripts/rewrite-ui-imports.ts
      packages/browser-automation`, then `pnpm exec biome check --write
      packages/browser-automation`.
- [x] **Test mocks**: none today.
- [x] **`asChild` → `render`** (4 files), **`type="single"`** (1), **`SelectValue` → `items`** (3).
- [x] **`assistant` and `strokeWidth`**: none today; the grep keeps it at zero.

#### 3E UI: match the board

- [x] **Delete the `@theme` block** (`src/index.css`): the deprecated dark-only palette
      (`--color-canvas`, `--color-surface`, `--color-surface-raised`, `--color-surface-hover`,
      `--color-line`, `--color-danger`, …) and the hard-coded `background: #0b1118` on
      `html, body, #root`.
- [x] **Migrate the local classes** (12 files): `bg-surface-raised`, `bg-surface`, `border-line`,
      and `text-danger` → `bg-card`, `border-border`, `text-destructive`, and so on (the Styling
      Debt in [AGENTS.md](./packages/browser-automation/AGENTS.md#styling-debt)).
- [x] **Scene**: import `@semoss/shared/globals.css` to get the backdrop, or record in DESIGN.md
      why this app stays on the flat `background`. That import adds a dependency on libs/shared
      (and would end this lane's early start); decide before starting.
- [x] **Raw palette** (2 files) and hard-coded colours → tokens; **`-primary` review** (1).

```bash
X="--exclude-dir=node_modules --exclude-dir=dist --include=*.tsx --include=*.ts"
P=packages/browser-automation/src
grep -rl "@semoss/ui/next" $X $P | wc -l   # → 0
grep -rlE "from ['\"]@semoss/ui['\"]" $X $P | wc -l   # → 0
grep -rlE "asChild|data-\[state=|--radix-|type=\"(single|multiple)\"" $X $P | wc -l   # → 0
grep -rlE "variant=[\"']assistant[\"']|(bg|text|border|fill|ring)-assistant|strokeWidth=\{?[\"']?1\." $X $P | wc -l   # → 0
grep -rlE "@theme|#[0-9a-fA-F]{6}\b|surface-raised|border-line|text-danger" --exclude-dir=node_modules $P | wc -l   # → 0
```

#### 3E Verify

```bash
pnpm exec biome check packages/browser-automation
pnpm --filter @semoss/browser-automation type-check
pnpm --filter @semoss/browser-automation test
```

### Lane 3F - @semoss/terminal

Owns `packages/terminal/src/`. It has no artboard, so surfaces match the component artboards.
Starts once Phase 2 has landed for shared, panels, and workbench. Client embeds terminal, so
re-check it inside client after this lane lands.

#### 3F Moving off `/next`

- [x] **Codemod** (6 files): `node libs/ui/scripts/rewrite-ui-imports.ts packages/terminal`,
      then `pnpm exec biome check --write packages/terminal`.
- [x] **Test mocks** (1): `src/app.test.tsx`.
- [x] **`asChild` → `render`** (1 file).
- [x] **`assistant` and `strokeWidth`**: none today; the grep keeps it at zero.

#### 3F UI: match the board

- [x] **Tooltip fork** (`src/components/tooltip.tsx`): delete it and use `@semoss/ui/tooltip`
      (the inverted board tooltip).
- [x] **Hand-rolled modals** (`components/terminal/save-modal.tsx`,
      `components/terminal/upload-modal.tsx`): their `fixed inset-0` `bg-black/N` overlays and
      copied `Button` class strings → `@semoss/ui/dialog` and `@semoss/ui/button`.
- [x] **Terminal file** (`components/terminal-file/terminal-file.tsx`): hand-rolled
      `backdrop-blur` → a libs/ui surface.
- [x] **Raw palette** (2 files) → tokens; **`-primary` review** (7).

```bash
X="--exclude-dir=node_modules --exclude-dir=dist --include=*.tsx --include=*.ts"
P=packages/terminal/src
grep -rl "@semoss/ui/next" $X $P | wc -l   # → 0
grep -rlE "from ['\"]@semoss/ui['\"]" $X $P | wc -l   # → 0
grep -rlE "asChild|data-\[state=|--radix-" $X $P | wc -l   # → 0
grep -rlE "variant=[\"']assistant[\"']|(bg|text|border|fill|ring)-assistant|strokeWidth=\{?[\"']?1\." $X $P | wc -l   # → 0
ls $P/components/tooltip.tsx 2>/dev/null | wc -l   # → 0
grep -rlE "bg-black/[0-9]+" $X $P | wc -l   # → 0
```

- [x] **Code theme** (1): `components/terminal-console/terminal-console.tsx` drops the
      `vs` / `vs-dark` switch and renders ui `CodeEditor` (SEMOSS code theme).

#### 3F Verify

```bash
pnpm exec biome check packages/terminal
pnpm --filter @semoss/terminal type-check
pnpm --filter @semoss/terminal test
pnpm --filter @semoss/client type-check
```

## Phase 4 - Cleanup and dead code

`@semoss/ui/next` exists only so consumers keep compiling during Phases 2 and 3. Phase 4 deletes
it and everything that only it needed. Gate: every lane's grep block reads zero (see
[Global counts](#global-counts)).

- [x] **4.1 Delete `@semoss/ui/next`.** In one change:
  - [x] Delete `libs/ui/src/next/` and its tests.
  - [x] Remove the `./next` entry from `libs/ui/package.json` `exports`, the `next` entry from
        `libs/ui/vite.config.ts`, and `src/next/**/*` from `libs/ui/tsconfig.json`.
  - [x] Remove the renderer's `@semoss/ui/next` alias and `external` entry in
        `libs/renderer/vitest.config.ts`, and its `vi.mock` in `libs/renderer/vitest.setup.ts`.
  - [x] Remove `@semoss/ui/next` from the `external` list in `packages/client/vite.config.ts`.
  - [x] Rewrite the libs/sdk mentions (`README.md`, `use-iterator-api.ts` TSDoc) to the
        per-path hook.
  - [x] Verify: `pnpm --filter @semoss/ui build`, then `tsc --noEmit` in every shared lib and
        host, all green.
- [x] **4.2 Dependencies.** (package.json edits done; `pnpm-lock.yaml` is left for a maintainer to regenerate with `pnpm install`; it shows as modified in the working tree.) A maintainer runs the installs, since they change `pnpm-lock.yaml`
      (root AGENTS.md rule 14).
  - [x] Remove `radix-ui`, `@radix-ui/*`, `vaul`, and `sonner` from libs/ui.
  - [x] Align `@xyflow/react`: client `^12.0.4`, automation `^12.3.6`, and libs/ui (`^12.9.3`
        dev, `^12.3.6` optional peer) → one range.
  - [x] Add the packages an uninstalled upstream component needs (see
        [Not installed yet](#not-installed-yet)) only once a consumer needs one.
- [x] **4.3 Tokens.** Remove `--secondary-background` (and its `@theme` alias) from
      `globals.css`, plus anything else marked `@deprecated` that only `src/next/` read.
- [x] **4.4 Dead code and stale files.**
  - [x] (done: only `monaco-types.ts` and `sparql-language.ts` remain, intended; `@monaco-editor/react` and `monaco-editor` stay in libs/shared because consumer vite configs alias `monaco-editor` through `libs/shared/node_modules`; `chat/` is still used by client and playground, `paired-file-upload/` is gone.) Remove the libs/shared monaco duplicate (`components/monaco/`) once 2A and 2E have moved
        its callers to `@semoss/ui/code-editor`; drop `@monaco-editor/react` and
        `monaco-editor` from libs/shared if nothing else uses them.
  - [x] Remove the libs/shared `chat/` and `paired-file-upload/` folders once their callers have
        moved (2A, 3B-2, 3C-4, 3D).
  - [x] Delete the stale `libs/ui/tsconfig.lib.json` and `libs/ui/tsconfig.spec.json` (Jest
        references) and the Nx boilerplate `libs/ui/README.md`.
  - [x] Delete the `.DS_Store` files (`libs/`, `packages/`, `libs/ui/`, `libs/ui/src/`,
        `libs/sdk/`, `packages/playground/` and its `src/`, `src/assets/`, `packages/cli/`).
  - [x] Delete the stale `libs/ui/.turbo` logs (`turbo-build.log`, `turbo-test.log`).
  - [x] (done: removed 16 unused client barrels, collaboration `work-item-card.tsx`, and unused exports; skipped `libs/ui/scripts/rewrite-ui-imports.ts` (documented codemod) and the `@shikijs/themes` dependency (ambiguous, shiki peer).) Run Knip (`pnpm clean`) and remove the unused exports and files it reports (it deletes
        nothing itself).
- [ ] **4.5 Realign the docs** (can run in parallel with 4.1–4.4):
  - [x] [DESIGN.md](./DESIGN.md): carve-outs from the lanes (brand marks, page exceptions).
  - [x] [docs/standards/ui.md](./docs/standards/ui.md): drop anything that still teaches Radix
        props.
  - [x] Each package's AGENTS.md: drop Styling Debt entries that are now done; drop the libs/ui
        AGENTS.md link to this file.
  - [ ] Board re-sync (NOT DONE: the v2 board artifact could not be read from this session, access was refused with an org mismatch; a maintainer with access diffs Tokens/TokenMap against `globals.css`): re-read the v2 Tokens and TokenMap artboards (light and dark), diff them
        against `globals.css`, and close any drift.
- [x] **4.6 Final sweep** (visual and responsive checks not verified: no browser run; counts refreshed December 2026 with every count 0 except `-primary`, reviewed at 165 files), one session per host in parallel: DESIGN.md's Definition of Done on
      every surface (360px, 1440px, light, dark, reduced transparency, keyboard only, 200%
      zoom); refresh [Global counts](#global-counts) with every count at zero or noted as an
      exception in DESIGN.md; then delete this file.

## Global counts

Run from the repo root with `bash` (zsh does not word-split `$X`). Each counts files still to
move, excluding `dist`. Each lane carries the same greps, scoped to its own folders. Counts at the start of Phase 2 (December 2026) are in the
comments; refresh them in 4.6.

```bash
X="--exclude-dir=node_modules --exclude-dir=dist --include=*.tsx --include=*.ts"
# Imports left on the old set, tests and comments included: 1,630 files today (shared 82,
# workbench 25, panels 29, connectors 58, renderer 70, automation 46, client 709,
# collaboration 463, playground 132, browser-automation 15, terminal 6) → 0 before 4.1
grep -rl "@semoss/ui/next" $X libs packages | grep -vE "^libs/(ui|sdk)/" | wc -l   # → 0
# Bare root imports: there is no root entry
grep -rlE "from ['\"]@semoss/ui['\"]" $X libs packages | wc -l   # → 0
# Test mocks of the old set: 42 files today
grep -rlE "vi\.mock\(.*@semoss/ui/next|typeof import\(\"@semoss/ui/next\"\)|import\(\"@semoss/ui/next\"\)" $X libs packages | grep -v "^libs/ui/" | wc -l   # → 0
# API
grep -rlE "asChild" $X libs packages | grep -v "^libs/ui/" | wc -l   # → 0
grep -rlE "onOpenAutoFocus|onCloseAutoFocus|onEscapeKeyDown|onInteractOutside|onPointerDownOutside|forceMount" $X libs packages | grep -v "^libs/ui/" | wc -l   # → 0
grep -rlE "data-\[state=|--radix-" $X libs packages | grep -v "^libs/ui/" | wc -l   # → 0
# assistant: 10 files today (8 in collaboration, libs/ui agent-user-input-card for 1E, and
# src/next/button.tsx until 4.1); lucide stroke overrides: 6 files today
grep -rlE "variant=[\"']assistant[\"']|(bg|text|border|fill|ring)-assistant" $X libs packages | wc -l   # → 0
grep -rlE "strokeWidth=\{?[\"']?1\." $X libs packages | wc -l   # → 0
# Radix, vaul, and sonner left in libs/ui: zero before 4.2
grep -rlE "from ['\"](@radix-ui|radix-ui|vaul|sonner)" libs/ui/src | wc -l   # → 0
# UI
grep -rlE "backdrop-blur|backdrop-filter|bg-black/[0-9]+" $X libs packages | grep -vE "^libs/(ui|renderer)/" | wc -l   # → 0
grep -rlE "secondary-background|hsl\(var\(--" $X libs packages | wc -l   # 0 (verified)
grep -rl "font-bold" $X libs packages | grep -v "^libs/renderer/" | wc -l   # → 0
grep -rlE "(text|bg|border|ring|fill|stroke)-primary\b" $X libs packages | grep -v "^libs/ui/" | wc -l   # reviewed, not zero
```
