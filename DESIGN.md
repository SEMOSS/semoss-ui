# DESIGN.md - SEMOSS Design Rulebook

How SEMOSS screens look and are composed in the **Liquid glass compact** language. Code-level
rules (tokens in classes, banned patterns, carve-outs, accessibility, responsive, text casing) live
in [docs/standards/ui.md](./docs/standards/ui.md); package rules for `@semoss/ui` are in
[libs/ui/AGENTS.md](./libs/ui/AGENTS.md).

## Source of Truth

- **The design board is the reference:** "SEMOSS Client: Design Inventory v2", claude.ai artifact
  `13488c22-f53e-403c-be05-fdb89bd3e064`
  ([open](https://claude.ai/artifact/3P7LigDBcQwNHZ7ALm5phy)), read at version
  `1796879450-3f15`. Its Token map, Tokens, and Typography artboards set the values; the
  Variants artboards (Actions, Feedback, Inputs, Choice, Overlays, Data, Chat), Components,
  Components Overlays, Charts, and Flow kit set each component. Values flow one way:
  **board → [globals.css](./libs/ui/src/styles/globals.css) → this file.** Where this file and
  the board disagree, the board wins and this file is the bug.
- **`@semoss/ui` owns the tokens**, light and dark, in `globals.css`. This file gives each
  token's role, never its value.
- **`@semoss/shared` owns the backdrop**: a dusk scene in light and a night scene in dark, painted
  behind every page by [libs/shared/src/styles/globals.css](./libs/shared/src/styles/globals.css).
  An app that does not import it shows the flat `background`.
- **Components come from `@semoss/ui`, one path per file**: `@semoss/ui/button`,
  `@semoss/ui/form`, `@semoss/ui/flow`. There is no root entry and no `@semoss/ui/next`
  (the Radix set is removed). Tokens make a screen theme-compatible, not consistent;
  composition comes from the grammar below.

## Tokens

Names follow shadcn's Base UI theme (`base-vega`) so upstream components read them unedited.
SEMOSS removed the unused `sidebar-primary` pair and `ring-offset`, and adds `success`,
`warning`, `info`, `chart-1` to `chart-13`, and the three glass roles (`glass`, `glass-edge`,
`scrim`). Every token has a light and a dark value; nothing else is a token.

| Token | Role |
|---|---|
| `background` | Flat page colour under the scene; the whole page where the scene is absent |
| `foreground` | Body text on every surface |
| `muted-foreground` | Secondary text, captions, placeholders, icons, handles |
| `card` | Content cards, the flow canvas and nodes, framed tools, Menubar and Navigation Menu bars |
| `popover` | Menus, popups, dialogs, sheets, toasts, and the selected pill in a track |
| `sidebar` | The app sidebar |
| `glass` | Thin material for fields, chips, button groups, and in-page panels |
| `glass-edge` | Light border and top highlight on a translucent surface |
| `border` | Dividers and outlines inside a surface; scrollbar thumbs |
| `input` | Field and control outlines |
| `primary` | The one primary action and checked controls (graphite, light in dark) |
| `secondary` | Secondary buttons and quiet fills |
| `muted` | Tracks, skeletons, keyboard keys, code backgrounds, menu highlights |
| `accent` | Highlighted, active, and pressed items; the skeleton shimmer |
| `ring` | Focus and selection only |
| `scrim` | Dims the page behind a dialog or sheet |
| `destructive`, `success`, `warning`, `info` | Status: failed, done, waiting, running |
| `chart-1` to `chart-13` | Data series, flow node tones, and categories |
| `sidebar-*` | The sidebar's own copy of foreground, accent, border, and ring |

`*-foreground` is the text on its pair. Among the action and status colours only `primary` and
`destructive` have one, because only they fill a button; `success`, `warning`, and `info` are
text, icon, or tint colours, never a solid fill. There is no `assistant` token or Button
variant: AI actions use the ordinary variants. There is no `secondary-background`: use `glass`.

### Radius

Tailwind's default scale; there is no custom `--radius`.

| Class | px | Used for |
|---|---|---|
| `rounded-sm` | 4 | Checkbox, chart legend swatch |
| `rounded-md` | 6 | Kbd, inline code, colour presets, a bubble's tail corner |
| `rounded-lg` | 8 | Tooltip, item media tiles |
| `rounded-xl` | 12 | Menu, select, and tree rows; choice cards; minimap; inset tiles |
| `rounded-2xl` | 16 | Popover, alert, toast, select popup, code block, item, flow node, calendar |
| `rounded-3xl` | 24 | Card, dialog, sheet, command dialog, empty state |
| `rounded-full` | 9999 | Every control: buttons, fields, chips, tracks, tabs, badges |

### Lift

The board calls elevation **lift**; it lives on Tailwind's shadow names. Each step is Tailwind's
default shadow plus an inset top light. Nothing else casts a shadow.

| Class | Board | Used for |
|---|---|---|
| `shadow-xs` | lift-xs | Outlined controls, fields, cards, flow nodes, the flow canvas |
| `shadow-sm` | lift-sm | The selected pill in a track, switch thumbs, reaction pills, flow controls |
| `shadow-md` | lift-md | Menus, popovers, toasts, chart tooltips |
| `shadow-lg` | lift-lg | Dialogs, sheets, the command dialog, a running flow node |

## Workflow

1. **Read the owning surface:** its layout, the nearest sibling, and any local composite. Keep the
   existing navigation and information architecture unless asked to change them.
2. **Classify the surface** with one archetype (see Page Hierarchy).
3. **Reuse in order:** the feature's shell or composite → an `@semoss/ui` component → a small
   local composite → a new component in `libs/ui/src/components/` only when several packages need it.
4. **Set hierarchy before decoration:** title, primary task, one primary action, supporting
   actions, and the minimum information needed.
5. **Cover every state** (see States and Feedback).

When a mockup conflicts with an existing shell, keep the shell unless a redesign was requested. A
redesign keeps navigation destinations, permissions, and capabilities, and establishes one reusable
pattern, not a one-off.

## Glass Grammar

SEMOSS is an operational analytics product: quiet, work-focused layouts for scanning, comparison,
and repeated action. Depth comes from translucent material over the backdrop, not from colour.

- **Layers, back to front:** scene → `sidebar` (chrome) → `glass` (thin material) → `card` →
  `popover`.
- **Two layers deep at most.** A card on the scene, or glass inside a card, is fine; a third
  translucent layer is not. Nest content with spacing and `border`, not another surface.
- **Blur lives only in `libs/ui` components.** Features get glass by using a component, or
  `surfaceVariants` from `@semoss/ui/surface` for a custom surface; never by copying classes.
- **`glass-edge`** is the light border and top highlight on any translucent surface. `border` is
  for dividers inside a surface.
- **`scrim`** dims the page behind a dialog or sheet; overlay components apply it.

### Glass Levels

Each level is a fill, a blur, and a lift. The class recipes are in
[recipes.ts](./libs/ui/src/lib/recipes.ts) and `surfaceVariants`.

| Level | Fill · blur · lift | Used for |
|---|---|---|
| Control, field | `glass` · `backdrop-blur-xl` (24px) · `shadow-xs` | Inputs, selects, secondary buttons, button groups |
| Card | `card` · `backdrop-blur-xl` · `shadow-xs` | Cards, items, alerts, the flow canvas and nodes |
| Popover | `popover` · `backdrop-blur-2xl` (40px) · `shadow-md` | Menus, popovers, select and combobox popups, toasts |
| Overlay | `popover` · `backdrop-blur-2xl` · `shadow-lg` | Dialog, Alert Dialog, Sheet, Command Dialog |
| Sidebar | `sidebar` · `backdrop-blur-xl` · `shadow-xs` | The app sidebar |

Every blur adds `backdrop-saturate-150`.

### Component Materials

The material each component uses. Follow it when swapping or adding a component.

| Material | Components |
|---|---|
| `popover` over `scrim` | Dialog, Alert Dialog, Sheet, Drawer, Command Dialog |
| `popover` | Popover, Hover Card, menus, Select and Combobox popups, Toast, Color Picker panel |
| `card` | Card, Item, Empty, Alert, Code Block, Calendar, Attachment, flow canvas and nodes, Menubar and Navigation Menu bars |
| `glass` | Input, Input Group, Textarea, Select trigger, Color Picker trigger, Field, Button Group, secondary Button, Pagination |
| `sidebar` | Sidebar |
| `muted` | Skeleton, Progress, Slider and Switch tracks, Kbd, inline code, Tabs list and Toggle Group tracks (2px inset) |
| `primary` | The default Button and checked controls |
| `foreground` (inverted) | Tooltip |
| `accent` | Highlighted, active, and pressed items |
| Status tints | Badge, Alert, Field error, Toast types, destructive Button |
| `border` | Separator, Table, Resizable, scrollbar thumbs |

**Status tints** fill at 10% (hover 20%) in light and 15% (hover 25%) in dark, with a 30% border in
both. Status icon tiles (flow nodes, run badges) use the same fill.
Category tints use `chart-N` at 15%.

## Controls

| Size | Height | Padding | Text | Use |
|---|---|---|---|---|
| `xs` | 24 (`h-6`) | `px-2` | `text-xs` | Inline and dense row actions |
| `sm` | 28 (`h-7`) | `px-2.5` | `text-xs` | Dense toolbars and tables |
| `default` | 32 (`h-8`) | `px-3` | `text-sm` | Primary workflows |
| `lg` | 36 (`h-9`) | `px-4` | `text-sm` | Prominent standalone actions |

Icon buttons are squares of the same heights (`icon-xs`, `icon-sm`, `icon`, `icon-lg`). Inputs
and selects are 32 (`sm` 28); tab tracks are 32 with 28 triggers; menu items are 28. Switch is
36×20 (`sm` 28×16), Checkbox 16, Badge 20, Avatar 24, 32, and 40.

- **Focus:** `ring-3` in `ring` at 25%. **Invalid:** `aria-invalid` turns the border
  `destructive` with a `ring-3` at 20% (40% in dark). **Disabled:** `opacity-50`. Components
  apply these; features never restyle them.
- **Loading:** a spinner replaces the button's leading icon and the button sets `aria-busy`.
- One density per region; never mix `default` and `sm` controls in one toolbar.

## Typography

Geist and Geist Mono on Tailwind's text scale; sizes off the scale are not allowed. Geist is 400
for body and captions, 500 for buttons, labels, tabs, and titles, and 600 for `H1` to `H3` only;
never bold. Geist Mono is 400 only, for code, IDs, SQL, variables, and file names. Tracking is
`tracking-tight` from `text-xl` up, none below, and `tracking-wider` on overlines and menu
shortcuts. Durations, counts, and table figures use `tabular-nums`.

| Component | Role | Style |
|---|---|---|
| `H1` | Display (branded only) | `text-6xl` 600 tight |
| `H2` | Page title | `text-4xl` 600 tight |
| `H3` | Section | `text-xl` 600 tight |
| `H4` | Card or panel title | `text-base` 500 |
| `Large` | Emphasis | `text-lg` 500 |
| `Lead` | Page description | `text-base` 400 muted |
| `P` | Body | `text-sm` 400 |
| `Small` | Labels and controls | `text-sm` 500 |
| `Muted` | Captions and meta | `text-xs` 400 muted |
| `Overline` | Page eyebrow only | `text-xs` 500 uppercase `tracking-wider` muted |
| `InlineCode` | Inline code and IDs | `text-xs` mono on `muted`, `rounded-md` |
| `MultilineCode` | Code block | `text-xs` mono, 20px lines, on `muted` |

- Nothing smaller than 12px (`text-xs`). Never pick a heading by visual size.
- Muted `text-xs` only on `card` or `popover`, never straight on the scene.
- Coloured text only for status words; body stays `foreground`.

## Icons

lucide-react at its default stroke (2 on the 24 grid, drawn 1.33 at 16px); never set a custom
stroke width. Icons are `size-4` in controls and rows and `size-5` in empty states and headers,
`muted-foreground` unless they carry status or a category tone.

## Colour

- **One graphite `primary`** carries every primary interactive element. There is no brand colour.
- **`ring` blue** marks focus and selection only, never emphasis or links.
- **Four status roles**: `destructive`, `success`, `warning`, and `info`, always paired with text or
  an icon label. `info` is also the text colour for Running and Editor badges, where `ring` is too
  light for small type.
- **Categories** use `chart-N`; `chart-1` to `chart-8` are the series order. Each slot keeps one hue
  in both themes and clears 3:1 on glass, so any slot works as an icon colour, line, or tint. Chart
  colours are not text colours: label series in `foreground`.
- **Every status colour is text-safe on glass** (light 6.1–6.5:1, dark 6.8–7.8:1), so a status word
  can take its colour; still pair it with an icon or label, never colour alone.

## Charts

Chart components are deferred. `@semoss/ui` ships no chart library and no chart components; it
ships an echarts theme built from the chart tokens at `@semoss/ui/chart-theme`
(`createChartTheme`, `useChartTheme`, `CHART_THEME_NAME`). Every echarts instance outside the
legacy `@semoss/renderer` registers and uses it; the renderer keeps its own echarts and vega
code. The theme carries the board's chart rules:

- **Series:** `chart-1` to `chart-8` in order, never cycled; a ninth series folds into Other in
  `muted-foreground`. Red stays `destructive`, never a series colour.
- **Axes:** one y-axis; `border` gridlines; `foreground` at 30% for baselines and crosshairs; 12px
  `muted-foreground` axis text with `tabular-nums`.
- **Marks:** 2px lines, 4px rounded bar ends, 2px gaps between segments, hover dots with a
  `background` stroke.
- **Legend:** shown from two series up, with a 10px `rounded-sm` swatch.
- **Tooltip:** the popover level, `rounded-2xl`, 12px title and values in `foreground`, never
  the series colour.

## Flow Kit

`@semoss/ui/flow` is the board's Flow kit on `@xyflow/react` (an optional peer: an app that
imports the flow kit installs it). It is generic: domain node types, palettes, and labels live
in the app and reach the kit as props.

- **`FlowCanvas`:** the card level (card fill, 24px blur, `glass-edge` border, `shadow-xs`), with
  no dot grid. `FlowControls` is a glass pill of 28px zoom buttons; `FlowMiniMap` is `card`,
  `rounded-xl`, with a `ring` viewport.
- **`FlowNode`:** the card level, `rounded-2xl`, 56px tall, with a 36px icon tile tinted from its
  `tone` (`chart-N` at 15%), a title, and a description. Hover shows `FlowNodeActions` as a
  popover pill above the node. Selected uses `ring`; on the selected path uses `primary`;
  running adds `shadow-lg` and a sweeping `ring`; done, failed, and waiting borders use
  `success`, `destructive`, and `warning`. Dimmed nodes are 25% opacity.
- **`FlowTableNode`:** a muted header and one row per column (mono `text-xs`), each row with its
  own handle; a matching row tints with `ring`.
- **`FlowEdge`:** `muted-foreground` at 55% by default; selected path `primary`; running `ring`;
  status edges in their status colour; manual links dashed (6 4).
- **`FlowHandle`:** an 8px `muted-foreground` dot with a `background` ring.
- **`FlowGroup`:** collapsed is a dashed `border` on `muted`; expanded is `primary` at 20% on
  `primary` at 5%, with a popover title pill.
- **`FlowStatusBadge`:** Waiting, Running, Needs input, Done, Failed, Skipped, and Cancelled on
  `Badge`; Waiting, Skipped, and Cancelled use `secondary`.
- **Categories:** one `chart-N` tone per node category, shared by every flow editor.

## Page Hierarchy, Shape, and Density

### Surface Archetypes

| Surface | Composition |
|---|---|
| List, catalog, dashboard | Page header → compact filters/actions → results summary → table or collection → pagination |
| Detail or settings | Breadcrumb if needed → title/description/actions → grouped sections or tabs → sticky actions only for long forms |
| Editor or workbench | Stable chrome → toolbar → resizable work area → contextual inspector; maximize the canvas |
| Conversational workbench | Readable conversation → anchored composer → contextual work area; tabs when space is tight |
| Focused task or form | Narrow column → grouped fields → inline validation → explicit cancel/submit |
| Overlay | `Dialog` for decisions, `Sheet` for contextual detail, `Drawer` for mobile tasks, `Popover` for brief anchored controls |

One archetype per screen. A dashboard may use cards for repeated metrics; a settings page does not
wrap every group in a card.

### Layout

- Navigation stays in the owning layout under a transparent 52px (`h-13`) top bar. Never nest
  `main` landmarks.
- A page starts with one `H2` and an optional `Lead`; sections are `H3`, cards and panels `H4`.
- Page header: title and description left, task actions right; stacks on narrow screens.
- Spacing groups content: `gap-2` within a control group, `gap-4` within a section, `gap-6` between
  sections. New shells start at `p-4 md:p-6`.
- Prose uses `max-w-prose`; tables, editors, charts, and work areas use the full width.
- Popups have board widths: dialog and command 448px, sheet 384, popover and input 288, hover card
  and color picker 256, menus 192, select 176, toast 356. The components set them.

### Shape and Density

- Shape follows the [radius table](#radius): controls are pills, cards and dialogs
  `rounded-3xl`, popups and framed tools `rounded-2xl`, rows inside them `rounded-xl`. The
  component owns its radius and padding; do not override them.
- Cards are for repeated entities, summaries, or tools. Sections are normally unframed; never nest
  cards for spacing.
- Control sizes are in [Controls](#controls). One density per region.

### Page-level exceptions

There are none. The board's one-off values do not become page styles: every sidebar (client,
collaboration, playground) uses the libs/ui `Sidebar` and its `sidebar` material so they look
alike, and tiles, wordmarks, rings, and fills use the component's own radius, weight, and
tokens. Add nothing special at the page level; fix the component in `libs/ui` instead.

### Literal-colour carve-outs

These are data or brand, not styling, so they keep literal colours. Each site says why in a
comment; nothing else is exempt ([ui.md: Carve-Outs](./docs/standards/ui.md#carve-outs)).

- **Brand marks**: `libs/shared/src/components/connector-brand-icon.tsx` and the images under
  `assets/img/`. A third party owns those colours.
- **User data**: colours a user picks and stores, such as topic colours
  (`topic-tone.ts` in collaboration), the colour pickers and ECharts series, label, and
  visual-map settings in the client's `blocks-workspace/blocks/settings/**`, and block styles in
  the renderer. They render the stored value; they are never defaults for the app's own chrome.
- **Transparent previews**: `bg-white` behind the inline image in
  `libs/shared/src/components/cell-output/inline-image.tsx`, so transparent PNGs stay legible
  in dark mode.

### Structural carve-outs

These keep a component's own structure where matching the board literally would mean a rewrite
whose risk outweighs the gain. They are structure, not style: each still uses libs/ui tokens and
materials.

- **Workbench resizer** (`libs/workbench/src/components/dock/workbench-resizer.tsx`): the dock
  keeps its own pointer-driven resize handle instead of `@semoss/ui/resizable`. Its layout is a
  weight tree plus pixel border sizes clamped by each panel's `minWidth`/`maxWidth`, and tab
  splits by ratio, all persisted in the host's snapshot; `react-resizable-panels` is percent
  based and would need that tree and snapshot format rewritten. The grip is the board's 12x20
  `card` tab. `RoomLayout` in the playground, which is a plain two-pane split, does use `resizable`.
- **Workbench tabs** (`workbench-tab.tsx`): drag-to-dock, inline rename, pin, close, and tabs
  turned on their side in a rail need their own `role="tab"` elements, so they are not Base UI
  `Tabs`. They draw the `sm` Tabs look: an h-6 pill on a `muted` track, the selected one the
  `popover` pill.
- **Connector lists** (`libs/connectors`): rows are `Item`s with `border` dividers inside one list,
  not a `Table`. Mail, calendar, Drive, Docs, and Teams share `ul`/`li` rows (some nested), one
  column of icon, text, and trailing action in a narrow pane; list semantics and the focus
  hand-off between rows matter more there than columns.
- **Playground composer** (`components/room/room-input.tsx`): the card, focus ring, and toolbar
  row follow `InputGroup`, but the editor stays Lexical, since slash commands, mentions, and
  prompt history cannot run in a `Textarea`.
- **Playground Workspace frame**: the room splits conversation and Workspace with `resizable`
  panes (the user can size the Workspace) instead of a fixed `grid-cols-[520px_52px_...]`. Its
  rail is the dock's 48px side rail, shared with the AppEditor, and the Files tree is the shared
  explorer (nested, renamable, with a context menu), not a flat two-column table.
- **Automation editor** (`packages/automation`): the Run panel is a dock panel owned by the host
  workbench, so its size follows the dock's layout rather than a fixed 640x336 frame, and its
  failure banner stays in the Run tab (the run state it reads lives there) instead of above the
  canvas. The canvas zoom control is the kit's 28px `FlowControls` pill, not a 44px `card`
  button. Step nodes show the run duration and a failed or waiting state on their status line;
  the board's row count has no source in the run data, so it is not drawn.

### Actions and Controls

- One primary action (`default`) per page or task; `secondary` or `outline` for supporting,
  `ghost` for low-emphasis chrome, `destructive` only for destructive actions.
- The primary action is last in a left-to-right group.
- `ButtonGroup` for related buttons, `ToggleGroup` for on/off options, `Tabs` to switch the content
  below, menus for related choices. Never a row of unrelated text buttons for a mode or setting.
- Keep destructive actions away from routine ones; confirm hard-to-reverse operations.

### Forms

- Fields stack with `gap-3.5`; inside a field, label, control, and description sit `gap-1.5`
  apart. Labels are `text-sm` 500; descriptions `text-xs` muted. An error replaces the
  description in the same slot as `text-xs` `destructive` and turns the control invalid.
- `FormSwitch` and `FormCheckbox` are rows: label and description left, control right.
- `FormActions` sits right-aligned under the fields: Cancel (`secondary`) then the submit button
  (`default`), both 32px. While submitting, the submit button shows the spinner, the form is
  busy, and repeat submits are blocked; an invalid submit focuses the first invalid field.
- Code rules: [react.md: Forms](./docs/standards/react.md#forms).

### Conversational Workbenches

- Standalone chat sits in a readable column with the composer anchored below; attachments above the
  editor, compact controls below; overflow actions go in a menu, never clipped.
- Messages from the user are tinted bubbles aligned to the end; replies are unframed. Bubbles
  never blur.
- Group consecutive tool steps without crossing assistant text. Active and failed groups expand;
  completed ones collapse; reasoning starts collapsed. Running steps shimmer. Pending approvals
  and questions always stay visible. Expanding never runs or approves a tool.
- Keep chat and editors mounted across view switches, resizes, and maximizing; preserve drafts,
  scroll, and unsaved edits. On narrow layouts use `Tabs`, with only the visible pane reachable.

## Glass Accessibility

- **Contrast over the scene:** text and status colours meet their ratio on `glass` and `card` over
  the brightest part of the backdrop, not over a flat colour
  ([contrast rules](./docs/standards/ui.md#contrast-reflow-and-pointer-targets)).
- **Reduced transparency:** `globals.css` swaps `glass`, `card`, `sidebar`, and `popover` for
  opaque colours of the same tone under `prefers-reduced-transparency` and where
  `backdrop-filter` is unsupported; `sidebar` follows `card`. Never rely on blur to separate
  content; the layout must read on the opaque fallback.
- **Reduced motion:** `shimmer` and popup motion stop under `prefers-reduced-motion`; state never
  depends on animation.
- **Forced colours:** material and shadow disappear, so every surface keeps a real border and state
  never depends on tint, blur, or elevation alone.

## States and Feedback

- **Loading:** keep the geometry. `Skeleton` (with the shimmer) for content, `Spinner` in a
  control or compact region, `LoadingScreen` only when a whole route or shell is unavailable.
  Disable and label the triggering control.
- **Empty:** tell empty apart from filtered-empty. Give a title, a useful description, and one next
  action; filtered-empty offers to clear filters.
- **Error:** an `Alert` near the failed content with a recovery action. `toast` is for transient
  feedback, never the only record of a persistent error.
- **Forms:** see [Forms](#forms) above and [ui.md](./docs/standards/ui.md#forms-and-status-messages).
- **Destructive:** explain the consequence, confirm, and return focus to a logical control.

## Responsive Layout

- No horizontal page scroll at 360 CSS px. A table, editor, canvas, or code block may scroll inside
  its own labelled region; `scroll-fade-x` marks an edge that scrolls.
- Stack headers, forms, action groups, cards, and list items on narrow screens; let controls wrap.
- Tables pick one approach deliberately: horizontal overflow with essential columns visible,
  column prioritization, or an alternate small-screen view. Never two unsynchronized models.

## Definition of Done

Review the affected surface at:

| Check | Coverage |
|---|---|
| Viewports | 360px mobile, 1440px laptop, wider desktop |
| Themes | Light (dusk) and dark (night) |
| Backdrop | Over the brightest and darkest parts of the scene |
| Transparency | Reduced transparency emulated: opaque fallbacks still read |
| Content | Empty, typical, long strings, dense results |
| Async | Loading, success, failure |
| Input | Keyboard only, visible focus |
| Zoom | 200% without lost content or controls |

There is no automated design check; lint and builds do not replace this review. Report anything
you could not exercise. The [review-change skill](./skills/review-change.skill.md) runs the rest.
