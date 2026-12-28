# DESIGN.md - SEMOSS Design Rulebook

How SEMOSS screens look and are composed in the **SEMOSS design aesthetic**: compact, quiet
surfaces with a light frost over each app's backdrop scene, graphite actions, and colour reserved
for status and data. Code-level
rules (tokens in classes, banned patterns, carve-outs, accessibility, responsive, text casing) live
in [docs/standards/ui.md](./docs/standards/ui.md); package rules for `@semoss/ui` are in
[libs/ui/AGENTS.md](./libs/ui/AGENTS.md).

## Source of Truth

- **`@semoss/ui` owns the tokens**, light and dark, in `globals.css`. This file gives each
  token's role, never its value.
- **Each app owns its backdrop**: a dusk scene in light and a night scene in dark, painted behind
  every page by a rule in the app's own `src/index.css` from its own `src/assets/backdrops/`, so
  an app can change its scene without touching another. An app without one shows the flat
  `background`. An admin theme can replace an app's scene and override its tokens at runtime
  (`<PlatformTheme app="…" />` in `@semoss/shared`, edited at Settings → Theme in the client);
  that is theme data, not a design change, so the values here stay the defaults.
- **Components come from `@semoss/ui`, one path per file**: `@semoss/ui/button`,
  `@semoss/ui/form`, `@semoss/ui/flow`.
  (the Radix set is removed). Tokens make a screen theme-compatible, not consistent;
  composition comes from the grammar below.

## Tokens

Names follow shadcn's Base UI theme (`base-vega`) so upstream components read them unedited.
SEMOSS removed the unused `sidebar-primary` pair and `ring-offset`, and adds `success`,
`warning`, `info`, `chart-1` to `chart-13`, and three surface roles (`control`, `edge`, `scrim`).
Every token has a light and a dark value; nothing else is a token.

| Token | Role |
|---|---|
| `background` | Flat page colour under the scene; the whole page where the scene is absent |
| `foreground` | Body text on every surface |
| `muted-foreground` | Secondary text, captions, placeholders, icons, handles |
| `card` | Content cards, the flow canvas and nodes, framed tools, the Navigation Menu bar |
| `card-solid` | `card` made opaque: the base under avatar fallbacks, flow handles, and chart hover dots and bar gaps, so overlapping marks never show through |
| `popover` | Menus, popups, dialogs, sheets, toasts |
| `sidebar` | The app shell's navigation drawer and the workbench's panels |
| `control` | Thin translucent fill for fields, chips, button groups, and in-page panels |
| `edge` | Light border and top highlight on a translucent surface |
| `border` | Dividers and outlines inside a surface; scrollbar thumbs |
| `input` | Field and control outlines, dark enough for 3:1 against the surface |
| `primary` | The one primary action and checked controls (graphite, light in dark) |
| `secondary` | Secondary buttons, the round menu button, and quiet fills: a flat grey tint |
| `muted` | Tracks, skeletons, keyboard keys (`font-mono`), code backgrounds, menu highlights |
| `track` | The Tabs pill track, a step heavier than `muted` so the selected pill reads |
| `accent` | Highlighted, active, open, and pressed items; the selected pill in a track; the skeleton shimmer |
| `ring` | Focus and selection only |
| `scrim` | Neutral black dim behind a dialog or sheet |
| `destructive`, `success`, `warning`, `info` | Status: failed, done, waiting, running |
| `chart-1` to `chart-13` | Data series, flow node tones, and categories |
| `sidebar-*` | The sidebar's own copy of foreground, accent, border, and ring |

`*-foreground` is the text on its pair. Among the action and status colours only `primary` and
`destructive` have one, because only they fill a button; `success`, `warning`, and `info` are
text, icon, or tint colours, never a solid fill. There is no `assistant` token or Button
variant: AI actions use the ordinary variants. There is no `secondary-background`: use `control`.

### Radius

Tailwind's default scale; there is no custom `--radius`.

| Class | px | Used for |
|---|---|---|
| `rounded-sm` | 4 | Checkbox, chart legend swatch |
| `rounded-md` | 6 | Kbd, inline code, colour presets, a bubble's tail corner, `tag` badges |
| `rounded-lg` | 8 | Tooltip, item media tiles |
| `rounded-xl` | 12 | Menu, select, and tree rows; choice cards; minimap; inset tiles |
| `rounded-2xl` | 16 | Popover, alert, toast, select popup, code block, item, flow node, calendar, workbench rails, panels, and tabsets |
| `rounded-3xl` | 24 | Card, dialog, sheet, command dialog, empty state, the chat composer |
| `rounded-full` | 9999 | Every control: buttons, fields, chips, tracks, tabs, badges |

### Lift

The board calls elevation **lift**; it lives on Tailwind's shadow names. Each step is Tailwind's
default shadow plus an inset top light; `shadow-xs` swaps the drop for a hairline outline and a
soft blur, so resting controls stay crisp rather than heavy. Nothing else casts a shadow.

| Class | Board | Used for |
|---|---|---|
| `shadow-xs` | lift-xs | Outlined controls, fields, cards, flow nodes, the flow canvas, workbench panels |
| `shadow-sm` | lift-sm | The selected pill in a track, switch thumbs, reaction pills, flow controls, selected and finished flow nodes |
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

## Surface Grammar

SEMOSS is an operational analytics product: quiet, work-focused layouts for scanning, comparison,
and repeated action. Depth comes from translucent surfaces with a light frost over the backdrop,
not from colour. The frost stays light on purpose: the scene should still read through a panel.

- **Layers, back to front:** scene → `sidebar` (chrome) → `control` (thin fill) → `card` →
  `popover`.
- **Two layers deep at most.** A card on the scene, or a `control` surface inside a card, is
  fine; a third translucent layer is not. Nest content with spacing and `border`, not another
  surface.
- **Blur lives only in `libs/ui` components.** Features get a surface by using a component, or
  `surfaceVariants` from `@semoss/ui/surface` for a custom surface; never by copying classes.
- **`edge`** is the light border and top highlight on any translucent surface. `border` is for
  dividers inside a surface.
- **`scrim`** dims the page behind a dialog or sheet; overlay components apply it.

### Surface Levels

Each level is a fill, a blur, and a lift. The class recipes are in
[recipes.ts](./libs/ui/src/lib/recipes.ts) and `surfaceVariants`.

| Level | Fill · blur · lift | Used for |
|---|---|---|
| Control, field | `control` · `backdrop-blur-md` · `shadow-xs` | Inputs, selects, button groups |
| Card | `card` · `backdrop-blur-md` · `shadow-xs` | Cards, items, alerts, the flow canvas and nodes |
| Popover | `popover` · `backdrop-blur-lg` · `shadow-md` | Menus, popovers, select and combobox popups, toasts |
| Overlay | `popover` · `backdrop-blur-lg` · `shadow-lg` | Dialog, Alert Dialog, Sheet, Command Dialog |
| Sidebar | `sidebar` · `backdrop-blur-md` · `shadow-xs` | The app shell's navigation drawer |
| Panel | `sidebar` · no blur · `shadow-xs` | Workbench rails, open panel bodies, and tabsets |

Every blur adds `backdrop-saturate-140`. The `panel` level has no backdrop filter at all: each
workbench panel is its own view, so it stays flat rather than frosting what sits behind it.

### Component Materials

The material each component uses. Follow it when swapping or adding a component.

| Material | Components |
|---|---|
| `popover` over `scrim` | Dialog, Alert Dialog, Sheet, Drawer, Command Dialog |
| `popover` | Popover, Hover Card, menus, Select and Combobox popups, Toast, Color Picker panel, Date Picker and Date Range Picker calendars |
| `card` | Card, Item, Empty, Alert, Code Block, Calendar (flattened inside a popover), Attachment and File Dropzone chips, flow canvas and nodes, the Navigation Menu bar |
| `control` | Input, Input Group, Textarea, Select and Combobox triggers, the Combobox chips field, Combobox Search (flat, inside the popup), Color Picker, Date, Date Range, Time and Date Time Pickers, Password Input, Search Input, File Dropzone and Image Picker wells, Field, Button Group |
| `secondary` (flat, no edge or blur) | secondary Button (an `edge` border on hover and open), secondary Badge, Combobox chips, the file input's button, the app shell's menu button |
| `sidebar` | Sidebar (`sidebar-border` edge), the app shell's drawer, Menubar (no lift) |
| `panel` (`sidebar`, unblurred) | Workbench rails, open panel bodies, and tabsets |
| `muted` | Skeleton, Progress, Slider and Switch tracks, Kbd, inline code, Toggle Group track (`p-0.5` inset) |
| `track` | Tabs list (`p-0.5` inset) |
| `primary` | The default Button and checked controls |
| `foreground` (inverted) | Tooltip |
| `accent` | Highlighted, active, and pressed items; selected Table rows (hover at 55%); the current Pagination page and selected Tabs pill (inset `edge` ring, `shadow-xs` and `shadow-sm`) |
| Status tints | Status Badges, Alert, Field error, Toast types, destructive Button |
| `muted`, `rounded-md` | `tag` Badge: topics and categories, with room for a leading swatch. A `tone` swaps the fill for the category tint (`bg-chart-N/15`, `dark:bg-chart-N/20`); the label stays `foreground` |
| `border` | Separator, Table, Resizable, scrollbar thumbs |

**Status tints** are `bg-<status>/10 hover:bg-<status>/20` in light and `dark:bg-<status>/15
dark:hover:bg-<status>/25` in dark, with `border-<status>/30` in both. Status icon tiles (flow nodes, run badges) use the same fill.
Category tints are `bg-chart-N/15` (`dark:bg-chart-N/20`).

## Controls

| Size | Height | Padding | Text | Use |
|---|---|---|---|---|
| `xs` | 24 (`h-6`) | `px-2` | `text-xs` | Inline and dense row actions |
| `sm` | 28 (`h-7`) | `px-2.5` | `text-xs` | Dense toolbars and tables |
| `default` | 32 (`h-8`) | `px-3` | `text-sm` | Primary workflows |
| `lg` | 36 (`h-9`) | `px-4` | `text-sm` | Prominent standalone actions |

Icon buttons are squares of the same heights (`icon-xs`, `icon-sm`, `icon`, `icon-lg`). Inputs
and selects are 32 (`sm` 28); tab tracks are 32 with 28 triggers; menu items are 28. Switch is
36×20 (`sm` 28×16), Checkbox 16, Badge 20 (`sm` 16, for a count on an icon button's corner), Avatar 24, 32, and 40.

- **Focus:** `focusRing` in recipes.ts: `ring-2 ring-ring ring-offset-2 ring-offset-background`,
  and the border turns `border-ring`. **Invalid:** `aria-invalid` turns the border
  `border-destructive` with `ring-3 ring-destructive/20` (`dark:ring-destructive/40`). **Disabled:** `opacity-50`. Components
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
| `H1` | Display (branded only) | `text-5xl` (48/48) 600 tight |
| `H2` | Page title | `text-3xl` (30/36) 600 tight |
| `H3` | Section | `text-xl` 600 tight |
| `H4` | Card or panel title | `text-base` 500 |
| `Large` | Emphasis | `text-lg` 500 |
| `Lead` | Page description | `text-base` 400 muted |
| `P` | Body | `text-sm` 400 |
| `Small` | Labels and controls | `text-sm` 500 |
| `Muted` | Captions and meta | `text-xs` 400 muted |
| `Overline` | Page eyebrow only | `text-xs` 500 uppercase `tracking-wider` muted |
| `InlineCode` | Inline code and IDs | `text-xs` mono on `muted`, `rounded-md` |
| `MultilineCode` | Code block | `text-xs` mono, `leading-5`, on `muted` |

- Nothing smaller than `text-xs`. Never pick a heading by visual size.
- Line heights are the text scale's own pairs (`text-xs` through `text-5xl`); override only with a
  `leading-*` step, never a unitless or arbitrary line height.
- Muted `text-xs` only on `card` or `popover`, never straight on the scene.
- Coloured text only for status words; body stays `foreground`.

## Icons

lucide-react at its default stroke; never set a custom
stroke width. Icons are `size-4` in controls and rows and `size-5` in empty states and headers,
`muted-foreground` unless they carry status or a category tone.

## Colour

- **One graphite `primary`** carries every primary interactive element. There is no brand colour.
- **`ring` blue** marks focus and selection only, never emphasis or links. Something under way
  now (the current meeting, a running step) takes the `info` status tint instead.
- **Four status roles**: `destructive`, `success`, `warning`, and `info`, always paired with text or
  an icon label. `info` is also the text colour for Running and Editor badges, where `ring` is too
  light for small type.
- **Categories** use `chart-N`; `chart-1` to `chart-8` are the series order. Each slot keeps one hue
  in both themes and clears 3:1 on `control`, so any slot works as an icon colour, line, or tint. Chart
  colours are not text colours: label series in `foreground`.
- **Every status colour is text-safe on `control` and `card`** (light 6.1–6.5:1, dark 6.8–7.8:1), so a status word
  can take its colour; still pair it with an icon or label, never colour alone.

## Charts

Chart components are deferred. `@semoss/ui` ships no chart library and no chart components; it
ships an echarts theme built from the chart tokens at `@semoss/ui/chart-theme`
(`createChartTheme`, `useChartTheme`, `CHART_THEME_NAME`). Every echarts instance outside the
legacy `@semoss/renderer` registers and uses it; the renderer keeps its own echarts and vega
code. The theme carries the board's chart rules:

- **Series:** `chart-1` to `chart-8` in order, never cycled; a ninth series folds into Other in
  `muted-foreground`. Red stays `destructive`, never a series colour.
- **Axes:** one y-axis; `border` gridlines; `foreground/30` for baselines and crosshairs; `text-xs`
  `muted-foreground` axis text with `tabular-nums`.
- **Marks:** thin lines, rounded bar ends, and small gaps between segments (the theme sets
  them), hover dots with a
  `background` stroke.
- **Legend:** shown from two series up, with a small `rounded-sm` swatch.
- **Tooltip:** the popover level, `rounded-2xl`, `text-xs` title and values in `foreground`, never
  the series colour.

## Flow Kit

`@semoss/ui/flow` is the board's Flow kit on `@xyflow/react` (an optional peer: an app that
imports the flow kit installs it). It is generic: domain node types, palettes, and labels live
in the app and reach the kit as props.

- **`FlowCanvas`:** the card level (`bg-card`, `backdrop-blur-md`, `border-edge`, `shadow-xs`), with
  no dot grid. `FlowControls` is a `control` pill (`p-0.5`, `gap-1`) of `icon-sm` ghost zoom buttons; `FlowMiniMap` is `card`,
  `rounded-xl`, with a `ring` viewport.
- **`FlowNode`:** the card level, `rounded-2xl`, `h-14`, with a `size-9` icon tile tinted from its
  `tone` (`bg-chart-N/15`, `dark:bg-chart-N/20`), a title, and a description. Hover shows `FlowNodeActions` as a
  popover pill above the node. Selected is `ring-2 ring-ring ring-offset-2` with `shadow-sm`; on the selected path uses `primary`;
  idle nodes are flat (`shadow-none`); running adds `shadow-lg` and a sweeping `ring`; done, failed,
  and waiting borders use `success`, `destructive`, and `warning` with `shadow-sm`. Dimmed nodes are `opacity-25`.
- **`FlowTableNode`:** a muted header and one row per column (mono `text-xs`), each row with its
  own handle; a matching row tints with `ring`.
- **`FlowEdge`:** `muted-foreground/60` by default; selected path `primary` at `stroke-2`;
  running `ring`; status edges in their status colour; manual links dashed. The kit sets stroke widths.
- **`FlowHandle`:** a `size-2` `muted-foreground/60` dot on `card-solid` with a `background` ring.
- **`FlowGroup`:** collapsed is a dashed `border` on `muted`; expanded is `border-primary/20` on
  `bg-primary/5`, with a popover title pill.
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

### App Shell

Every app (client, playground, collaboration) has the same shell, built from
[`@semoss/shared` layout feature](./libs/shared/src/features/layout/). The app supplies its
navigation, labels, and pinned or open state; the shell supplies the look.

- **Top bar** (`LayoutAppBar`): `h-13`, with no fill and no blur at any width, so the scene
  shows through. Its start holds the menu button and brand, or a page's own title; its end holds
  search, notifications, and page actions. A page that needs a surface draws it below the bar.
- **Menu button** (`LayoutAppMenuButton`): a round `secondary` icon button at the bar's start
  while the drawer is not pinned, followed by the brand (`LayoutAppBrand`: logo, then name). Click
  and hover both open the drawer.
- **Drawer** (each app draws its own from libs/ui `Sidebar` parts, the same markup in `GlobalNav`, `CollaborationNavigation` and the client `Sidebar`): a `w-72` libs/ui `Sidebar` (`collapsible="none"`) with a brand row
  and pin button (`SidebarPinButton`: a pin while the drawer floats, an X that closes and unpins it while pinned, with a tooltip naming its action), the app's navigation groups, and a footer (Help, then the account row). Groups
  sit `gap-4` apart under their muted labels and the drawer draws no rules between them; the scroll
  list fades at its bottom edge instead (`scroll-fade-y`). Every trailing control is a `size-6` cell on one right edge: `SidebarMenuAction` for a row's menu or disclosure (hover-only with a mouse, always on touch) and `SidebarMenuBadge` for a count; a group heading takes `SidebarGroupLabel expandable`, whose chevron hangs in the gutter. Apps add no spacing or wrapper spans of their own. Pinned,
  it is an aside in the page's row (only on wide screens); otherwise it opens over the page in a `Sheet` with no scrim
  and closes when the pointer leaves it, unless one of its menus is open. Closing returns focus to
  the menu button, unless something outside the drawer (search) has taken it. There is no
  floating sidebar and no icon rail.
- **A route with its own header** (a playground room, a collaboration room) puts its title and
  controls into the bar's slots instead of drawing a second bar.
- Navigation stays in the owning layout. Never nest `main` landmarks.

### Sign In

Every app's sign-in page has one layout, which the app owns: its logo top-left, then the shared
[`LoginForm`](./libs/shared/src/features/login/login-form.tsx) in a `Card` at `max-w-sm`, with no
fill and no image so the app's backdrop is the only picture. libs/shared exports the form, never
the page. Routed apps draw it on `/login`; the terminal, which has no router, draws it in its own
`LoginGate`. There are no login hero images.

### Layout

- A page starts with one `H2` and an optional `Lead`; sections are `H3`, cards and panels `H4`.
- Page header: title and description left, task actions right; stacks on narrow screens.
- Spacing groups content: `gap-2` within a control group, `gap-4` within a section, `gap-6` between
  sections. New shells start at `p-4 md:p-6`.
- Prose uses `max-w-prose`; tables, editors, charts, and work areas use the full width.
- Popups have board widths, set by the components: dialog `sm:max-w-md`, sheet `sm:max-w-sm`,
  popover `w-72`, hover card and color picker `w-64`; menus and selects size to their trigger
  (`--anchor-width`). Select and Combobox popups open just below their trigger (`sideOffset`
  4), never over it, so the trigger's open ring stays in view.

### Shape and Density

- Shape follows the [radius table](#radius): controls are pills, cards and dialogs
  `rounded-3xl`, popups and framed tools `rounded-2xl`, rows inside them `rounded-xl`. The
  component owns its radius and padding; do not override them.
- Cards are for repeated entities, summaries, or tools. Sections are normally unframed; never nest
  cards for spacing.
- Control sizes are in [Controls](#controls). One density per region.

### Page-level exceptions

There are none. The board's one-off values do not become page styles: every app's navigation is
the shared [App Shell](#app-shell) drawer, and tiles, wordmarks, rings, and fills use the
component's own radius, weight, and tokens. Add nothing special at the page level; fix the
component in `libs/ui` (or the shared composite in `libs/shared`) instead.

### Kit Conventions

Which kit part draws a recurring board element:

- **Topic and category chips** are `Badge variant="tag"`; status words stay on the status Badge
  variants. A list of user-typed tags (the catalog's) passes `tone`, one of `chart-1` to `chart-8`
  hashed from the tag text, so a tag keeps one colour everywhere; chips for fixed categories pick
  their tone by meaning instead.
- **A picker in a toolbar** (the composer's model picker) is `EngineSelect triggerVariant="ghost"`,
  a compact ghost `sm` button; the default `field` trigger is for forms.
- **A searchable picker** (engine, project, model) is `EngineSelect` or `ProjectSelect`: a
  `ComboboxSelectTrigger` in the Select shell that keeps its ring while open, and `ComboboxSearch`
  first in the popup, a flat `control` field whose border turns `ring` on focus. One ring at a
  time, and never a `muted` search field, since `muted` is the highlighted row. An empty picker
  shows its `placeholder` in `muted-foreground`; callers never restyle the trigger.
- **Tags typed or picked** are `ComboboxChips` with a `ComboboxChip` per tag (`removeLabel` names
  its remove button) and `ComboboxItem` suggestions.
- **An entity's detail header** is `LayoutEntityHeader`: a `size-18` icon, the title, and the ID as plain
  `text-xs` mono `muted-foreground` text, not `InlineCode`.
- **Icon tiles** for a flow step or category are `bg-chart-N/15` (`dark:bg-chart-N/20`) behind the tone's colour, as
  `FlowNode` draws them.
- **The workbench is never wrapped in a card.** Its rails and panels draw their own `panel`
  surface on the scene.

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
  `Tabs`. They draw the `sm` Tabs look: an h-6 pill on the `track`, the selected one the
  `popover` pill.
- **Connector lists** (`libs/connectors`): rows are `Item`s with `border` dividers inside one list,
  not a `Table`. Mail, calendar, Drive, Docs, and Teams share `ul`/`li` rows (some nested), one
  column of icon, text, and trailing action in a narrow pane; list semantics and the focus
  hand-off between rows matter more there than columns.
- **Playground composer** (`components/room/room-input.tsx`): a `rounded-3xl` card with the
  field focus ring and a toolbar row, following `InputGroup`, but the editor stays Lexical, since slash commands, mentions, and
  prompt history cannot run in a `Textarea`.
- **Playground Workspace frame**: the room splits conversation and Workspace with `resizable`
  panes (the user can size the Workspace) instead of a fixed `grid-cols-[520px_52px_...]`. Its
  rail is the dock's `w-12` side rail, shared with the AppEditor, and the Files tree is the shared
  explorer (nested, renamable, with a context menu), not a flat two-column table.
- **Automation editor** (`packages/automation`): the Run panel is a dock panel owned by the host
  workbench, so its size follows the dock's layout rather than a fixed 640x336 frame. Step nodes
  show a row count after the run duration only when the run retained that step's table; a step
  without one shows no count rather than a zero.

### Actions and Controls

- One primary action (`default`) per page or task; `secondary` or `outline` for supporting,
  `ghost` for low-emphasis chrome, `destructive` only for destructive actions.
- The primary action is last in a left-to-right group.
- `ButtonGroup` for related buttons, `ToggleGroup` for on/off options, `Tabs` to switch the content
  below, menus for related choices. Never a row of unrelated text buttons for a mode or setting.
- Keep destructive actions away from routine ones; confirm hard-to-reverse operations.
- A link that looks like a button is `Button` with `render={<a />}`; there is no ButtonLink.
- A tile that is itself a link or button is `Item` with `render`. `Card` stays static: in the rare
  case a card leads somewhere, put the link on its title or in its footer, not around the card.

### Forms

- Fields stack with `gap-3.5`; inside a field, label, control, and description sit `gap-1.5`
  apart. Labels are `text-sm` 500; descriptions `text-xs` muted. An error replaces the
  description in the same slot as `text-xs` `destructive` and turns the control invalid.
- `FormSwitch` and `FormCheckbox` are rows: label and description left, control right.
- **One component per value, never a native input.** Each kind of value has one `@semoss/ui`
  control and a `Form*` wrapper; never `<input type="color|file|date|time|datetime-local|password|search">`.

  | Value | Control | Form wrapper |
  |---|---|---|
  | `#RRGGBB` colour | `ColorPicker` | `FormColorPicker` |
  | Files (`File` or `File[]`) | `FileDropzone` | `FormFileDropzone` |
  | One image (`File \| null`) | `ImagePicker` | `FormImagePicker` |
  | A day (`Date`) | `DatePicker` | `FormDatePicker` |
  | A from and to day (`DateRange`) | `DateRangePicker` | `FormDateRangePicker` |
  | A time of day (`HH:mm`), optional zone | `TimePicker` | `FormTimePicker` |
  | A day and time (`Date`), optional zone | `DateTimePicker` | `FormDateTimePicker` |
  | A password | `PasswordInput` | `FormPasswordInput` |
  | A search query | `SearchInput` | none (it is not a form value) |

  Date and time fields are the same `h-8` Input as every other field: a calendar or clock
  addon at the end, the locale's medium date (`Dec 12, 2026`, a range `Dec 8 – Dec 12, 2026`), and
  `minDate`/`maxDate` to disable days. The calendar opens in a popover. A time zone is an
  optional Select beside the time, stored beside the value. Dropzone and image wells are the
  dashed `input` border on `control`, `ring` while a file is dragged over; an empty list that
  invites adding (knowledge, tools) uses the same dashed well. A chosen image is a `size-20`
  tile (rounded square, or circle for an avatar) with labelled Replace (`outline`) and Remove
  (`ghost`) buttons. A refused file (type or size) becomes the field's error and says which file
  and why. Search fields wait 300ms after typing before they search, clear on Escape, and show a
  shortcut Kbd, a Spinner, or a match count only when relevant.
- `FormActions` sits right-aligned under the fields: Cancel (`secondary`) then the submit button
  (`default`), both `h-8`. While submitting, the submit button shows the spinner, the form is
  busy, and repeat submits are blocked; an invalid submit focuses the first invalid field.
- Code rules: [react.md: Forms](./docs/standards/react.md#forms).

### Conversational Workbenches

- Standalone chat sits in a readable column with the composer anchored below; attachments above the
  editor, compact controls below; overflow actions go in a menu, never clipped.
- Messages from the user are `Bubble variant="tinted" align="end"`; replies are unframed.
  Bubbles never blur.
- A tool step is a plain row while collapsed; expanded, it is a `rounded-3xl` card with a `control`
  header strip. A tool open in the active dock panel keeps an `accent` row highlight.
- Group consecutive tool steps without crossing assistant text. Active and failed groups expand;
  completed ones collapse; reasoning starts collapsed. Running steps shimmer. Pending approvals
  and questions always stay visible. Expanding never runs or approves a tool.
- Keep chat and editors mounted across view switches, resizes, and maximizing; preserve drafts,
  scroll, and unsaved edits. On narrow layouts use `Tabs`, with only the visible pane reachable.

## Accessibility Over the Backdrop

- **Contrast over the scene:** text and status colours meet their ratio on `control` and `card` over
  the brightest part of the backdrop, not over a flat colour
  ([contrast rules](./docs/standards/ui.md#contrast-reflow-and-pointer-targets)).
- **Reduced transparency:** `globals.css` swaps `control`, `card`, `sidebar`, and `popover` for
  opaque colours of the same tone under `prefers-reduced-transparency` and where
  `backdrop-filter` is unsupported; `sidebar` follows `card`. Never rely on blur to separate
  content; the layout must read on the opaque fallback.
- **Reduced motion:** `shimmer` and popup motion stop under `prefers-reduced-motion`; state never
  depends on animation.
- **Forced colours:** translucency and shadow disappear, so every surface keeps a real border and state
  never depends on tint, blur, or elevation alone.

## States and Feedback

- **Loading:** keep the geometry. `Skeleton` (with the shimmer) for content, `Spinner` in a
  control or compact region, `LoadingScreen` only when a whole route or shell is unavailable.
  Disable and label the triggering control.
- **Empty:** tell empty apart from filtered-empty. Give a title, a useful description, and one next
  action; filtered-empty offers to clear filters.
- **Error:** an `Alert` near the failed content with its recovery action in `AlertAction`. `toast` is for transient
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
