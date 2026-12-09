# TASKS - Liquid glass on shadcn Base UI

`feat/glass-design` moves every SEMOSS surface to the Liquid glass compact board, on shadcn's Base
UI components (`base-vega`, `@base-ui/react` 1.9). This is the one task list for the whole migration.
The work runs in four phases, each split into lanes. Each lane has its own section here and
ticks boxes only in that section.

**The board is the source of truth.** It is the claude.ai artifact "SEMOSS Client: Design
Inventory" (slug `47ec8ca3-2e86-4b0a-855c-c91227b16650`). Re-read the artboard a task names before
you start it. Where the board and [DESIGN.md](./DESIGN.md) disagree, the board wins and DESIGN.md
is fixed in Phase 4.

## Phases

| Phase | Scope | Lanes | Section |
|---|---|---|---|
| 1 | libs/ui components on Base UI and glass, with a bridge so consumers keep compiling | Gate 1.0, then 1A–1F, then Gate 1.9 | [Phase 1](#phase-1---libsui-on-shadcn-base-ui-and-glass) |
| 2 | Shared libraries, including the new shared flow kit | 2A–2F | [Phase 2](#phase-2---shared-libraries) |
| 3 | Host apps | 3A–3F (client and collaboration in sub-lanes) | [Phase 3](#phase-3---host-apps) |
| 4 | Remove the bridge, then clean up and realign | 4.1–4.5 | [Phase 4](#phase-4---remove-the-bridge-clean-up-and-realign) |

### Phase 2 lanes

| Lane | Package | Section |
|---|---|---|
| 2A | libs/shared (core) | [2A](#lane-2a---shared-core) |
| 2B | libs/shared (flow kit) | [2B](#lane-2b---flow-kit) |
| 2C | libs/workbench | [2C](#lane-2c---semossworkbench) |
| 2D | libs/panels | [2D](#lane-2d---semosspanels) |
| 2E | libs/renderer | [2E](#lane-2e---semossrenderer) |
| 2F | libs/connectors | [2F](#lane-2f---semossconnectors) |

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

Every page artboard on the board (version `1796851834-52bf`), the route it draws, and the lane
whose **Pages** section lays it out. Each one has a light twin in `project/compact/` and a dark
twin in `project/compact-dark/`. Home and Landing both draw `/`; one is picked under
[Board decisions](#board-decisions-to-settle-first).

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

Components, ComponentsOverlays, FlowKit, TokenMap, Tokens, Typography, and Charts are component
and token artboards, covered by [Phase 1](#board) and lane 2B.

Out of scope: `libs/chat`, `packages/auditlog`, `cli`, `factory`, `playground-desktop`, and
`vscode-extension` have no `package.json` here or do not use `@semoss/ui`.

## Running lanes in parallel

- **One lane, one session, one worktree, one branch.** A lane edits only the folders it names,
  and in this file only the boxes in its own section; a finished box is its only edit here, so
  lanes merge cleanly. Merge lanes into `feat/glass-design` in gate order.
- **Gates**: 1.0 → 1A–1F in parallel → 1.9 → 2A–2F in parallel → 3A–3F (and their sub-lanes) in
  parallel → 4.
- **Early starts are allowed** where the dependency is met:
  - A Phase 2 lane may start once the libs/ui components it uses have landed. The bridge keeps
    it compiling.
  - 2B (flow kit) needs only Gate 1.0 and Badge (1A).
  - 3A (automation) and 3B-4 (client flows) need 2B.
  - Flow-preview checks in client and collaboration need 3A, which owns
    `@semoss/automation/flow-preview`.
- **Peak parallelism**: 6 sessions in Phase 1, 6 in Phase 2, 13 in Phase 3 (automation,
  client ×5, collaboration ×4, playground, browser-automation, terminal).
- **Package dependency order**, used for visual re-checks after a dependency lands: ui →
  workbench, shared → panels, renderer, connectors → automation → client, collaboration,
  playground, terminal, browser-automation.

## Lane template (Phases 2 and 3)

Every Phase 2 and 3 lane has the same four parts, filled in with that package's files
and counts.

1. **API: off the bridge.** Move call sites to the Base UI API so Phase 4 can delete the bridge:
   - `asChild` → `render`, with `nativeButton={false}` when the rendered element is not a
     `<button>`
   - `onOpenAutoFocus` / `onCloseAutoFocus` → `initialFocus` / `finalFocus`
   - `onEscapeKeyDown` / `onInteractOutside` / `onPointerDownOutside` → `onOpenChange(open,
     details)`, using `details.reason` and `details.cancel()`
   - `forceMount` → `keepMounted`
   - `data-[state=*]` classes → Base UI attributes (`data-open`, `data-closed`,
     `data-checked`, `data-pressed`, the Tabs active attribute)
   - `--radix-*` variables → `--anchor-width`, `--anchor-height`, `--available-width`,
     `--available-height`, `--transform-origin`
   - `type="single" | "multiple"` → `multiple` and an array `value`
   - `SelectValue` label lookups → `items` on the Select root
2. **UI: match the board.**
   - Page shell: pages start at `H2`, under a transparent 52px (`h-13`) top bar, with no opaque
     full-page `bg-background`.
   - Hand-rolled `backdrop-blur` → the libs/ui component; `bg-black/N` overlays → `bg-scrim`.
   - Review each `-primary` use: graphite for the main action, `ring` for selection and focus,
     `info` for informational blue.
   - `font-bold` → `font-semibold`; raw palette classes and hex → tokens;
     `secondary-background` → `glass`; fix `hsl(var(--…))`.
   - Each item names the artboard it matches.
3. **Package specifics.**
4. **Verify**: `pnpm exec biome check <package>`, the package's `tsc --noEmit` and tests, then a
   side-by-side check against its artboards in light, dark, and reduced transparency.

## Phase 1 - libs/ui on shadcn Base UI and glass

Each component in [src/next/](./libs/ui/src/next) is
replaced with its shadcn Base UI version (`base-vega`, `@base-ui/react` 1.9) and, in the same
change, styled to match the Liquid glass compact board. A bridge keeps every consumer compiling
on the old Radix-shaped props; consumers move off it in Phases 2 and 3, and Phase 4 deletes it.

Every component task has two parts:

- **API**: what changes between the current Radix component and the upstream `base-vega` one, and
  what the wrapper keeps (through the bridge) so consumers do not break.
- **UI**: the glass spec from the board, in tokens and Tailwind steps. A component is not done
  until it matches the board in light and dark.

### Order and parallel lanes

1. **Gate 1.0** runs first, in one session: the bridge, shared recipes, and board decisions.
2. **Lanes 1A–1F** then run in parallel, one session and worktree each. Every component is its
   own file and no lane changes `src/next/index.ts` exports, so lanes never touch the same file.
   Cross-lane waits are named on the task (Command, Sidebar).
3. **Gate 1.9** closes the phase. A Phase 2 lane may start early once the components it uses
   have landed.

| Lane | Scope | Order inside the lane |
|---|---|---|
| 1A | Actions and feedback | Button before Button Group; Toggle before Toggle Group. |
| 1B | Inputs | Input before Input Group; Form last. |
| 1C | Overlays | Dialog before Sheet and Drawer; Dropdown Menu before Context Menu; Command last, after 1B Input Group. |
| 1D | Data display | Card first; the rest in any order. |
| 1E | Navigation and layout | Accordion before Collapsible; Sidebar last. |
| 1F | In flight | Already uncommitted on this branch; finish and land. |

### How to do one component

1. Pull the upstream item: `pnpm dlx shadcn@latest view <name>` (or
   `https://ui.shadcn.com/r/styles/base-vega/<name>.json`). Never `shadcn add --overwrite` onto
   `src/next/`: it drops SEMOSS additions and writes registry placeholders.
2. Port upstream's structure and Base UI parts into the local file. Keep `data-slot` on every part,
   the existing `cva` variant and size names, `className` last in `cn()`, and every export in
   [src/next/index.ts](./libs/ui/src/next/index.ts).
3. Keep the Radix contract listed under **API**, through the Gate 1.0 bridge.
4. Apply the **UI** spec. Re-read the board first: it is the source of truth and it changes.
5. Run the checks in [Verify](#phase-1-verify), then tick the box.

### Board

The board is the claude.ai artifact "SEMOSS Client: Design Inventory" (slug
`47ec8ca3-2e86-4b0a-855c-c91227b16650`). Component specs come from these artboards, light and dark:

- `project/compact/Components.dc.html`: **Actions and inputs** (Button, Toast, Spinner, Alert,
  Field, Input, Input Group, Textarea, Select, choice controls, Badge, Avatar, Progress, Kbd,
  Skeleton)
- `project/compact/ComponentsOverlays.dc.html`: **Overlays, data and navigation** (Dialog,
  Command, Menu, Tooltip, Tabs, Card, Table, Pagination, Breadcrumb, Accordion, Sheet)
- `project/compact/AppEditor.dc.html` and `Settings.dc.html`: side panel, top bar, and link cards
- `project/compact/FlowKit.dc.html`: flow parts; built in libs/shared (Phase 2, lane 2B) on
  this phase's `surfaceVariants`
- `project/compact/TokenMap.dc.html`: token values and the radius scale
- `project/compact/Typography.dc.html`: type roles; a page title is `H2` (36px semibold)
- Page artboards (Home, Landing, CatalogMenu, ModelCatalog, Model, ModelActions, AppEditor,
  Settings, Governance, Ontology, Automation, Playground ×3, and CollabToday, CollabWork,
  CollabChat, CollabRoutines): host layouts, laid out under each host lane's **Pages**. They also show the floating Sidebar variant (below).

Radius steps (`--radius` 14px): `rounded-sm` 8, `rounded-md` 12, `rounded-lg` 14, `rounded-xl` 18,
`rounded-2xl` 22, `rounded-full` pills.

#### Board decisions to settle first

These conflict with DESIGN.md or the old root list, or have no token. The board wins; update
DESIGN.md (or the board) before the affected component lands.

- [ ] **Tracks are `muted`, not `glass`.** The board's Tabs list and segmented Toggle Group sit on
      `muted` with a 2px inset. DESIGN.md's Component Materials puts them on `glass`; fix
      DESIGN.md.
- [ ] **Tooltip stays inverted.** The board's tooltip is a `foreground` fill with `background` text
      and an arrow, not `popover` as the old root list said.
- [ ] **Dialog and Sheet use `shadow-md`**, not DESIGN.md's `shadow-lg`. The board keeps
      `shadow-lg` for the large side panel (AppEditor) and the Home preview card.
- [ ] **Two radii have no step.** Menu, Select, and Command items and the tooltip are 10px;
      Checkbox, Kbd, and icon tiles are 6px. Pick `rounded-md`/`rounded-sm`, or add steps on the
      board.
- [ ] **Off-token values.** Top-bar icon buttons use `rgb(255 255 255 / .45)` with a
      `rgb(60 60 67 / .08)` border; Avatar uses a 2px `#F7F8FA` border; the selected pill shadow is
      `0 1px 3px rgb(0 0 0 / .12)`, not `shadow-sm`. Map each to a token or add one on the board.
- [ ] **Weight is 600 on controls.** Buttons, badges, tabs, and labels are `font-semibold`;
      upstream uses `font-medium`.
- [ ] **Home or Landing at `/`.** The client has two directions for the same route. Home has a
      top nav and a 60px branded hero, capped at 1240px. Landing has the drawer button and an
      `H2` hero on `glass`. Pick one before client 3B-5 starts.
- [ ] **Page-level off-token values.** The collaboration sidebar's drop shadow is
      `0 10px 30px -18px rgb(28 28 30 / .35)`. Message bubbles have a 6px tail corner (`14 14 6 14`
      in Playground, `22 22 6 22` in Collab). Collab chat rows and icon tiles use 10px. The "D.
      Work" wordmark is 18px bold. Map each to a token or step, or note it as an exception.

### Gate 1.0 - Foundation (serial, one session)

- [x] **Add `@base-ui/react@^1.9.0`** to `libs/ui/package.json` (installed by a maintainer, since
      it changes `pnpm-lock.yaml`; root AGENTS.md rule 14).
- [x] `components.json` in libs/ui, client, and playground use `base-vega`.
- [ ] **The bridge**: compat helpers in `src/lib/`, internal (not exported from
      `src/lib/index.ts`), each `@deprecated` and unit tested in `*.test.tsx`. Phase 4 deletes all
      of it.
  - `asChild` → `render`. Consumers outside libs/ui have 862 `asChild` uses in 432 files. Pass
    `nativeButton={false}` when the child is not a `<button>`, on parts that take it (Button,
    triggers and closes of Dialog, Popover, Menu, Select, Collapsible, Accordion, and Drawer, Tabs
    Tab, Toggle, Checkbox, Switch, Radio, menu items). Tooltip and Preview Card triggers do not
    take it.
  - Root ↔ Content dismiss bridge: Radix `onEscapeKeyDown` (33 files), `onInteractOutside` and
    `onPointerDownOutside` (33 files) become `onOpenChange(open, details)` with `details.reason`
    and `details.cancel()`.
  - Focus props: `onOpenAutoFocus` (14) → `initialFocus`, `onCloseAutoFocus` (38) → `finalFocus`.
  - `forceMount` (16) → `keepMounted`.
  - `--radix-*` CSS variables (31 files) aliased to `--anchor-width`, `--anchor-height`,
    `--available-width`, `--available-height`, `--transform-origin` on each popup.
  - `data-[state=*]` classes in consumers (44 files): wrappers also set `data-state`.
- [ ] **Shared field recipe**: one class constant for the board's field shell (glass, `input`
      border, ring focus, destructive invalid), reused by Input, Input Group, Textarea, and the
      Select trigger.
- [ ] **Material export for the flow kit**: `surfaceVariants` (`card` | `popover` | `glass` |
      `sidebar`, each with its blur, `glass-edge` border, and shadow role) exported from
      `src/next/`, so the libs/shared flow kit (lane 2B) gets glass without copying the recipe.
      Blur stays in libs/ui.
- [ ] **Removed tokens**: `ring-offset-*` is still read by `dialog.tsx`, `sheet.tsx`, and
      `resizable.tsx`.
- [ ] **Board decisions** below are settled, or each is noted on the component it affects.

### Lane 1A - Actions and feedback

Files: `button.tsx`, `button-group.tsx`, `toggle.tsx`, `toggle-group.tsx`, `sonner.tsx`, `spinner.tsx`, `alert.tsx`, `progress.tsx`, `skeleton.tsx`, `badge.tsx`, `avatar.tsx`, `kbd.tsx`. Order: Button before Button Group; Toggle before Toggle Group.

- [ ] **Button** (`button.tsx`, 829 imports)
  - **API**: Radix `Slot` → Base UI `Button`. Keep `forwardRef`, `asChild`, and the
    `data-variant` / `data-size` attributes. Pass `nativeButton={false}` under `asChild` with a
    non-button child.
  - **UI**: `rounded-full`, `text-sm font-semibold`, `gap-1.5`. Sizes `sm` h-8 px-3, `default`
    h-9 px-4, `lg` h-10 px-5, `xs` h-6; icon sizes square at the same heights. `default`:
    `bg-primary text-primary-foreground`. `secondary`: `bg-secondary` + `border-glass-edge` +
    blur. `outline`: transparent + `border`. `ghost`: transparent. `link`: `px-1`.
    `destructive`: `bg-destructive/12 text-destructive border-destructive/24` (a tint, not a
    fill). `assistant`: solid `bg-assistant text-assistant-foreground`. Disabled `opacity-50`;
    loading shows Spinner inside and keeps the width.
- [ ] **Button Group** (`button-group.tsx`)
  - **API**: `Slot` → `useRender` + `mergeProps` (upstream). Keep `orientation` and the separator.
  - **UI**: not on the board. Joined pills: outer ends `rounded-full`, inner joins square; follows
    Button's variants.
- [ ] **Toggle** (`toggle.tsx`)
  - **API**: Radix Toggle → Base UI `Toggle`; `data-[state=on]` → `data-pressed`. Keep
    `pressed` / `onPressedChange`.
  - **UI**: as a Toggle Group item: h-7 px-3 `rounded-full text-xs font-semibold`; pressed is
    `bg-accent` + `border-glass-edge` + the selected-pill shadow.
- [ ] **Toggle Group** (`toggle-group.tsx`)
  - **API**: Radix → Base UI `ToggleGroup`. Base UI's `value` is always an array, with `multiple`;
    convert `type="single"` string values both ways. Keep the SEMOSS `spacing` context.
  - **UI**: segmented track `bg-muted rounded-full p-0.5`; items h-7 px-3 `text-xs
    font-semibold`; active item `bg-accent` + glass-edge + selected-pill shadow. Not `glass`
    (see Board decisions).
- [ ] **Toaster** (`sonner.tsx`)
  - **API**: stays on `sonner`. Upstream reads `next-themes`; keep SEMOSS's `theme-provider`.
  - **UI**: `bg-popover` + blur, `border-glass-edge`, `rounded-xl` (18), `shadow-md`, `px-3.5
    py-3`, `gap-2.5`. Status icon in its status colour; title `text-sm font-semibold`,
    description `text-xs text-muted-foreground`; action is a `sm` `secondary` Button. Stacked
    toasts peek behind at 60% opacity.
- [ ] **Spinner** (`spinner.tsx`)
  - **API**: none (no primitive).
  - **UI**: 16px ring with a 25% track in `currentColor`; `foreground` by default, `ring` when
    it marks a running state. Paired label `text-sm text-muted-foreground`.
- [ ] **Alert** (`alert.tsx`)
  - **API**: none. Add the `info`, `success`, and `warning` variants beside `destructive`.
  - **UI**: `rounded-xl` (18), `px-3.5 py-3`, `gap-2.5`. Default: `bg-card` +
    `border-glass-edge`, icon in the status colour. Destructive: `bg-destructive/8` +
    `border-destructive/24`, title `text-destructive`, description `text-foreground`. Title
    `text-sm font-semibold`, description `text-xs text-muted-foreground`.
- [ ] **Progress** (`progress.tsx`)
  - **API**: Radix → Base UI `Progress` (`Track`, `Indicator`). Keep `value`. Run
    `progress.spec.tsx`.
  - **UI**: track h-2 `rounded-full bg-muted`, indicator `bg-primary`. Label row `text-xs` with
    the value `font-semibold tabular-nums`.
- [ ] **Skeleton** (`skeleton.tsx`)
  - **API**: none.
  - **UI**: `bg-muted`; lines h-3 `rounded-full`, avatars `rounded-full`, blocks `rounded-lg`.
- [ ] **Badge** (`badge.tsx`, 161 imports with Avatar, Progress, Kbd, Skeleton)
  - **API**: `Slot` → `useRender` + `mergeProps` (upstream); keep `asChild`.
  - **UI**: h-6 px-2.5 `rounded-full text-xs font-semibold`. `default` `bg-primary`;
    `secondary` `bg-secondary` + `border-glass-edge`; `outline` `border`. Status tints with
    status text: `destructive` /14, `success` /16, `warning` /18, `info` /14. Add `success`,
    `warning`, `info`. Running and Editor badges use `info`.
- [ ] **Avatar** (`avatar.tsx`)
  - **API**: Radix → Base UI `Avatar`.
  - **UI**: size-8 `rounded-full text-xs font-semibold`; fallback is a 16% `chart-N` tint with
    `chart-N` text, picked by the name; 2px ring in the page colour (see Board decisions);
    groups overlap with a `+N` on `muted`. Table rows use size-6.
- [ ] **Kbd** (`kbd.tsx`)
  - **API**: none.
  - **UI**: h-5 px-1.5, radius 6, `bg-muted`, `border`, `text-xs text-muted-foreground`.

### Lane 1B - Inputs

Files: `label.tsx`, `field.tsx`, `input.tsx`, `input-group.tsx`, `textarea.tsx`, `select.tsx`, `checkbox.tsx`, `radio-group.tsx`, `switch.tsx`, `slider.tsx`, `file-dropzone.tsx`, `form.tsx`. Order: Input before Input Group; Form last.

- [ ] **Label** (`label.tsx`)
  - **API**: drop `@radix-ui/react-label` for upstream's plain `<label>`.
  - **UI**: `text-sm font-semibold`.
- [ ] **Field** (`field.tsx`, 220 imports with Input, Input Group, Textarea)
  - **API**: upstream builds on Label and Separator; optionally wire Base UI `Field` /
    `Fieldset`. Keep every current sub-part.
  - **UI**: label → control `gap-1.5`; description `text-xs text-muted-foreground`; error
    `text-xs text-destructive`. Grid of fields `gap-x-4 gap-y-3.5`.
- [ ] **Input** (`input.tsx`)
  - **API**: plain `<input>` → Base UI `Input` (Field-aware). Keep all native props.
  - **UI**: h-9 px-3.5 `rounded-full text-sm`; `bg-glass` + blur + `border-input`.
    Focus: `border-ring` + 3px `ring/25`. Invalid: `border-destructive` + 3px `destructive/18`.
    Placeholder `muted-foreground`.
- [ ] **Input Group** (`input-group.tsx`)
  - **API**: none beyond upstream's structure. Run `input-group.test.tsx`.
  - **UI**: one field shell as Input; inner Input and Textarea go transparent with no border so
    glass is not doubled. Icon addon `muted-foreground`; shortcut addon is a Kbd.
- [ ] **Textarea** (`textarea.tsx`)
  - **API**: none.
  - **UI**: field shell with `rounded-lg` (14), `px-3.5 py-2.5`, `min-h-16`.
- [ ] **Select** (`select.tsx`, 189 imports)
  - **API**: Radix → Base UI `Select`. Base UI's `Select.Value` shows the raw value unless the
    root gets `items`; `SelectValue` (188 consumer files) must keep showing the item's label
    without consumers passing `items`. Keep `value`, `onValueChange(value)`, `placeholder`, and
    `--radix-select-trigger-width`. Positioner props move off Content.
  - **UI**: trigger is the Input shell (h-9, pill, glass, `input` border, ring focus) with a
    `muted-foreground` chevron. Popup `bg-popover` + blur, `border-glass-edge`, `rounded-lg` (14),
    `shadow-md`, `p-1`. Group label `text-xs font-semibold text-muted-foreground px-2.5 pt-1.5
    pb-0.5`. Items h-8 px-2.5 `text-sm`, radius 10 (see Board decisions); selected item
    `bg-accent` + inset `glass-edge` with a check. Separators `border`.
- [ ] **Checkbox** (`checkbox.tsx`, 80 imports with the other choice controls)
  - **API**: Radix → Base UI `Checkbox` + `Indicator`. Map `checked="indeterminate"` to the
    `indeterminate` prop; `data-[state=checked]` → `data-checked`.
  - **UI**: size-5, radius 6 (see Board decisions). Unchecked `bg-glass` + `border-input`;
    checked `bg-primary text-primary-foreground` with a 12px check; indeterminate shows a bar.
    Table rows use a size-4 variant.
- [ ] **Radio Group** (`radio-group.tsx`)
  - **API**: Radix → Base UI `RadioGroup` + `Radio`.
  - **UI**: size-5 `rounded-full bg-glass border-input`; checked `border-primary` with a size-2
    `bg-primary` dot.
- [ ] **Switch** (`switch.tsx`)
  - **API**: Radix → Base UI `Switch` + `Thumb`; `data-[state=checked]` → `data-checked`.
  - **UI**: track 40×24 `rounded-full`, `bg-muted` off and `bg-primary` on, inset 1px `border`;
    thumb size-5 white with a small drop shadow.
- [ ] **Slider** (`slider.tsx`)
  - **API**: Radix → Base UI `Slider` (`Control`, `Track`, `Indicator`, `Thumb`). Keep
    `value: number[]` in and out.
  - **UI**: track h-1 `rounded-full bg-muted`, range `bg-primary`; thumb size-5 white with a drop
    shadow and inset `border`. Value label `text-xs font-semibold tabular-nums`.
- [ ] **File Dropzone** (`file-dropzone.tsx`, SEMOSS only)
  - **API**: none.
  - **UI**: not on the board. `bg-glass`, `rounded-xl`, dashed `border-input`; drag-over
    `border-ring` + `ring/25`, not `primary/5`. File rows `rounded-lg` on `muted`.
- [ ] **Form** (`form.tsx`, SEMOSS only)
  - **API**: none; re-verify every field type it renders once the inputs above land.
  - **UI**: inherits Field and the controls.

### Lane 1C - Overlays

Files: `dialog.tsx`, `sheet.tsx`, `drawer.tsx`, `popover.tsx`, `hover-card.tsx`, `tooltip.tsx`, `dropdown-menu.tsx`, `context-menu.tsx`, `command.tsx`. Order: Dialog before Sheet and Drawer; Dropdown Menu before Context Menu; Command last, after 1B Input Group.

- [ ] **Dialog** (`dialog.tsx`, 179 imports)
  - **API**: Radix → Base UI `Dialog` (`Backdrop`, `Popup`). Keep `showCloseButton`, the
    focus and dismiss props (Gate 1.0 bridge), and SEMOSS's flex-column layout with
    `max-h-[calc(100dvh-2rem)]` scrolling and a stable scrollbar gutter.
  - **UI**: backdrop `bg-scrim` (already uncommitted). Popup `bg-popover` + blur,
    `border-glass-edge`, `rounded-2xl` (22), `shadow-md`, `p-5`, `gap-3.5`, width 440 default.
    Title `text-lg font-semibold`, description `text-sm text-muted-foreground`; close is a
    `ghost` icon Button. Footer: `secondary` Cancel, then the primary action last.
- [ ] **Sheet** (`sheet.tsx`)
  - **API**: upstream is Base UI `Dialog` with a `side` prop. Keep `side` values and
    `aria-describedby={undefined}`.
  - **UI**: `bg-popover` + blur, `border-glass-edge`, `rounded-2xl`, `shadow-md`, `p-3.5`,
    `gap-2.5`, inset from the viewport edge; title `text-base font-semibold`; over `bg-scrim`.
- [ ] **Drawer** (`drawer.tsx`)
  - **API**: `vaul` → Base UI `Drawer` (upstream). Replace the `data-[vaul-drawer-direction=*]`
    classes with Base UI's side attributes; keep the export names.
  - **UI**: not on the board; as Sheet, with a `muted` grab handle on the bottom drawer.
- [ ] **Popover** (`popover.tsx`)
  - **API**: Radix → Base UI `Popover` (`Positioner`, `Popup`). Alias
    `--radix-popover-trigger-width` (21 consumer uses).
  - **UI**: the board's shared popup glass: `bg-popover` + blur, `border-glass-edge`,
    `rounded-lg` (14), `shadow-md`.
- [ ] **Hover Card** (`hover-card.tsx`)
  - **API**: Radix HoverCard → Base UI `PreviewCard`.
  - **UI**: shared popup glass, as Popover.
- [ ] **Tooltip** (`tooltip.tsx`, 225 imports with menus)
  - **API**: Radix → Base UI `Tooltip`. Keep SEMOSS's built-in provider with delay 0; map
    `delayDuration` (4 files) to `delay`.
  - **UI**: inverted: `bg-foreground text-background`, `text-xs font-semibold`, `px-2.5 py-1.5`,
    radius 10, with an 8px arrow in `foreground`.
- [ ] **Dropdown Menu** (`dropdown-menu.tsx`)
  - **API**: Radix → Base UI `Menu` (sub-menus, checkbox and radio items, groups). Positioner
    props move off Content; keep SEMOSS's extra exports.
  - **UI**: popup glass, `rounded-lg`, `p-1`, about 200px wide. Items h-8 px-2.5 `text-sm`,
    radius 10; icons `muted-foreground`; shortcut is a Kbd; highlighted item `bg-accent` + inset
    `glass-edge`; destructive item `text-destructive`; separators `border`.
- [ ] **Context Menu** (`context-menu.tsx`)
  - **API**: `radix-ui` umbrella → Base UI `ContextMenu`.
  - **UI**: identical to Dropdown Menu.
- [ ] **Command** (`command.tsx`, 31 imports)
  - **API**: stays on `cmdk`; upstream builds the input on Input Group, so land it after 1B Input Group. `CommandDialog` inherits Dialog.
  - **UI**: `bg-popover` + blur, `border-glass-edge`, `rounded-xl` (18), `shadow-md`. Search row
    h-11 px-3.5 with a `muted-foreground` icon and an `esc` Kbd. Group labels and items as Select;
    a footer row `text-xs text-muted-foreground` with ↑ ↓ ↵ Kbd hints.

### Lane 1D - Data display

Files: `card.tsx`, `item.tsx`, `table.tsx`, `tree-view.tsx`, `code.tsx`, `code-editor.tsx`, `code-diff-editor.tsx`, `diff-code-editor.tsx`, `markdown.tsx`, `markdown-math.tsx`, `agent-user-input-card.tsx`, `calendar.tsx`, `stepper.tsx`. Order: Card first; the rest in any order.

- [ ] **Card** (`card.tsx`, 71 imports with Tabs)
  - **API**: none (no primitive). Keep `CardAction` and the SEMOSS sub-parts.
  - **UI**: `bg-card` + blur, `border-glass-edge`, `rounded-2xl` (22), `shadow-md`, `px-5 py-4`,
    `gap-3`. Title `text-base font-semibold`, description `text-sm text-muted-foreground`. Icon
    tile size-10 `rounded-md` in a 14% `chart-N` tint. Metric values `text-xl font-semibold`
    with `text-xs text-muted-foreground` labels.
- [ ] **Item** (`item.tsx`)
  - **API**: `Slot` → `useRender` + `mergeProps` (upstream).
  - **UI**: Settings link cards: `bg-glass` + blur, `border-glass-edge`, `shadow-xs`,
    `rounded-lg` (14). Title `font-semibold`, description `text-xs text-muted-foreground`, media
    tile size-7 radius 6 in a 16% status or chart tint.
- [ ] **Table** (`table.tsx`, 53 imports)
  - **API**: none.
  - **UI**: frame `rounded-xl` (18), `border`, `bg-card`. Header cells `text-xs font-semibold
    text-muted-foreground`, `px-3 py-2.5`; body cells `text-sm px-3 py-2.5`; names
    `font-semibold`, dates `text-muted-foreground`; selected row `bg-accent`. Footer `text-xs
    text-muted-foreground px-3 py-2`. Figures `tabular-nums`.
- [ ] **Tree View** (`tree-view.tsx`, SEMOSS only)
  - **API**: `Slot` → the Gate 1.0 bridge helper. Run `tree-view.spec.tsx`.
  - **UI**: not on the board. Rows h-8 radius 10, hover and selected `bg-accent` + inset
    `glass-edge`, icons `muted-foreground`.
- [ ] **Code** (`code.tsx`, SEMOSS only)
  - **API**: none.
  - **UI**: not on the board. `card` frame `rounded-xl`, `bg-muted` body, `text-xs` mono; check
    both Shiki themes on translucent `card`.
- [ ] **Code Editor**, **Code Diff Editor**, **Diff Code Editor** (`code-editor.tsx`,
      `code-diff-editor.tsx`, `diff-code-editor.tsx`, SEMOSS only)
  - **API**: none; `diff-code-editor.tsx` is only a re-export (keep or fold).
  - **UI**: Monaco on an opaque frame inside a `card`, `rounded-xl`.
- [ ] **Markdown**, **Markdown Math** (`markdown.tsx`, `markdown-math.tsx`, SEMOSS only)
  - **API**: none. Run `markdown.spec.tsx`.
  - **UI**: code blocks through Code and tables through Table; no ad-hoc colours.
- [ ] **Agent User Input Card** (`agent-user-input-card.tsx`, SEMOSS only)
  - **API**: none.
  - **UI**: `card` surface; inner blocks on `border` and `muted`, never a third translucent
    layer; agent accents `assistant`.
- [ ] **Calendar** (`calendar.tsx`)
  - **API**: upstream wants the latest `react-day-picker` plus `date-fns`; stay on v9 unless a
    maintainer adds them.
  - **UI**: not on the board. `card` surface `rounded-2xl`; days size-8 `rounded-full`, selected
    `bg-primary`, today `bg-accent`.
- [ ] **Stepper** (`stepper.tsx`, SEMOSS only)
  - **API**: none.
  - **UI**: not on the board. Step dots size-8 `rounded-full`; current `primary`, done
    `success` tint, upcoming `muted`; connector `border`.

### Lane 1E - Navigation and layout

Files: `tabs.tsx`, `breadcrumb.tsx`, `accordion.tsx`, `collapsible.tsx`, `pagination.tsx`, `separator.tsx`, `scroll-area.tsx`, `resizable.tsx`, `direction.tsx`, `loading-screen.tsx`, `sidebar.tsx`. Order: Accordion before Collapsible; Sidebar last.

- [ ] **Tabs** (`tabs.tsx`)
  - **API**: Radix → Base UI `Tabs` (`List`, `Tab`, `Panel`, optional `Indicator`). Keep
    `TabsTrigger` and `TabsContent` names over `Tab` and `Panel`; `data-[state=active]` → Base
    UI's active attribute.
  - **UI**: list `bg-muted rounded-full p-0.5`; tabs h-8 px-3.5 `rounded-full text-sm
    font-semibold`, inactive `text-muted-foreground`, active `bg-accent` + inset `glass-edge` +
    selected-pill shadow. Toolbar tabs (AppEditor) are h-7 px-2.5 `text-xs`. The `line` variant
    keeps its underline.
- [ ] **Breadcrumb** (`breadcrumb.tsx`, 58 imports with Accordion, Sheet)
  - **API**: `Slot` → `useRender` on `BreadcrumbLink`; keep `asChild`.
  - **UI**: `text-sm text-muted-foreground`, `gap-1.5`; current page `text-foreground
    font-semibold`; separators `muted-foreground`.
- [ ] **Accordion** (`accordion.tsx`)
  - **API**: Radix → Base UI `Accordion`. Base UI's `value` is an array with `multiple`; convert
    `type="single" | "multiple"` and `collapsible`. Alias `--radix-accordion-content-height`.
  - **UI**: rows `py-2.5 px-0.5` divided by `border`; trigger `text-sm font-semibold` with a
    `muted-foreground` chevron; content `text-sm text-muted-foreground`. No surface of its own.
- [ ] **Collapsible** (`collapsible.tsx`)
  - **API**: Radix → Base UI `Collapsible`; keep the `CollapsibleContent` name over `Panel`.
    Alias `--radix-collapsible-content-height`.
  - **UI**: as Accordion.
- [ ] **Pagination** (`pagination.tsx`)
  - **API**: none beyond upstream's structure.
  - **UI**: Previous and Next are `sm` `ghost` Buttons; pages size-8 `rounded-full text-sm
    font-semibold`, current page `bg-accent` + inset `glass-edge`; `gap-0.5`.
- [ ] **Separator** (`separator.tsx`)
  - **API**: Radix → Base UI `Separator`.
  - **UI**: 1px `bg-border`.
- [ ] **Scroll Area** (`scroll-area.tsx`)
  - **API**: Radix → Base UI `ScrollArea`.
  - **UI**: not on the board. Thumb `muted-foreground` at low opacity, `rounded-full`, no track.
- [ ] **Resizable** (`resizable.tsx`)
  - **API**: stays on `react-resizable-panels` v3; upstream targets v4, so take only its classes.
  - **UI**: not on the board. Handle is a 1px `border` line; focus `ring` in place of
    `ring-offset`.
- [ ] **Direction** (`direction.tsx`)
  - **API**: `radix-ui` → Base UI `DirectionProvider`; keep the export name.
  - **UI**: none.
- [ ] **Loading Screen** (`loading-screen.tsx`, SEMOSS only)
  - **API**: none.
  - **UI**: `bg-background/50` → `bg-scrim`; drop the arbitrary `z-[1501]`; Spinner centred.
- [ ] **Sidebar** (`sidebar.tsx`)
  - **API**: the 17 `Slot` parts → upstream's `useRender`; keep every export and `asChild`. Land
    last: after 1C Sheet and Tooltip, 1B Input, 1A Skeleton, and Separator.
  - **UI**: the AppEditor side panel: `bg-sidebar` + blur, `border-glass-edge`, `shadow-lg`,
    `rounded-lg` (14), nav `gap-1.5 py-2.5`. Make the inset `SidebarProvider` wrapper
    transparent so the scene shows; map `bg-sidebar-primary` to `primary`. Active item
    `bg-sidebar-accent` + inset `glass-edge`.
  - **UI, floating nav variant**: the page artboards' app nav. It is flush left, full height,
    square on the left and `rounded-r-2xl` (0 22 22 0), `card` + blur, `border-glass-edge`, `p-3
    gap-1` (Collab: `px-3 py-4`). Items are `h-9 px-2.5 gap-2.5 rounded-md text-sm`, active
    `popover` + inset `glass-edge` + `font-semibold`. Group labels are 12px semibold muted. Widths
    differ per host: client drawer 288px over the page with no scrim, Playground 300px, Collab
    264px. Expose it as a `variant` on `Sidebar`, so the three hosts drop their local navs.

### Lane 1F - In flight

Files: `typography.tsx`, `theme.ts`, `theme-provider.tsx`, `chart-tokens.ts`. Order: Already uncommitted on this branch; finish and land.

- [ ] **Typography** (`typography.tsx`, SEMOSS only)
  - **API**: none.
  - **UI**: in progress (uncommitted); roles and `Overline` follow the Typography artboard. The board's section titles are `text-base font-semibold`, captions `text-xs
    text-muted-foreground`.
- [ ] **Theme**, **Theme Provider**, **Chart Tokens** (`theme.ts`, `theme-provider.tsx`,
      `chart-tokens.ts`)
  - **API**: none.
  - **UI**: in progress (uncommitted); values come from the Tokens and Charts artboards.

### Gate 1.9 - Phase 1 exit

- [ ] Every component task above is checked.
- [ ] `pnpm --filter @semoss/ui build` and `pnpm --filter @semoss/ui test` pass.
- [ ] Every shared lib and host passes `tsc --noEmit` through the bridge, with no consumer edits.
- [ ] Playground shows each component next to its board section, matching in light, dark, and
      reduced transparency.

### Available upstream, not in the inventory

`base-vega` also has Alert Dialog, Combobox, and Empty; DESIGN.md also lists Input OTP, Native
Select, Menubar, and Navigation Menu. Add one only when a consumer needs it, from its upstream item,
styled like its nearest board sibling.

### Phase 1 verify

```bash
pnpm exec biome check libs/ui
pnpm --filter @semoss/ui test
pnpm --filter @semoss/ui build
pnpm --filter @semoss/client exec tsc --noEmit   # catches broken Radix props in a consumer
pnpm --filter @semoss/playground dev
```

In playground, put the component next to its board section and compare in light and dark, with
reduced transparency emulated, by keyboard only, and against DESIGN.md's Definition of Done.

```bash
# Radix imports left in libs/ui: should reach zero
grep -rlE "from ['\"](./libs/ui/@radix-ui|radix-ui|vaul)" libs/ui/src | wc -l
# Components with glass applied: should grow
grep -rlE "backdrop-blur|bg-glass" libs/ui/src/next | wc -l
```

## Phase 2 - Shared libraries

Six lanes in parallel, each owning one library's `src/` (libs/shared splits into 2A and 2B). Paths
in a lane are relative to that library unless they start at the repo root.

### Lanes 2A and 2B - @semoss/shared

Two lanes. They own separate folders, so they run
in parallel:

- **2A shared core** owns everything in `src/` except `src/features/flow/`.
- **2B flow kit** owns `src/features/flow/` and the `./flow` export.

The board is the source of truth (artifact `47ec8ca3-2e86-4b0a-855c-c91227b16650`). Re-read the
artboard a task names before starting it. Sections follow the
[lane template](#lane-template-phases-2-and-3).

#### Lane 2A - Shared core

Starts once the libs/ui components it uses have landed (Phase 1). It needs Button, Select, Dialog,
Dropdown Menu, Context Menu, Toggle Group, Tabs, Table, and Badge most.

##### 2A API: off the bridge

- [ ] **`asChild` → `render`** (34 files). Largest folders: `components/file` (6),
      `components/agent` (6), `components/notebook` (5), `components/mcp` (3),
      `components/auditlog` (3).
- [ ] **Focus and dismiss props** (2): `components/file/file-explorer-context-menu.tsx`,
      `components/cell-output/cell-output-block.tsx`.
- [ ] **`data-[state=*]` classes** (1): `components/prompts/prompt-selector.tsx`.
- [ ] **`--radix-*` variables** (3): `components/project/project-select.tsx`,
      `components/engine/engine-select.tsx`, `components/auditlog/audit-log-filter.tsx` →
      `--anchor-width` / `--available-height`.
- [ ] **`type="single"` → array `value`** (5): `components/file/file-explorer-header.tsx`,
      `components/agent/form/agent-hooks-field.tsx`, `components/members/user-source-toggle.tsx`,
      `components/model-usage-limit/usage-limit-guide.tsx`,
      `components/model-usage-limit/model-usage-limit-editor.tsx`.
- [ ] **`SelectValue` labels → `items`** (5): `import-edit-metamodel.tsx`, `members-table.tsx`,
      `model-usage-rule-row.tsx`, `audit-logs-timeline.tsx`, `audit-logs-data-table.tsx`.

```bash
X="--exclude-dir=node_modules --include=*.tsx --include=*.ts"
grep -rlE "asChild|onOpenAutoFocus|onCloseAutoFocus|onEscapeKeyDown|onInteractOutside|onPointerDownOutside|forceMount|data-\[state=|--radix-|type=\"(single|multiple)\"" $X libs/shared/src | grep -v "/features/flow/" | wc -l   # → 0
```

##### 2A UI: match the board

- [ ] **Login** (`components/login-page.tsx`, `components/form/login-form.tsx`): the
      `login-*` tokens and `.semoss-login-*` rules are gone; rebuild on Card, Field, Input, and
      Button over the scene. Drop `font-bold` in `login-form.tsx`. Matches the Landing
      artboard.
- [ ] **Audit log** (`components/auditlog/*`): the timeline's `#94a3b8` / `#475569` strokes →
      `muted-foreground` at 55%; raw palette in `audit-logs-data-table.tsx` and
      `audit-logs-detail-drawer.tsx` → status tints; table on the board's Table spec. Matches the
      Governance artboard.
- [ ] **MCP card** (`components/mcp/mcp-card.tsx`): raw palette → `chart-N` tints; Card spec.
      Matches ModelCatalog.
- [ ] **Members** (`components/members/*`): `PersonIdentity` avatars follow the board's Avatar
      (16% `chart-N` fallback); the table follows Table. Matches Settings.
- [ ] **`-primary` review** (23 files): keep it for the main action; selection → `ring`,
      informational → `info`.
- [ ] **Hex** (25 files): move to tokens, except the intentional exceptions (brand marks in
      `connector-brand-icon.tsx` and `assets/img/*`, Monaco language themes in
      `components/monaco/*`). List each exception in DESIGN.md's carve-outs.
- [ ] **Backdrop**: compare `src/assets/img/backdrops/dusk.svg` and `night.svg` with the board's
      scene in light and dark.

```bash
grep -rlE "font-bold|\b(bg|text|border|fill|stroke|ring)-(slate|gray|zinc|neutral|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-[0-9]{2,3}|#94a3b8|#475569" $X libs/shared/src | wc -l   # → 0
```

##### 2A Verify

```bash
pnpm exec biome check libs/shared
pnpm --filter @semoss/shared test
pnpm --filter @semoss/client type-check
```

#### Lane 2B - Flow kit

A new folder, `src/features/flow/`, exported as `@semoss/shared/flow` so apps without a canvas do
not pull in xyflow. It is one kit for Automation (3A) and the client's metamodel, dependency map,
catalog graph, and agent activity (3B-4), built from the FlowKit artboard
(`project/compact/FlowKit.dc.html`, light and dark).

Starts after Gate 1.0 (it needs `surfaceVariants`) and 1A Badge. Blur stays in libs/ui: every
surface below comes from `surfaceVariants` or a libs/ui component, never from copied glass
classes. Files are named `flow-<what>.tsx`; each export gets TSDoc.

##### Setup

- [ ] **Add `@xyflow/react`** as a peer dependency of libs/shared, and add the `./flow` entry to
      `exports`. Hosts pin `^12.0.4` (automation) and `^12.3.6` (client); pick one range. A
      maintainer runs the install, since it changes `pnpm-lock.yaml`.
- [ ] **`flow-tokens.ts`**: the category → `chart-N` family map shared by Automation steps and
      Ontology types (the Ontology families), plus status → token (`ring`, `success`,
      `destructive`, `warning`, `muted`). This replaces `packages/automation/.../flow-colors.ts`
      and `domain/automation-display.ts` colours in 3A.

##### Parts

- [ ] **FlowNode** (`flow-node.tsx`)
  - **API**: a presentational node body for xyflow `NodeProps`; props `icon`, `category`,
    `title`, `state` (`idle` | `selected` | `on-path` | `running` | `done` | `failed` |
    `waiting` | `dimmed`), and an `actions` slot for the hover toolbar.
  - **UI**: h-14, `px-3`, `gap-2.5`, `rounded-xl` (18), card surface with `shadow-md`; icon tile
    size-8 `rounded-md` in a 14% category tint; title `text-sm font-semibold`. Hover shows a
    popover pill toolbar of size-6 icon buttons. Selected: 2px `ring` + 6px `ring/18`. On
    selected path: 2px `primary`. Running: 2px `ring`, a `ring` glow, and a conic `ring` sweep
    behind; status icon in `ring`. Done, failed, waiting: 2px `success/70`, `destructive/75`,
    `warning/70` with the matching icon. Dimmed: 25% opacity.
- [ ] **MetamodelTableNode** (`flow-table-node.tsx`)
  - **API**: table name, icon, and columns (`name`, `type`, `key`: `pk` | `fk` | none, `ref`);
    props for a selected state and a highlighted (search match) column.
  - **UI**: card surface `rounded-xl`; header h-12 on `muted` with a category tile and an
    overflow icon button; rows h-9 (h-12 when an FK shows its `→ table.column` reference)
    `text-xs`, key marker `font-semibold` (`ring` for PK, `muted-foreground` for FK), type
    `muted-foreground`; a matching row gets `ring/12`. Selected adds the `ring` focus ring.
- [ ] **FlowEdge** (`flow-edge.tsx`)
  - **API**: an xyflow custom edge with `kind`: `default` | `selected-path` | `running` |
    `done` | `failed` | `waiting` | `manual` | `access-gap` | `delegated`.
  - **UI**: default `muted-foreground` at 55%; selected path `primary`; running `ring`; done
    `success`; failed and access gap `destructive`; waiting `warning`; manual dashed `6 4`;
    delegated `success` with a key marker.
- [ ] **FlowHandle** (`flow-handle.tsx`)
  - **API**: wraps xyflow `Handle`; `variant`: `input` | `add` | `automatic` | `delegated`, plus
    an `open` state for `add`.
  - **UI**: input is a size-2 `muted-foreground` dot with a 2px page-colour ring. Add is a size-7
    popover circle with a `muted-foreground` plus; open adds `border-ring` + 4px `ring` halo.
    Automatic is size-6 popover; delegated is size-6 popover with a `success` icon.
- [ ] **FlowTrigger and FlowBranch** (`flow-trigger.tsx`, `flow-branch.tsx`)
  - **API**: trigger node and a condition list with one handle per branch plus an Else.
  - **UI**: trigger is a size-11 card tile `rounded-md` with a 2px `success/50` border and a
    `success` icon. Branch is a card `rounded-xl px-3 py-2.5`; rows h-6 `text-xs` with the
    condition in `foreground`, the index `font-semibold muted-foreground`, and a size-2 handle
    dot; Else in `muted-foreground`.
- [ ] **FlowGroup** (`flow-group.tsx`)
  - **API**: `collapsed` boolean, a label chip, and a step count.
  - **UI**: h-18 `rounded-xl`. Collapsed: 2px dashed `border` on `muted`. Expanded: 2px `primary`
    at 22% over a 3% `primary` wash. Label is an h-6 popover pill `text-xs font-semibold` with
    the count in `muted-foreground`.
- [ ] **FlowControls** (`flow-controls.tsx`)
  - **API**: zoom in, zoom out, fit; replaces xyflow `Controls` / `ControlButton`.
  - **UI**: a `glass` pill `p-0.5` with size-7 ghost icon buttons.
- [ ] **FlowBackground** (`flow-background.tsx`)
  - **API**: wraps xyflow `Background`.
  - **UI**: dot grid in `border` over the scene; no opaque canvas fill.
- [ ] **FlowMinimap** (`flow-minimap.tsx`)
  - **API**: wraps xyflow `MiniMap`.
  - **UI**: card surface, radius 10 (see the libs/ui Board decisions); node marks
    `muted-foreground` at 40%; viewport `ring` 1.5px.
- [ ] **FlowDeleteButton** (`flow-delete-button.tsx`)
  - **API**: edge or node delete affordance.
  - **UI**: size-5 popover circle, `muted-foreground` icon.
- [ ] **FlowStatusBadge** (`flow-status-badge.tsx`)
  - **API**: `status`: `waiting` | `running` | `needs-input` | `done` | `failed` | `skipped` |
    `interrupted` | `cancelled`, plus the access badges. Built on libs/ui `Badge`.
  - **UI**: libs/ui Badge (h-6 pill `text-xs font-semibold`). Waiting, skipped, and cancelled are
    `muted` with `muted-foreground`; running is a 14% tint with `info` text; needs input and
    interrupted are `warning` at 16%; done `success` at 16%; failed `destructive` at 14%.
- [ ] **Story or fixture**: one canvas that renders every part and state, for the side-by-side
      board check in light, dark, and reduced transparency.

##### 2B Verify

```bash
pnpm exec biome check libs/shared/src/features/flow
pnpm --filter @semoss/shared test
pnpm --filter @semoss/automation type-check
pnpm --filter @semoss/client type-check
```

### Lane 2C - @semoss/workbench

It owns `libs/workbench/src/` and runs
in parallel with the other Phase 2 lanes. libs/panels (2D) builds on this package, so re-check
panels visually once this lane lands. Sections follow the
[lane template](#lane-template-phases-2-and-3); the board is the source of truth.

Starts once Dropdown Menu, Context Menu, Command, Sheet, Tooltip, Resizable, and Tabs have landed
in libs/ui.

#### 2C API: off the bridge

- [ ] **`asChild` → `render`** (10 files): `components/dock` (3), `components/menu` (2),
      `components/command` (2), `components/chrome` (2), `components/mobile` (1).
- [ ] **Focus and dismiss props** (3): `components/menu/workbench-context-menu-content.tsx`,
      `components/menu/workbench-menus.tsx`, `components/command/workbench-command-palette.tsx`.
- [ ] **`data-[state=*]` and `--radix-*`** (1): `components/menu/workbench-menus.tsx` → Base UI
      attributes and `--anchor-width` / `--available-height`.

```bash
X="--exclude-dir=node_modules --include=*.tsx --include=*.ts"
grep -rlE "asChild|onOpenAutoFocus|onCloseAutoFocus|onEscapeKeyDown|onInteractOutside|onPointerDownOutside|forceMount|data-\[state=|--radix-" $X libs/workbench/src | wc -l   # → 0
```

#### 2C UI: match the board

- [ ] **Stage and busy scrim** (`components/dock/workbench-stage.tsx`): `bg-black/50` →
      `bg-scrim` (the known debt in [AGENTS.md](./libs/workbench/AGENTS.md#styling)).
- [ ] **Chrome and dock**: the workbench is the AppEditor artboard. Side panels use the libs/ui
      Sidebar surface (`sidebar` + blur, `border-glass-edge`, `shadow-lg`, `rounded-lg`); toolbar
      tabs are h-7 `text-xs` pills; the stage stays a single translucent layer, never a third.
- [ ] **Menus and command palette**: the libs/ui Menu and Command specs, with no local overrides.
- [ ] **`-primary` review** (1 file).

#### 2C Verify

```bash
pnpm exec biome check libs/workbench
pnpm --filter @semoss/workbench test
pnpm --filter @semoss/client type-check
pnpm --filter @semoss/playground type-check
```

Compare the workbench in client and playground against the AppEditor artboard in light, dark,
and reduced transparency.

### Lane 2D - @semoss/panels

It owns `libs/panels/src/` and runs in
parallel with the other Phase 2 lanes. It builds on libs/workbench (2C) and libs/shared (2A); its
files are separate, so start together and re-check visually after they land. Sections follow the
[lane template](#lane-template-phases-2-and-3); the board is the source of truth.

Starts once Select, Tabs, Card, and Field have landed in libs/ui.

#### 2D API: off the bridge

- [ ] **`asChild` → `render`** (5 files): `components/mcp` (4), `components/views` (1).
- [ ] **`SelectValue` labels → `items`** (4): `components/file-view-control.tsx`,
      `components/mcp/mcp-tool-detail.tsx`, `components/mcp/mcp-parameter-card.tsx`,
      `components/mcp/mcp-metadata-editor.tsx`.

```bash
X="--exclude-dir=node_modules --include=*.tsx --include=*.ts"
grep -rlE "asChild|data-\[state=|--radix-" $X libs/panels/src | wc -l   # → 0
```

#### 2D UI: match the board

- [ ] **File panels and views**: panels sit inside the workbench's single translucent layer, so
      they use `border` and spacing, never another card (two layers deep at most). Matches the
      AppEditor artboard.
- [ ] **MCP panels** (`components/mcp/*`): parameter and metadata cards use the board's Card and
      Field specs; tool status uses Badge status tints.
- [ ] **`-primary` review** (3 files).

#### 2D Verify

```bash
pnpm exec biome check libs/panels
pnpm --filter @semoss/panels test
pnpm --filter @semoss/client type-check
pnpm --filter @semoss/collaboration type-check
```

### Lane 2E - @semoss/renderer

It owns `libs/renderer/src/` and runs in
parallel with the other Phase 2 lanes. Sections follow the
[lane template](#lane-template-phases-2-and-3); the board is the source of truth.

The [styling carve-out](./libs/renderer/AGENTS.md#invariants) still holds: `block-defaults/**/*Block.tsx` may
render user-configured colours, fonts, and sizes. Only the defaults and the renderer's own chrome
(toolbars, menus, editors, settings panels, cells) move to the board. Block and cell definition
shapes are a runtime contract: change no JSON shape.

Starts once Select, Accordion, Toggle Group, Dialog, Popover, and Field have landed in libs/ui.

#### 2E API: off the bridge

- [ ] **`asChild` → `render`** (9 files): `components/block-defaults` (5),
      `components/cell-defaults` (3), `components/shared` (1).
- [ ] **`data-[state=*]`** (1): `block-defaults/accordion-block/AccordionBlock.tsx`.
- [ ] **`--radix-*` variables** (4): `cell-defaults/shared/transformation/column-transformation-field.tsx`,
      `cell-defaults/shared/transformation/multi-cell-column-transformation-field.tsx`,
      `shared/data-import-form-modal.tsx`, `block-defaults/select-block/SelectBlock.tsx`.
- [ ] **`type="single"` → array `value`** (4): `text-to-sql-cell.tsx`,
      `date-difference-transformation-cell.tsx`, `AccordionBlock.tsx`, `ToggleButtonBlock.tsx`.
      The block JSON keeps its current shape; convert in the component.
- [ ] **`SelectValue` labels → `items`** (16), mostly in `cell-defaults/*` (data import,
      notebook import, filter data, column type, join, the transformation inputs, text to SQL).

```bash
X="--exclude-dir=node_modules --include=*.tsx --include=*.ts"
grep -rlE "asChild|onOpenAutoFocus|onCloseAutoFocus|onEscapeKeyDown|onInteractOutside|forceMount|data-\[state=|--radix-|type=\"(single|multiple)\"" $X libs/renderer/src | wc -l   # → 0
```

#### 2E UI: match the board

- [ ] **Overlay blocks**: `block-defaults/modal-block/ModalBlock.tsx` and
      `popover-block/PopoverBlock.tsx` use `bg-black/N` → `bg-scrim`, on the libs/ui Dialog and
      Popover surfaces.
- [ ] **Cells**: transformation inputs drop `font-bold` (`transformation-cell-input.tsx`,
      `transformation-multi-cell-input.tsx`); `llm-cell.tsx` raw palette → tokens.
- [ ] **Block defaults**: the default look of each block (with no user style set) matches the
      matching libs/ui component on the board. `RatingsBlock.tsx` raw palette → tokens unless it
      is a user value.
- [ ] **Hex** (19 files): mostly `testing/**/*.spec.tsx` fixtures and icon art (for example
      `code-cell/icons/MarkdownIcon.tsx`), which stay. Move any hex in chrome to tokens.
- [ ] **`-primary` review** (9 files).

#### 2E Verify

```bash
pnpm exec biome check libs/renderer
pnpm --filter @semoss/renderer test
pnpm --filter @semoss/client type-check
```

Open a saved app with each block type in client and compare against the board's components.

### Lane 2F - @semoss/connectors

It owns `libs/connectors/src/` and runs
in parallel with the other Phase 2 lanes. Sections follow the
[lane template](#lane-template-phases-2-and-3); the board is the source of truth.

Starts once Popover, Select, Tabs, Dropdown Menu, and Item have landed in libs/ui.

#### 2F API: off the bridge

- [ ] **`asChild` → `render`** (11 files), spread across `mail/*`, `microsoft/teams/*`, and
      `components/*` (`tool-outcome-panel.tsx`, `connector-item-menu.tsx`,
      `connector-icon-button.tsx`).
- [ ] **Focus and dismiss props** (1): `microsoft/teams/teams-channel-picker.tsx`.
- [ ] **`data-[state=*]`** (2): `mail/mailbox-view.tsx`, `components/connector-tabs-trigger.tsx`.
- [ ] **`--radix-*` variables** (2): `mail/mail-folder-picker.tsx`,
      `microsoft/teams/teams-channel-picker.tsx`.
- [ ] **`SelectValue` labels → `items`** (2): `mail/mailbox-view.tsx`,
      `components/connector-calendar.tsx`.

```bash
X="--exclude-dir=node_modules --include=*.tsx --include=*.ts"
grep -rlE "asChild|onOpenAutoFocus|onCloseAutoFocus|onEscapeKeyDown|onInteractOutside|forceMount|data-\[state=|--radix-" $X libs/connectors/src | wc -l   # → 0
```

#### 2F UI: match the board

- [ ] **Pickers and menus**: folder and channel pickers use the board's Select / Menu popup
      (popover glass, h-8 items, `accent` highlight).
- [ ] **Connector rows and tabs**: rows follow Item (glass link-card); tabs follow the board's
      Tabs (`muted` track, `accent` active pill).
- [ ] **Mail and calendar views**: lists use Table and `border` dividers inside one surface.
- [ ] **`-primary` review** (12 files).

#### 2F Verify

```bash
pnpm exec biome check libs/connectors
pnpm --filter @semoss/connectors test
pnpm --filter @semoss/collaboration type-check
pnpm --filter @semoss/playground type-check
```

## Phase 3 - Host apps

One lane per host, in parallel; client and collaboration split into sub-lanes that own disjoint
folders. Paths in a lane are relative to that package unless they start at the repo root.

### Lane 3A - @semoss/automation

It owns `packages/automation/src/` and
runs in parallel with the other host lanes. It follows the
[lane template](#lane-template-phases-2-and-3). The board is the source of truth:
the Automation and FlowKit artboards, light and dark.

Starts once the libs/shared flow kit (2B) and shared core (2A) have landed. Client and
collaboration embed `@semoss/automation/flow-preview`, so they check their previews after this
lane.

#### 3A API: off the bridge

- [ ] **`asChild` → `render`** (16 files).
- [ ] **Dismiss props** (1), **`type="single"`** (1), **`SelectValue` → `items`** (8).
- [ ] **`--radix-*` variables** (4), including `canvas-editor/forms/jev-route-editor.tsx`,
      `forms/project-select.tsx`, `forms/pptx-template-select.tsx`, and
      `canvas-editor/automation-scope-explorer.tsx`.

```bash
X="--exclude-dir=node_modules --exclude-dir=dist --include=*.tsx --include=*.ts"
grep -rlE "asChild|onOpenAutoFocus|onCloseAutoFocus|onEscapeKeyDown|onInteractOutside|forceMount|data-\[state=|--radix-|type=\"(single|multiple)\"" $X packages/automation/src | wc -l   # → 0
```

#### UI: the flow kit

Replace local flow styling with the libs/shared flow kit (2B). Matches the FlowKit and Automation
artboards.

- [ ] **Nodes** (`canvas-editor/nodes/*`): `automation-node.tsx` → `FlowNode` (all states);
      `trigger-node.tsx` → `FlowTrigger`; `branch-node.tsx` → `FlowBranch`; `loop-node.tsx` and
      `automation-node-group.tsx` → `FlowGroup`.
- [ ] **Edges and handles**: `deletable-edge.tsx` → `FlowEdge` + `FlowDeleteButton`; add-step and
      input handles → `FlowHandle`.
- [ ] **Canvas** (`canvas-editor/automation-canvas.tsx`): the `#94a3b8` / `#475569` strokes →
      `FlowEdge` default (`muted-foreground` at 55%); dot grid, minimap, and zoom → the kit's
      background, minimap, and controls.
- [ ] **Colours**: `canvas-editor/flow-colors.ts` and `domain/automation-display.ts` → the kit's
      category and status map. Running `blue-500` → `ring`; done `emerald-500` → `success`;
      skipped `slate-*` → `muted`; interrupted `amber-*` → `warning`; legacy step colours
      (`blue-600`, `purple-600`, …) → `chart-N` by family, the same palette as Ontology.
- [ ] **Flow preview** (`features/flow-preview/*`): `automation-flow-node.tsx` and
      `automation-flow-controls.tsx` → kit parts. This is the exported preview that client and
      collaboration embed.
- [ ] **Agent run** (`components/agent-run/agent-run-graph.tsx`): kit nodes and `FlowStatusBadge`.

#### UI: the rest

- [ ] **Scene**: `src/index.css` imports only `@semoss/ui/globals.css`; add
      `@semoss/shared/globals.css` so the backdrop paints.
- [ ] **Onboarding tour** (`components/form-editor/onboarding-tour.tsx`): `hsl(var(--primary))`
      does nothing on hex or rgb tokens; use the token.
- [ ] **Raw palette** in `canvas-editor/undo-banner.tsx`, `forms/project-select.tsx`, and
      `node-edit-drawer.tsx` → Alert and Badge tints.
- [ ] **Node edit drawer**: Sheet spec.
- [ ] **`-primary` review** (25 files): on a canvas, selected is `ring` and on-path is `primary`.

#### 3A Pages

##### Automation - the flow editor

The artboard is `project/compact/Automation.dc.html`, with its dark twin in `compact-dark/`. The
client hosts this editor: its top bar (`Breadcrumb` Automation Catalog › Weekly energy report ›
Edit, plus Share) comes from client 3B-5's shell. Everything below the bar is this lane.

- **Files**: `canvas-editor/automation-dock-layout.tsx`, `automation-canvas.tsx`,
  `add-node-menu.tsx`, `run-banner.tsx`, `node-edit-drawer.tsx`, `automation-version-history.tsx`.
- [ ] **Canvas**: full bleed, `flex-1 relative`, with no frame padding. Panels float over it.
- [ ] **Toolbar**: a floating `glass` + blur pill (`rounded-full p-1 gap-1`) with the Design / Dev
      toggle group on a `muted` track. Zoom is a 44px `card` + blur button (`rounded-md`, 12).
- [ ] **Nodes**: FlowKit `FlowNode`, 220–248px wide, `card` + blur, `rounded-xl px-3.5 py-3 gap-2`.
      A step number, a title with type caption, and a status line (time, rows, failed, waiting).
- [ ] **Add step**: a `popover` + blur panel, 296×336, `rounded-2xl p-3 gap-2`, holding a search
      pill and node groups. Use 1C Popover, not a local panel.
- [ ] **Run panel**: `card` + blur, 640×336, `rounded-2xl px-4 pt-3 pb-4 gap-2`, anchored to the
      bottom:
      - A status header: Failed · Run 18 · time · duration, then the error line.
      - Run details / Run History / Terminal on a `muted` toggle-group track.
      - Step rows `grid-cols-[20px_24px_minmax(0,1fr)_auto_56px] h-8 gap-2.5`: number, icon,
        name, status Badge, time.
- [ ] **Inspector**: an aside, 320px wide and full height, `card` + blur `rounded-2xl
      overflow-hidden`. Inspector / Assistant on a `muted` track, a body `p-4 gap-4` with step
      fields, and Delete step (destructive tint) / Done in the footer. Replaces the node edit
      drawer's Sheet look.
- [ ] **Run banner**: the failure banner reads as Alert `destructive`, above the canvas.

#### 3A Verify

```bash
pnpm exec biome check packages/automation
pnpm --filter @semoss/automation type-check
pnpm --filter @semoss/automation test
pnpm --filter @semoss/client type-check
```

Run the canvas editor and the flow preview against the FlowKit artboard: every node state, edge
kind, and handle, in light, dark, and reduced transparency.

### Lane 3B - @semoss/client

Client is the largest host, so it splits
into five sub-lanes that own disjoint folders and run in parallel. Each follows the
[lane template](#lane-template-phases-2-and-3). The board is the source of truth;
each sub-lane names its artboards.

Starts once Phase 2 has landed for the libs client consumes (shared, panels, renderer, workbench).
3B-4 also needs the 2B flow kit; checks of the embedded automation flow-preview need 3A.

| Sub-lane | Owns | Artboards |
|---|---|---|
| 3B-1 App builder | `src/components/blocks-workspace`, `src/components/designer`, `src/components/notebook` | AppEditor |
| 3B-2 Components | the rest of `src/components/*`, except `metamodel` and the shell files | ModelCatalog, Model, AppEditor |
| 3B-3 Features | `src/features/*`, except the flow folders | ModelActions, Governance, Settings |
| 3B-4 Flows | `src/components/metamodel`, `src/features/dependency-map`, `src/features/catalog/dependencies`, `src/features/agent-activity` | FlowKit, Ontology |
| 3B-5 Pages and shell | `src/pages`, the shell files (`src/components/shared/{page,navbar,app-sidebar}.tsx`), `src/stores`, `src/utility`, `src/hooks`, `src/contexts`, `src/app*.tsx`, `src/main.tsx`, `src/index.css` | Home, Landing, CatalogMenu, Model, Settings, Governance, Ontology |

Each page in [Pages](#3b-pages) belongs to the sub-lane that owns its page file. The parts inside it
belong to the sub-lanes that own their folders.

```bash
X="--exclude-dir=node_modules --exclude-dir=dist --include=*.tsx --include=*.ts"
API="asChild|onOpenAutoFocus|onCloseAutoFocus|onEscapeKeyDown|onInteractOutside|onPointerDownOutside|forceMount|data-\[state=|--radix-|type=\"(single|multiple)\""
grep -rlE "$API" $X packages/client/src/<sub-lane folders> | wc -l   # → 0 per sub-lane
```

#### 3B-1 - App builder

Counts across the three folders: 82 files touch the bridge or styling in `blocks-workspace`, 11 in
`designer`, 9 in `notebook`.

- [ ] **API**: `asChild` → `render`, `SelectValue` → `items`, `type="single"` → array
      `value` (block settings use many toggle groups and selects), and `data-[state=*]` /
      `--radix-*` in the grid settings (`blocks/settings/custom/grid-two/operations/*`,
      `query-selection-settings.tsx`, `VisualizationFilterMenu.tsx`).
- [ ] **UI**: settings panels sit inside the editor's one translucent layer (`border` and
      spacing, no nested cards); fields on the board's Field and Input specs; the designer's
      palette and canvas chrome follow AppEditor.
- [ ] **`FormMenu.tsx`** (`designer`): `hsl(var(--primary))` does nothing on hex or rgb tokens;
      use the token class or `var(--primary)`.
- [ ] **`font-bold`** → `font-semibold`; `-primary` review.

#### 3B-2 - Components

Largest folders: `import` (29), `workbench` (18), `engine` (18), `settings` (14), `prompt` (9),
`assistant` (8), `shared` (7), `project` (6), `catalog` (4).

- [ ] **API**: `asChild` → `render`, `SelectValue` → `items`, focus and dismiss props,
      `--radix-*` (`catalog/catalog-tag-input.tsx`, `settings/member-access-panel.tsx`,
      `engine/guardrail-direct-parameters-field.tsx`).
- [ ] **Hand-rolled glass**: `templates/template-card.tsx`,
      `import/database/jdbc-table-selector.tsx`, and `import/database/portal.tsx` use their own
      `backdrop-blur`; move to Card or Dialog. `portal.tsx` also has an opaque full-page
      `bg-background`: remove it so the scene shows.
- [ ] **Workbench overlays**: `workbench/my-files/my-files-workbench.tsx` and
      `workbench/engine/database/admin-query-workbench.tsx`: `bg-black/N` → `bg-scrim`, and
      `secondary-background` → `glass`.
- [ ] **Undefined CSS variables**: `prompt/library/prompt-card.tsx` reads
      `--color-background-secondary`, `--color-text-*`, `--color-border-tertiary`, and
      `--base-border`, which do not exist; use tokens.
- [ ] **Hex** (28 files) and raw palette (6) → tokens, except brand and model logos.
- [ ] **`font-bold`** (18 files) → `font-semibold`; `-primary` review (77 files).

#### 3B-3 - Features

- [ ] **API**: `asChild` → `render` (39 files), dismiss props (14), focus props (4),
      `SelectValue` → `items` (19), `type="single"` → array `value` (7).
- [ ] **Lists and tables** (catalog lists, enterprise-usage, model-serving, runai-serving,
      bulk-access-management): page header, filters, and Table per the board; status on Badge
      tints.
- [ ] **Audit trail**: `features/audit-trail/audit-field-value.tsx` overrides `MultilineCode` with
      `bg-muted text-foreground`, which restates the default; drop it. Matches Governance.
- [ ] **`-primary` review** (14 files); `font-bold` (2).

#### 3B-4 - Flows

Builds on the libs/shared flow kit (2B). Replaces local node, edge, and canvas styling with kit
parts.

- [ ] **Metamodel** (`components/metamodel/*`): `meta-model-node.tsx` → `MetamodelTableNode`;
      `floating-edge.tsx` → `FlowEdge`; `meta-model.tsx` drops its own `backdrop-blur` for the
      kit's controls, minimap, and background. Matches Ontology.
- [ ] **Dependency map** (`features/dependency-map/*`): `dependency-node.tsx` → `FlowNode`,
      `dependency-edge.tsx` → `FlowEdge` (manual dashed, access gap, delegated), canvas chrome
      from the kit.
- [ ] **Catalog dependencies** (`features/catalog/dependencies/*`): same parts as the dependency
      map.
- [ ] **Agent activity** (`features/agent-activity/agent-run-graph.tsx`): its `backdrop-blur` and
      raw `blue` / `emerald` / `slate` / `amber` / `purple` classes → `FlowNode` states and
      `FlowStatusBadge`.
- [ ] **Categories**: every node colour comes from the kit's category → `chart-N` map, shared
      with Automation.
- [ ] **API**: `asChild` → `render` (22 files), dismiss props (6), `SelectValue` (5).
- [ ] Keep `dependency-map.test.tsx`, `catalog-dependencies-view.test.tsx`, and
      `meta-model-canvas.test.ts` green.

#### 3B-5 - Pages and shell

- [ ] **Shell**: the top bar, nav drawer, and page frame in [Pages: Shell](#shell---catalogmenu).
      Main pages start at `H2` with an optional `Lead`.
- [ ] **Login** (`pages/login.page.tsx`): drop the dead `semoss-login-page` class, remove its
      opaque full-page `bg-background`, and restyle its inline styles on the shared login (2A).
      Matches Landing.
- [ ] **Engine metadata** (`pages/engine/engine-metadata.page.tsx`): hand-rolled `backdrop-blur`
      → Card.
- [ ] **Undefined CSS variables** in `utility/tags.ts` → tokens.
- [ ] **`index.css`**: it keeps only the two imports (`@semoss/ui/globals.css`,
      `@semoss/shared/globals.css`); confirm no overrides crept in.
- [ ] **API**: `asChild` → `render` (36 files), `SelectValue` (9).
- [ ] **Raw palette** (8 files) and `font-bold` (4) → tokens and `font-semibold`; `-primary`
      review (12).

#### 3B Pages

One entry per page artboard: `project/compact/<Name>.dc.html`, with its dark twin in
`compact-dark/`. Board pixels map to Tailwind steps (52px = `h-13`, 28px = `py-7`, 36px = `px-9`);
radii use the scale (14 `rounded-lg`, 18 `rounded-xl`, 22 `rounded-2xl`). Values with no token or
scale step are listed under [Board decisions](#board-decisions-to-settle-first).
Every page title is `H2` (`text-4xl font-semibold`, 36px); the Typography artboard records it.

##### Shell - CatalogMenu

- **Files**: `components/shared/page.tsx`, `navbar.tsx`, `app-sidebar.tsx` (3B-5).
- [ ] **Top bar**: a transparent `header` with an inner row `h-13 px-5 gap-3`. On the left, a
      32px round open-navigation button (the board's `white/45` fill is off-token) and the
      SEMOSS wordmark (`text-base font-semibold`). Actions sit on the right. Detail pages put a
      `Breadcrumb` here (Model, AppEditor, Governance, Ontology).
- [ ] **Nav drawer**: 288px wide and full height, over the page with no scrim. `card` + blur,
      `border-glass-edge`, square on the left and `rounded-r-2xl` (0 22 22 0), `p-3 gap-1`. Build it
      on the libs/ui Sidebar floating variant (1E) rather than a local panel.
- [ ] **Page frame**: `main` is `flex-1 px-9 py-7 gap-5` (36 / 28 / 20). There is no opaque
      `bg-background`, so the scene shows through.

##### Landing - `/`

- **Files**: `pages/landing.page.tsx` (3B-5).
- [ ] **Hero**: a `glass` + blur section, `rounded-2xl px-10 py-9`, `overflow-hidden`, holding the
      board's glass light shapes. The title is `H2` (36px), not the 60px Home hero.
- [ ] **Get started**: an `H3` row, then `grid-cols-4 gap-3` of `secondary` tiles
      (`grid-cols-[34px_1fr] h-27 p-3 gap-2.5 rounded-lg`).
- [ ] Decide Landing against Home first ([board decision](#board-decisions-to-settle-first)).

##### Home - `/` (alternative)

- **Files**: `pages/landing.page.tsx` (3B-5), if the decision picks Home.
- [ ] **Top bar**: inline nav (Home, Catalog, Build, Playground, Settings, `gap-5`) and a New App
      button in place of the drawer button.
- [ ] **Hero**: two wrapping columns (`flex-[1_1_440px]` copy and `flex-[1_1_480px]` preview
      card, `card` + blur `rounded-2xl`). The 60px title is a branded exception to `H2`.
- [ ] **Start building**: an intro column (`flex-[1_1_300px]`, `H3`) beside a
      `grid-cols-2` step grid (`flex-[1.6_1_520px]`). Content is capped at `max-w-[1240px]`
      (off-scale; record it).

##### ModelCatalog - `/app` (and the skill, notebook, and automation catalogs)

- **Files**: `components/project/project-catalog.tsx` (3B-2). One component draws all four
  catalogs, so one change covers them.
- [ ] **Header**: `H2` "App Catalog" + `Lead`; a search pill (`glass` + blur, `h-9
      rounded-full px-3 gap-2`) and a primary "Add App" on the same row.
- [ ] **Body**: `grid-cols-[320px_minmax(0,1fr)] gap-5`.
- [ ] **Filters**: an aside, `glass` + blur `rounded-lg px-4 py-3.5`, with an `h-8` search pill and
      checkbox groups (Access, Created by, …).
- [ ] **List**: a section `gap-2.5`: `Tabs` (My App, Discoverable Apps, System Apps), then rows
      (name, `ID:` in `InlineCode`, owner Badge, relative time).

##### Model - `/app/:appId`

- **Files**: `pages/project/project.layout.tsx`, `project-tabs.layout.tsx`,
  `project-overview-page.tsx` (3B-5).
- [ ] **Top bar**: `Breadcrumb` (App Catalog › Car).
- [ ] **Header**: `H2` name, its id in `InlineCode`, then Actions (secondary) and Open (primary).
- [ ] **Tabs**: Overview, Ontology, MCP, Activity Log, GitHub, Access Control, and the rest,
      `gap-1.5`.
- [ ] **Body**: `grid-cols-[minmax(0,1fr)_420px] gap-6`. Description and empty state on the left,
      metadata (Description, Tags, Data Classification) on the right.

##### ModelActions - the app Actions menu

- **Files**: `features/project-actions/project-actions-menu.tsx` (3B-3).
- [ ] A `DropdownMenu`, 200px wide, `p-1.5 gap-0.5 rounded-lg`, with Clone and Export. Its
      material comes from the 1C Dropdown Menu spec. The board draws it on `glass` + blur, which
      matches that spec's popover.

##### AppEditor - `/app/:appId/edit`

- **Files**: `pages/project/app/edit-app-page.tsx` (3B-5). Inside it: `blocks-workspace`,
  `designer`, `notebook` (3B-1); the editor workbench panels in `components/workbench` (3B-2).
- [ ] **Top bar**: `Breadcrumb` (App Catalog › Car › Edit) and Open.
- [ ] **Body**: `grid-cols-[48px_360px_minmax(0,1fr)_380px_48px] flex-1`. Left to right:
      - Icon rail (Files, Version Control, Insight), `py-2.5 gap-1.5`.
      - Files panel, `card` + blur `rounded-lg overflow-hidden`; rows
        `grid-cols-[1fr_120px] px-3 py-1.5`.
      - Centre: a tab strip (App, Terminal), then the preview on `glass` + blur `rounded-lg p-5
        gap-3.5` inside `p-3`.
      - Assistant panel, `card` + blur `rounded-lg`, with New conversation and a composer.
      - Right icon rail (Assistant, Engines).
- [ ] The panels are the libs/ui Sidebar side-panel spec (1E). Keep them flat: no card inside a
      card.

##### Settings - `/settings`

- **Files**: `pages/settings/settings-index-page.tsx` (3B-5).
- [ ] **Header**: `H2` + `Lead`, an Admin `Switch`, and a search pill.
- [ ] **Sections**: three (Your Account, Resources & Access, Monitoring). Each has an `Overline`
      title (12px semibold caps), then `grid-cols-5 gap-3` of link tiles: `glass` + blur(24px),
      `border-glass-edge`, `shadow-md`.

##### Governance - `/settings/resources/:type/:id`

- **Files**: `pages/settings/resource-governance-page.tsx` (3B-5). Bulk access parts:
  `features/bulk-access-management` (3B-3).
- [ ] **Top bar**: `Breadcrumb` (Settings › Resource Governance).
- [ ] **Header**: `H2` + `Lead` and the Admin `Switch`.
- [ ] **Body**: `grid-cols-[380px_minmax(0,1fr)] gap-4 flex-1`:
      - Resource list: an aside, `glass` + blur `rounded-lg overflow-hidden`, with a type
        `Select`, Select all, a search pill, and rows.
      - Detail: a section on the same material. Name and id, then `Tabs` (Access, Apps and
        Agents Can Use, Effective Permissions…), then Bulk Access Management (`H3` 18px; the
        people search pill; Everyone / Changes Only on a `muted` toggle-group track).

##### Ontology - `/settings/ontology`

- **Files**: `pages/settings/dependency-map.page.tsx` (3B-5); canvas and nodes in
  `features/dependency-map` (3B-4).
- [ ] **Top bar**: `Breadcrumb` (Settings › Enterprise Ontology).
- [ ] **Frame**: this page uses `px-6 pt-5 pb-6 gap-4` (24 / 20 / 24), tighter than the default
      frame, so the canvas gets the room.
- [ ] **Header**: `H2` + `Lead`, with All / Explore / User Access on a `muted` toggle-group track.
- [ ] **Canvas**: a `flex-1` section, blurred, `rounded-2xl overflow-hidden`. Nodes are FlowKit
      `MetamodelTableNode` / `FlowNode` (240×64, `card` + blur, `rounded-xl px-3 gap-3`) with
      access badges.
- [ ] **Overlays**: the exploring trail is a `popover` + blur pill (`h-10 rounded-full pl-3.5
      pr-1 gap-2`). The legend is `popover` + blur, 304px, `rounded-xl px-4 py-3.5 gap-2.5`, with
      `grid-cols-3` categories coloured `chart-1`…`chart-5`.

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

Split into four sub-lanes that own
disjoint folders and run in parallel. Each follows the
[lane template](#lane-template-phases-2-and-3). The board is the source of truth:
the Collaboration artboards (CollabToday, CollabWork, CollabChat, CollabRoutines, light and dark),
laid out in [Pages](#3c-pages). Surfaces with no page artboard match the component artboards
(Components, ComponentsOverlays).

Starts once Phase 2 has landed for shared, panels, connectors, and workbench. The routine flow
section also needs 3A, which owns `@semoss/automation/flow-preview`.

| Sub-lane | Owns | Artboards |
|---|---|---|
| 3C-1 Collaboration | `src/features/collaboration` (the shell sidebar, hero, and work list) | shell, CollabToday, CollabWork |
| 3C-2 Digital twin | `src/features/digital-twin` | component artboards |
| 3C-3 Work | `src/features/{routines,tools,onboarding,dashboard,delegations,runs,agents,work-thread,thread-assistant}` | CollabToday, CollabRoutines |
| 3C-4 Rooms and shell | every other `src/features/*` folder, plus `src/components`, `src/pages`, `src/lib`, `src/app.tsx`, `src/main.tsx`, `src/index.css` | CollabChat, CollabWork |

Each page in [Pages](#3c-pages) names the sub-lane for each part; a page's frame belongs to the
sub-lane that owns its page file.

```bash
X="--exclude-dir=node_modules --exclude-dir=dist --include=*.tsx --include=*.ts"
API="asChild|onOpenAutoFocus|onCloseAutoFocus|onEscapeKeyDown|onInteractOutside|onPointerDownOutside|forceMount|data-\[state=|--radix-|type=\"(single|multiple)\""
grep -rlE "$API" $X packages/collaboration/src/<sub-lane folders> | wc -l   # → 0 per sub-lane
```

#### 3C-1 - Collaboration

- [ ] **API**: `asChild` → `render` (29 files), focus props (7), dismiss props (5),
      `data-[state=*]` (4), `--radix-*` (2: `components/thread-menu.tsx`,
      `components/people-picker-panel.tsx`), `SelectValue` (14).
- [ ] **UI**: thread and people panels on the board's Menu, Select, and Avatar specs; threads
      follow DESIGN.md's Conversational Workbenches.
- [ ] **`-primary` review** (20 files); `font-bold` (3) → `font-semibold`; hex (2) → tokens.

#### 3C-2 - Digital twin

- [ ] **API**: `asChild` → `render` (14 files), dismiss props (7), focus props (4),
      `data-[state=*]` (7), `type="single"` (3), `SelectValue` (2).
- [ ] **UI**: cards and tables on the board's Card and Table specs; status on Badge tints.
- [ ] **`-primary` review** (19 files).

#### 3C-3 - Work

- [ ] **API**: `asChild` → `render` (26 files), `data-[state=*]` (10), dismiss props (5),
      focus props (4), `type="single"` (5), `--radix-*` (2:
      `tools/components/tool-failure-tooltip.tsx`, `work-thread/thread-agent-select.tsx`),
      `SelectValue` (3).
- [ ] **Routine documents dock** (`routines/routine-documents-dock.tsx`): `bg-black/N` →
      `bg-scrim`, `secondary-background` → `glass`.
- [ ] **Routine flow** (`routines/routine-flow-section.tsx`): check the embedded automation
      flow-preview once 3A lands.
- [ ] **Onboarding** (`onboarding/onboarding-ui.tsx`): hand-rolled `backdrop-blur` → Dialog or
      Card.
- [ ] **`-primary` review** (23 files); `font-bold` (3).

#### 3C-4 - Rooms and shell

- [ ] **App overrides** (`src/index.css`): remove the green `primary` palette
      (`--primary: #436713`, `--color-dwork-green`; the Collab artboards use the graphite
      `primary` and keep green only for `success`), `--radius: 0.5rem`, the
      `--sidebar-accent-foreground` override, and the `--ring-offset` line (the token is removed).
      The app takes its look from libs/ui ([libs/ui AGENTS.md](./libs/ui/AGENTS.md#boundaries)).
- [ ] **Notes** (`features/notes/wiki-source-viewer.tsx`): `secondary-background` → `glass`.
- [ ] **Shell and pages**: the frame in [Pages: Shell](#3c-shell); pages start at `H2`. Move
      `H1` / raw `<h1>` to `H2` (unless branded) in this sub-lane's files:
      `pages/work-item.page.tsx`, `pages/login.page.tsx`, `features/settings/settings-panel.tsx`,
      `features/topic-contents/topic-contents.tsx`. The same applies in 3C-1
      (`collaboration-hero-header.tsx`), 3C-2 (`twin-contents.tsx`), and 3C-3 (`onboarding/*`).
- [ ] **API**: `asChild` → `render` (24 files), focus props (8), dismiss props (4),
      `--radix-*` (2: `daily-chat/draft-chat-options.tsx`, `rooms/components/room-composer.tsx`),
      `SelectValue` (5).
- [ ] **`-primary` review** (13 files); `font-bold` (2); hex (3) → tokens.

#### 3C Pages

One entry per page artboard: `project/compact/<Name>.dc.html`, with its dark twin in
`compact-dark/`. These four artboards are new in board version `1796851834-52bf`.

Conventions on all four:
- Radii use the scale (12 `rounded-md`, 14 `rounded-lg`, 18 `rounded-xl`, 22 `rounded-2xl`).
- Every content card is `card` + blur, `border-glass-edge`, `shadow-md`, `rounded-2xl px-5 py-4
  gap-3`, titled `text-base font-semibold` with a `muted` count pill.
- Section and item colours are chart tokens: Digital Twin `chart-5`, Work `chart-2`, Topics
  `chart-1`, Sites `chart-3`, Board `chart-4`. Status colours are `success` / `warning` /
  `destructive` / `info`.
- Tints are 10–18% of the status token.
- Values with no token or scale step are listed under
  [Board decisions](#board-decisions-to-settle-first).

##### 3C Shell

- **Files**: `features/collaboration/components/collaboration-shell.tsx`,
  `collaboration-navigation*.tsx`, `collaboration-sidebar-provider.tsx`, `collaboration-header.tsx`,
  `collaboration-search.tsx` (3C-1).
- [ ] **Frame**: a flex row, sidebar plus `main` (`flex-1 min-w-0 flex-col`). There is no top
      bar.
- [ ] **Sidebar**: 264px. `card` + blur, `border-glass-edge`, flush left and `rounded-r-2xl`
      (0 22 22 0), `px-3 py-4 gap-1`. It has a soft drop shadow `0 10px 30px -18px` (off-token;
      record it). Build it on the libs/ui Sidebar floating variant (1E). Top to bottom:
      - **Brand**: a 24px logo tile (10px radius, off-scale) and the "D. Work" wordmark (18px
        bold, a branded exception to `font-semibold`).
      - **Nav items**: Digital Twin, Personas, Productivity, Work, Topics, Routines, each `h-9
        px-2.5 gap-2.5 rounded-md text-sm` with a coloured icon and a muted 12px count. The
        active item is `popover` + inset `glass-edge`, `font-semibold`. A running routine shows
        as an `h-8` 12px muted sub-item with a `ring` icon.
      - A `Separator`, then **Chats**: a `text-sm font-semibold` header, date groups (Today,
        Yesterday, This month) as 12px semibold muted labels `px-2.5 pt-2.5 pb-1`, chat rows `h-8
        px-2.5` (10px radius) with the active row `popover` + inset `glass-edge`, then an All
        chats link.
      - **Footer**: Settings, and a user row `h-10` with a 28px `Avatar` (the `#F7F8FA` ring is
        off-token).
- [ ] **Search**: a row right-aligned in `px-7 pt-4`. The button is 360px, `h-9 rounded-full`,
      `glass` + blur, `border-input`, with the placeholder in muted and a `Kbd` ⌘K.
- [ ] **Content frame**: `flex-1 px-10 pt-2 pb-8 gap-5` (Routines uses `pb-7 gap-4`). Each page
      header is `H2` + `Lead`, with actions aligned to the bottom on the right.

##### CollabToday - `/`

- **Files**: `pages/dashboard.page.tsx` (3C-4); `features/collaboration/components/collaboration-hero-page.tsx`
  (3C-1); `features/dashboard/brief-header.tsx`, `brief-work.tsx`, `brief-day.tsx`,
  `brief-activity.tsx`, `today-suggestions.tsx` (3C-3); `features/daily-chat/landing-chat-composer.tsx`
  (3C-4).
- [ ] **Header**: an `Overline` ("Welcome to Teamwork"), the `H2` greeting, and a `Lead`. On the
      right, a muted "Updated 9:41 AM" and a secondary `h-8` refresh button.
- [ ] **Composer**: a `card` + blur `rounded-2xl shadow-md`, `px-4 pt-4 pb-3 gap-3.5`. The
      placeholder is 16px muted. Ghost 36px icon buttons, a ghost `h-8` model picker, and a
      primary 36px round send button.
- [ ] **Suggestions**: `h-9 px-3.5 rounded-full` chips, `glass` + blur, `shadow-md`, `gap-2`.
- [ ] **Cards**: `grid-cols-[1.15fr_1fr_1fr] gap-4`:
      - **Your work**: a count pill and an "All work items →" link. An info banner (`bg-info/10
        text-info rounded-lg px-3 py-2`, 12px semibold). Rows `py-2.5 gap-2.5`: a `chart-2`
        icon, a title and next step, and the due date (`destructive` when due today).
      - **Your day**: a meetings count. Rows `p-2.5 gap-3` with a 64px time column; the current
        meeting is `bg-info/10` with a 3px inset `ring` bar on the left.
      - **Recent activity**: rows with 28px icon tiles (10px radius, 14% `chart-N` tints), a title,
        a context line, and a time.

##### CollabWork - `/work`

- **Files**: `pages/work.page.tsx` (3C-4); `features/collaboration/components/work-items-list.tsx`,
  `work-topics.tsx` (3C-1).
- [ ] **Header**: `H2` + `Lead`. On the right: Updated, a vertical `Separator`, a secondary
      button, primary "New work item", and ghost "Topics" (all `h-9 px-4`).
- [ ] **Body**: `grid-cols-[minmax(0,1fr)_340px] gap-4`.
- [ ] **Your priorities**: a card with a count pill, then underline `Tabs` (All work, Next steps,
      Waiting). Each tab has a `muted` count pill; the active tab gets a 2px inset `foreground`
      bar underneath. An "In your order" sort sits on the right.
      - Groups ("Needs you (4)", "Also asked of you") are 12px semibold muted, with a muted
        caption.
      - Rows: `px-3 py-2.5 gap-2.5 rounded-lg`, the selected one `popover` + inset `glass-edge`.
        Each row has a drag handle, a status icon, a title, a topic chip (`h-6 muted
        rounded-full` with an 8px `chart-N` dot), a state chip ("Reply received" primary,
        "Looks answered" secondary), the next step, and the due date.
      - The row menu is a `ContextMenu` / `DropdownMenu`, 210px, per the 1C spec: Open room, New
        chat, Chats, Merge chats…, a separator, Move up, Move down.
- [ ] **What needs me?**: a card with a secondary Scan again button and a Scan window `Select`
      (`h-9`, 150px). Rows carry High / Medium / Low badges (`destructive` 14%, `warning` 18%,
      `muted`).
- [ ] **Done work**: a card with a count pill and a Show toggle. Rows have a `success` check and
      a ghost Reopen.

##### CollabChat - `/thread/:threadId`

- **Files**: `pages/thread.page.tsx`, `room.page.tsx` (3C-4); `features/rooms/components/room-session-view.tsx`,
  `room-header.tsx`, `room-conversation.tsx`, `room-composer.tsx`, `room-workspace.tsx` (3C-4);
  `features/tools/components/tool-call-card.tsx`, `tool-approval-panel.tsx`, `email-draft-card.tsx`,
  `email-tool-fields.tsx`, `email-send-actions.tsx` (3C-3).
- [ ] **Frame**: `main` is a row: the conversation column (`flex-1 min-w-0 px-7 py-5 gap-3.5`)
      and the tool workbench.
- [ ] **Header**: the chat title (`text-lg font-semibold`), a caption with a 24px twin avatar
      (`popover`, inset `chart-5` ring at 35%), and a ghost icon button.
- [ ] **User message**: `bg-foreground/8`, `border-glass-edge`, `px-3.5 py-2.5`, radius `22 22 6 22`
      (the 6px tail is off-scale).
- [ ] **Twin reply**: the avatar, "Jordan's Digital Twin", and a time; then a muted "Thinking ·
      …" line, then the answer text.
- [ ] **Tool call cards**: `card` + blur(24) `rounded-xl shadow-md px-3 py-2.5 gap-2.5`. A 32px
      icon tile (14% `chart-N`), the tool name, a status line (`success` completed, `warning`
      ready to send), a ghost Details, and a secondary icon button.
- [ ] **Approval**: `bg-warning/12 border-warning/30 rounded-xl px-3 py-2.5`, titled "Tools
      awaiting your approval" (12px semibold `warning`). Ghost Review and primary Approve.
- [ ] **Composer**: a `card` + blur `rounded-2xl shadow-md`, `pl-4 pr-3 pt-3 pb-2.5 gap-2.5`.
      Ghost 32px icon buttons, a ghost "Choose a starting point", a ghost model picker, and a
      primary 32px send button.
- [ ] **Tool workbench**: an aside, 468px, `card` + blur `rounded-2xl shadow-md overflow-hidden`:
      - Header `px-4 py-3.5`: "Tool workbench" (`text-base font-semibold`) and two ghost icon
        buttons.
      - Body `p-4 gap-3.5`: a 36px tool tile, "Send email", a `warning` status, and a "Ready to
        send" `warning` Badge. Then Email / Tool UI / Inputs on a `muted` track with an Edit
        JSON link.
      - Fields `py-2 gap-2.5`, each with a 64px muted label (To, Cc, Subject). The message body
        is on `glass` + blur, `border-input`, `rounded-xl p-3.5`, followed by the attachment.
      - Footer `px-4 py-3 gap-2`: secondary Reject and primary "Send email" (`h-9 px-4`).

##### CollabRoutines - `/routines`

- **Files**: `pages/routines.page.tsx` (3C-4); `features/routines/routines-workspace.tsx`,
  `inbox-routine-form.tsx`, `routine-recent-runs.tsx`, the routine forms (3C-3).
- [ ] **Header**: `H2` "Routines" + `Lead`. System routines / My routines / New routine on a
      `muted` track (`h-8 px-3.5 text-sm`).
- [ ] **Body**: `grid-cols-[268px_minmax(0,1fr)_330px] gap-4`.
- [ ] **Routine list**: a card `p-2 gap-0.5`. Rows `px-2.5 py-2 gap-2.5 rounded-xl`, the selected
      one `popover` + inset `glass-edge`. Each row has a 40px icon tile (`rounded-md`, 16%
      `chart-N`), a name, and an 8px status dot with text ("On · Running"; `destructive` text
      for "Last run failed"; a `muted-foreground` dot for Off).
- [ ] **Detail**: a card `p-5 gap-3.5`:
      - Header: a 44px tile (`rounded-lg`), the name (`text-lg`), a `success` "Scheduled"
        Badge, and a muted description. Actions: secondary, plus `assistant` "Ask Your Digital
        Twin".
      - A schedule summary on `muted rounded-lg px-3 py-2.5`.
      - Underline `Tabs` (Settings, History, `gap-5`).
      - The form:
        - an Enable `Switch` row;
        - "Run on" day chips (`ToggleGroup` `multiple`, 36×32 round, selected `primary`, others
          `muted`);
        - `grid-cols-3 gap-3` of `h-9` Selects (Run time, Time zone, Email lookback);
        - a "Write reply drafts" `Switch`;
        - `grid-cols-2 gap-2.5` checkboxes;
        - a `success` "Saved" caption.
- [ ] **Latest brief**: a card with 12px semibold muted groups (Suggested priorities, Needs your
      reply, Today's meetings), lists, and a secondary button.
- [ ] **History**: a card with rows of time, trigger · duration, and a status Badge (Running
      `info` 14%, Completed `success` 16%, Failed `destructive` 14%).

#### 3C Verify

```bash
pnpm exec biome check packages/collaboration
pnpm --filter @semoss/collaboration type-check
pnpm --filter @semoss/collaboration test
```

Compare each page against its Collab artboard, and other surfaces against the component
artboards, in light, dark, and reduced transparency.

### Lane 3D - @semoss/playground

It owns `packages/playground/src/` and
runs in parallel with the other host lanes. It follows the
[lane template](#lane-template-phases-2-and-3). The board is the source of truth:
the Playground, PlaygroundNew, and PlaygroundWorkspace artboards, light and dark.

Starts once Phase 2 has landed for shared, panels, connectors, and workbench.

#### 3D API: off the bridge

- [ ] **`asChild` → `render`** (39 files).
- [ ] **Focus props** (7), **dismiss props** (5), **`data-[state=*]`** (6).
- [ ] **`--radix-*` variables** (2), including `components/common/nav-user.tsx` and
      `components/message/response-message-text/save-code-notebook-dialog.tsx`.
- [ ] **`type="single"`** (4), **`SelectValue` → `items`** (6).

```bash
X="--exclude-dir=node_modules --exclude-dir=dist --include=*.tsx --include=*.ts"
grep -rlE "asChild|onOpenAutoFocus|onCloseAutoFocus|onEscapeKeyDown|onInteractOutside|onPointerDownOutside|forceMount|data-\[state=|--radix-|type=\"(single|multiple)\"" $X packages/playground/src | wc -l   # → 0
```

#### 3D UI: match the board

- [ ] **Admin theme overrides** (`src/stores/root/playground-theme.ts`): the runtime
      `--background`, `--primary`, and `--secondary` overrides fight the board. Remove them; any
      look the admin theme needs goes into libs/ui once.
- [ ] **Room layout** (`features/conversation/room-layout.tsx`): hand-rolled `backdrop-blur` →
      libs/ui surfaces. Readable column with an anchored composer, per Playground.
- [ ] **Inline tool** (`components/room/room-inline-tool.tsx`): `bg-black/N` → `bg-scrim`;
      `secondary-background` → `glass`.
- [ ] **Undefined CSS variables** (`components/workspace/workspace-card.tsx`):
      `--color-background-secondary`, `--color-text-*`, `--color-border-tertiary`, and
      `--base-border` do not exist; use tokens on the board's Card spec.
- [ ] **New chat**: matches PlaygroundNew. **Workspace dock**: matches PlaygroundWorkspace (one
      translucent layer, panels on `border`).
- [ ] **Headings**: `pages/workspace-page.tsx`, `edit-workspace-page.tsx`,
      `knowledge-detail-page.tsx`, `error-page.tsx`, and `components/common/landscape-restriction.tsx`
      render an `H1` or raw `<h1>`; pages start at `H2` unless they are branded. Markdown's `h1`
      mapping in `create-markdown-components.tsx` stays, but on the Typography roles.
- [ ] **`-primary` review** (15 files); `font-bold` (1); raw palette (2) and hex (1) → tokens.

#### 3D Pages

One entry per page artboard: `project/compact/<Name>.dc.html`, with its dark twin in
`compact-dark/`. Radii use the scale (14 `rounded-lg`, 22 `rounded-2xl`). Values with no token or
scale step are listed under [Board decisions](#board-decisions-to-settle-first).

##### 3D Shell

- **Files**: `pages/main-layout.tsx`, `features/room-list`, `features/navigation`.
- [ ] **Frame**: `grid-cols-[300px_minmax(0,1fr)] flex-1`.
- [ ] **Nav**: `card` + blur, `border-glass-edge`, flush left and `rounded-r-2xl` (0 22 22 0),
      `p-3 gap-1`, `overflow-hidden`. It holds New, Agents, and Chats grouped by date with
      `Overline` group labels. Build it on the libs/ui Sidebar floating variant (1E), the same
      one client's nav drawer and collaboration's sidebar use.

##### PlaygroundNew - `/new`

- **Files**: `pages/new-room-page.tsx`, `features/new-chat-preferences`, `features/suggestions`.
- [ ] **Main**: `px-24 pt-8 pb-16 gap-5` (96 / 32 / 64), `relative`.
- [ ] **Content**: the `H2` greeting ("Welcome, Neel S"), then a `card` + blur composer
      (`rounded-2xl`) with an auto-growing `Textarea` and a ghost model picker.

##### Playground - `/room/:roomId`

- **Files**: `pages/room-page.tsx`, `features/room-header`, `features/conversation`
  (`room-layout.tsx`), `components/room`.
- [ ] **Room header**: `h-12 px-6 gap-2.5`. The title is a toolbar title (`text-base
      font-semibold`, truncating), not a page `H2`.
- [ ] **Conversation**: `flex-1 px-8 pt-2.5 overflow-hidden`, a readable column with the composer
      anchored at the bottom.
- [ ] **User bubbles**: `popover`, `max-w-[80%] px-3.5 py-2.5`, radius `14 14 6 14` (the 6px tail
      is off-scale).
- [ ] **Tool card**: `glass` + blur `rounded-lg overflow-hidden`, underline `Tabs` (Info, Input,
      Output, `gap-4`), and an input `Textarea` when the tool needs the user.

##### PlaygroundWorkspace - `/room/:roomId` with the workbench open

- **Files**: `pages/room-page.tsx`, `features/workbench` (`room-workbench-rail.tsx`),
  `features/tool-views`.
- [ ] **Frame**: `grid-cols-[520px_52px_minmax(0,1fr)] flex-1`. With the workbench open the nav
      is collapsed.
- [ ] **Conversation**: 520px. The header pads `px-3` and the body `px-5`; the rest is as in
      Playground.
- [ ] **Rail**: 52px of icon buttons, `py-2.5 gap-1.5`.
- [ ] **Workbench**: an aside, `card` + blur `rounded-lg overflow-hidden`, with `Tabs` (Files,
      Settings) and a file table (rows `grid-cols-[1fr_200px] px-3.5 py-2`). One translucent
      layer: panels inside use `border`, never another card.

#### 3D Verify

```bash
pnpm exec biome check packages/playground
pnpm --filter @semoss/playground type-check
pnpm --filter @semoss/playground test
pnpm --filter @semoss/playground dev
```

### Lane 3E - @semoss/browser-automation

It owns `packages/browser-automation/src/`
and runs in parallel with the other host lanes. It follows the
[lane template](#lane-template-phases-2-and-3). The board is the source of truth. It
has no browser-automation artboard, so surfaces match the component artboards.

Starts once the libs/ui components it uses have landed. It does not depend on libs/shared.

#### 3E API: off the bridge

- [ ] **`asChild` → `render`** (4 files), **`type="single"`** (1), **`SelectValue` → `items`** (3).

```bash
X="--exclude-dir=node_modules --exclude-dir=dist --include=*.tsx --include=*.ts"
grep -rlE "asChild|data-\[state=|--radix-|type=\"(single|multiple)\"" $X packages/browser-automation/src | wc -l   # → 0
```

#### 3E UI: match the board

- [ ] **Remove the local palette** (`src/index.css`): the deprecated dark-only `@theme` block and
      the hard-coded `background: #0b1118` on `html, body, #root`.
- [ ] **Migrate the local classes** (12 files): `bg-surface-raised`, `bg-surface`, `border-line`,
      and `text-danger` → `bg-card`, `border-border`, `text-destructive`, and so on (the Styling
      Debt in [AGENTS.md](./packages/browser-automation/AGENTS.md#styling-debt)).
- [ ] **Scene**: import `@semoss/shared/globals.css` to get the backdrop, or record in DESIGN.md
      why this app stays on the flat `background`. That import adds a dependency on
      libs/shared; decide before starting.
- [ ] **Raw palette** (2 files) → tokens; **`-primary` review** (1).

#### 3E Verify

```bash
pnpm exec biome check packages/browser-automation
pnpm --filter @semoss/browser-automation type-check
pnpm --filter @semoss/browser-automation test
```

### Lane 3F - @semoss/terminal

It owns `packages/terminal/src/` and runs
in parallel with the other host lanes. It follows the
[lane template](#lane-template-phases-2-and-3). The board is the source of truth. It
has no terminal artboard, so surfaces match the component artboards.

Starts once Phase 2 has landed for shared, panels, and workbench. Client embeds terminal, so
re-check it inside client after this lane lands.

#### 3F API: off the bridge

- [ ] **`asChild` → `render`** (1 file).

```bash
X="--exclude-dir=node_modules --exclude-dir=dist --include=*.tsx --include=*.ts"
grep -rlE "asChild|data-\[state=|--radix-" $X packages/terminal/src | wc -l   # → 0
```

#### 3F UI: match the board

- [ ] **Tooltip fork** (`src/components/tooltip.tsx`): delete it and use `Tooltip` from
      `@semoss/ui/next` (the inverted board tooltip).
- [ ] **Hand-rolled modals** (`components/terminal/save-modal.tsx`,
      `components/terminal/upload-modal.tsx`): their `fixed inset-0` `bg-black/N` overlays and
      copied `Button` class strings → `Dialog` and `Button`.
- [ ] **Terminal file** (`components/terminal-file/terminal-file.tsx`): hand-rolled
      `backdrop-blur` → a libs/ui surface.
- [ ] **Raw palette** (2 files) → tokens; **`-primary` review** (7).

#### 3F Verify

```bash
pnpm exec biome check packages/terminal
pnpm --filter @semoss/terminal type-check
pnpm --filter @semoss/terminal test
pnpm --filter @semoss/client type-check
```

## Phase 4 - Remove the bridge, clean up, and realign

The bridge exists only for Phases 1–3. Phase 4 starts by deleting all of it.

- [ ] **4.1 Remove the bridge.** Gate: every lane's API greps read zero across `libs/` and
      `packages/` (see [Global counts](#global-counts)). Then, in one change:
  - [ ] Delete the compat helpers in `libs/ui/src/lib/` and their tests: `asChild` → `render`,
        the dismiss bridge, the focus props, `forceMount`, the `--radix-*` aliases, and
        `data-state` mirroring.
  - [ ] Delete each wrapper's Radix-shaped props:
    - `asChild` from every component type
    - the `type="single"` string conversion in Accordion and Toggle Group
    - `checked="indeterminate"` in Checkbox
    - `delayDuration` in Tooltip
    - the `SelectValue` label shim
  - [ ] Delete the bridge tokens in `libs/ui/src/styles/globals.css`: the `secondary-background`
        alias and anything else marked `@deprecated`.
  - [ ] Verify: `pnpm --filter @semoss/ui build`, then `tsc --noEmit` in every shared lib and host,
        all green with no bridge left.
- [ ] **4.2 Dependencies.** Remove `@radix-ui/*`, `radix-ui`, and `vaul` from libs/ui, and align
      `@xyflow/react` to one version across libs/shared, automation, and client. A maintainer runs
      the installs, since they change `pnpm-lock.yaml` (root AGENTS.md rule 14).
- [ ] **4.3 Realign the docs** (can run in parallel with 4.1–4.2):
  - [ ] [DESIGN.md](./DESIGN.md): Component Materials and the board decisions from
        [Board decisions](#board-decisions-to-settle-first); add the flow kit
        to Flow Canvases.
  - [ ] [docs/standards/ui.md](./docs/standards/ui.md): drop anything that still teaches Radix
        props.
  - [ ] [skills/build-component.skill.md](./skills/build-component.skill.md): start from the
        `base-vega` item, use `render` / `useRender`, and match the board.
  - [ ] Each package's AGENTS.md: drop Styling Debt entries that are now done; drop the
        libs/ui AGENTS.md link to this file.
  - [ ] Delete this file once every box is ticked.
- [ ] **4.4 Board re-sync.** Re-read the board's Token map and Tokens artboards, diff them against
      `globals.css`, and close any drift.
- [ ] **4.5 Final sweep**, one session per host in parallel: DESIGN.md's Definition of Done on
      every surface (360px, 1440px, light, dark, reduced transparency, keyboard only, 200%
      zoom), and every global count at zero or noted as an exception in DESIGN.md.

## Global counts

Run from the repo root. Each counts files still to move, excluding `dist`. Each lane carries the
same greps, scoped to its own folders.

```bash
X="--exclude-dir=node_modules --exclude-dir=dist --include=*.tsx --include=*.ts"
# API: must be zero before 4.1
grep -rlE "asChild" $X libs packages | grep -v "^libs/ui/" | wc -l
grep -rlE "onOpenAutoFocus|onCloseAutoFocus|onEscapeKeyDown|onInteractOutside|onPointerDownOutside|forceMount" $X libs packages | grep -v "^libs/ui/" | wc -l
grep -rlE "data-\[state=|--radix-" $X libs packages | grep -v "^libs/ui/" | wc -l
# Radix and vaul left in libs/ui: zero before 4.2
grep -rlE "from ['\"](./@radix-ui|radix-ui|vaul)" libs/ui/src | wc -l
# UI
grep -rlE "backdrop-blur|backdrop-filter|bg-black/[0-9]+" $X libs packages | grep -v "^libs/ui/" | wc -l
grep -rlE "secondary-background|hsl\(var\(--" $X libs packages | wc -l
grep -rl "font-bold" $X libs packages | wc -l
grep -rlE "(text|bg|border|ring|fill|stroke)-primary\b" $X libs packages | grep -v "^libs/ui/" | wc -l   # reviewed, not zero
```
