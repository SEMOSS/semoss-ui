# DESIGN.md - SEMOSS Design Rulebook

How SEMOSS screens look and are composed in the **Liquid glass compact** language. Code-level
rules (tokens in classes, banned patterns, carve-outs, accessibility, responsive, text casing) live
in [docs/standards/ui.md](./docs/standards/ui.md); token rules and the component catalog are in
[libs/ui/AGENTS.md](./libs/ui/AGENTS.md).

## Source of Truth

- **The design board is the reference.** The Liquid glass compact board (Token map, Tokens,
  Typography, and Flow kit artboards) sets every value. When the board changes, `globals.css`
  follows it and this file follows `globals.css`.
- **`@semoss/ui` owns the tokens.** Values are in
  [libs/ui/src/styles/globals.css](./libs/ui/src/styles/globals.css) (light and dark). This file
  gives each token's role, never its value.
- **`@semoss/shared` owns the backdrop**: a dusk scene in light and a night scene in dark, painted
  behind every page by [libs/shared/src/styles/globals.css](./libs/shared/src/styles/globals.css).
  An app that does not import it shows the flat `background`.
- Components are imported only from `@semoss/ui/next`. Tokens make a screen theme-compatible, not
  consistent; composition comes from the grammar below.
- Pending consumer migration to this language is tracked in [TASKS.md](./TASKS.md).

## Tokens

Names follow shadcn's Base UI theme (`base-vega`) so upstream components read them unedited.
SEMOSS removed the unused `sidebar-primary` pair and `ring-offset`, and adds `success`,
`warning`, `info`, `chart-1` to `chart-13`, `assistant`, and the three glass roles. Every token
has a light and a dark value; nothing else is a token.

| Token | Role |
|---|---|
| `background` | Flat page colour under the scene; the whole page where the scene is absent |
| `foreground` | Body text on every surface |
| `muted-foreground` | Secondary text, captions, placeholders, icons, handles |
| `card` | Content cards, flow nodes, framed tools |
| `popover` | Menus, popups, dialogs, sheets, toasts: the most opaque surface |
| `sidebar` | App chrome: sidebar, menubar, navigation bar |
| `glass` | Thin material for fields, chips, track groups, and in-page panels |
| `glass-edge` | Light border and top highlight on a translucent surface |
| `border` | Dividers and outlines inside a surface |
| `input` | Field and control outlines |
| `primary` | The one primary action and checked controls (graphite, light in dark) |
| `secondary` | Secondary buttons and quiet fills |
| `muted` | Tracks, skeletons, keyboard keys, code backgrounds |
| `accent` | Highlighted, active, and pressed items |
| `ring` | Focus and selection only |
| `scrim` | Dims the page behind a dialog or sheet |
| `destructive`, `success`, `warning`, `info` | Status: failed, done, waiting, running |
| `chart-1` to `chart-13` | Data series and flow categories |
| `assistant` | AI actions and agent-authored content: the `assistant` Button and twin and agent accents |
| `sidebar-*` | The sidebar's own copy of foreground, accent, border, and ring |

`*-foreground` is the text on its pair. Among the colours only `primary`, `destructive`, and
`assistant` have one, because only they fill a button; `success`, `warning`, and `info` are text,
icon, or tint colours, never a solid fill.

**Radius** comes from one `--radius` (14px): `rounded-md` inside a row, `rounded-lg` rows,
`rounded-xl` panels, `rounded-2xl` cards, and `rounded-full` every control. **Shadows** are the
four elevation roles in Glass Grammar.

## Workflow

1. **Read the owning surface:** its layout, the nearest sibling, and any local composite. Keep the
   existing navigation and information architecture unless asked to change them.
2. **Classify the surface** with one archetype (see Page Hierarchy).
3. **Reuse in order:** the feature's shell or composite → an `@semoss/ui/next` primitive → a small
   local composite → a new primitive in `libs/ui/src/next/` only when several packages need it.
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
- **Blur lives only in `libs/ui` components.** The glass recipe is
  `bg-glass backdrop-blur-xl backdrop-saturate-150 border border-glass-edge shadow-xs`; features
  get it by using the component, never by copying the classes.
- **`glass-edge`** is the light border and top highlight on any translucent surface. `border` is for
  dividers inside a surface.
- **Elevation** uses the shadow scale by role: `shadow-xs` glass hairline, `shadow-sm` selected pill
  or tab, `shadow-md` card, flow node, or menu, `shadow-lg` raised panel or dialog. Nothing else.
- **`scrim`** dims the page behind a dialog or sheet; overlay components apply it.

### Component Materials

The material each shadcn component uses. Follow it when swapping or adding a component.

| Material | Components |
|---|---|
| `popover` over `scrim` | Dialog, Sheet, Drawer, menus, Select and Combobox popups, Command, Toast |
| `card` | Card, Item, Empty, Code Block, Chart and Data Table frames, Calendar |
| `glass` | Input, Input Group, Textarea, selects, Input OTP, Field, Tabs list, Toggle Group, Button Group, Pagination |
| `sidebar` (chrome) | Sidebar, Menubar, Navigation Menu bar |
| `muted` | Skeleton, Progress, Slider and Switch tracks, Kbd |
| `primary` | The default Button and checked controls |
| `accent` | Highlighted, active, and pressed items |
| Status tints | Alert, Badge, Field error, Toast types |
| `border` | Separator, Table, Resizable |

## Typography

Geist and Geist Mono on the existing scale. Weights are 400, 500, and 600 only; never bold. Sizes
of `text-xl` and up use `tracking-tight`; figures in tables and metrics use `tabular-nums`.

| Role | Component | Style |
|---|---|---|
| Display (branded only) | `H1` | `text-6xl` 600 |
| Page title | `H2` | `text-4xl` 600 |
| Section | `H3` | `text-xl` |
| Card or panel title | `H4` | `text-base` 600 |
| Emphasis | `Large` | `text-lg` 600 |
| Page description | `Lead` | `text-base` muted |
| Body | `P` | `text-sm` |
| Labels and controls | `Small` | `text-sm` 600 |
| Captions | `Muted` | `text-xs` muted |
| Group labels | `Overline` | `text-xs` 600, uppercase, `tracking-wider` |
| Code | `InlineCode`, `MultilineCode` | `text-xs` mono on `muted` |

- Nothing smaller than 12px (`text-xs`). Never pick a heading by visual size.
- Muted `text-xs` only on `card` or `popover`, never straight on the scene.
- Coloured text only for status words.

## Flow Canvases

xyflow editors (Automation, Ontology) use the same tokens; they need none of their own.

- **Nodes:** idle `card` with a `glass-edge` border, hover `popover`. Selected and running use
  `ring`; on the selected path uses `primary`. Done, failed, and waiting use `success`,
  `destructive`, and `warning`. Dimmed nodes are 25% opacity.
- **Edges:** default `muted-foreground` at 55%; selected, running, and status edges take the node's
  colour. Manual links are dashed (6 4); access gaps are `destructive`. Handles are
  `muted-foreground`.
- **Canvas:** the dot grid uses `border`; the minimap is `card` with `ring`; zoom
  controls are `glass`.
- **Groups:** collapsed `muted` with `border`; expanded `primary` at 22%.
- **Categories:** one `chart-N` family per category, shared by Automation and Ontology.
- **Badges:** a 14–16% tint of the token with text in the token.

## Colour

- **One graphite `primary`** carries every primary interactive element. There is no brand colour.
- **`ring` blue** marks focus and selection only, never emphasis or links.
- **Four status roles**: `destructive`, `success`, `warning`, and `info`, always paired with text or
  an icon label. `info` is also the text colour for Running and Editor badges, where `ring` is too
  light for small type.
- **Categories** use `chart-N`; `chart-1` to `chart-8` are the series order. Each slot keeps one hue
  in both themes and clears 3:1 on glass, so any slot works as an icon colour, line, or tint. Chart
  colours are not text colours: label series in `foreground`.
- **Light `success` is about 4:1 on glass**, under the 4.5:1 body text needs. Use it for icons,
  dots, edges, and tints; a success word beside it stays `foreground` until the board settles a
  darker value.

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

### Shape and Density

- Controls (buttons, fields, chips, tabs) are `rounded-full`. Content cards are `rounded-2xl p-6`,
  panels `rounded-xl`, compact tool rows `rounded-lg` with `p-2`/`p-3`, and elements inside them
  `rounded-md`.
- Cards are for repeated entities, summaries, or tools. Sections are normally unframed; never nest
  cards for spacing.
- Control heights are 24, 32, 36, and 40px: Button `xs`, `sm`, `default`, and `lg`. One density per
  region: `default` for primary workflows, `sm` for dense toolbars and tables, `lg` only for
  prominent standalone actions.

### Actions and Controls

- One primary action (`default`) per page or task; `outline` for supporting, `ghost` for
  low-emphasis chrome, `destructive` only for destructive actions.
- The primary action is last in a left-to-right group.
- `ButtonGroup` for related buttons, `ToggleGroup` for on/off options, `Tabs` to switch the content
  below, menus for related choices. Never a row of unrelated text buttons for a mode or setting.
- Keep destructive actions away from routine ones; confirm hard-to-reverse operations.

### Conversational Workbenches

- Standalone chat sits in a readable column with the composer anchored below; attachments above the
  editor, compact controls below; overflow actions go in a menu, never clipped.
- Group consecutive tool steps without crossing assistant text. Active and failed groups expand;
  completed ones collapse; reasoning starts collapsed. Pending approvals and questions always stay
  visible. Expanding never runs or approves a tool.
- Keep chat and editors mounted across view switches, resizes, and maximizing; preserve drafts,
  scroll, and unsaved edits. On narrow layouts use `Tabs`, with only the visible pane reachable.

## Glass Accessibility

- **Contrast over the scene:** text and status colours meet their ratio on `glass` and `card` over
  the brightest part of the backdrop, not over a flat colour
  ([contrast rules](./docs/standards/ui.md#contrast-reflow-and-pointer-targets)).
- **Reduced transparency:** `globals.css` swaps the translucent surfaces for opaque ones under
  `prefers-reduced-transparency` and where `backdrop-filter` is unsupported. Never rely on blur to
  separate content; the layout must read on the opaque fallback.
- **Forced colours:** material and shadow disappear, so every surface keeps a real border and state
  never depends on tint, blur, or elevation alone.

## States and Feedback

- **Loading:** keep the geometry. `Skeleton` for content, `Spinner` in a control or compact region,
  `LoadingScreen` only when a whole route or shell is unavailable. Disable and label the triggering
  control.
- **Empty:** tell empty apart from filtered-empty. Give a title, a useful description, and one next
  action; filtered-empty offers to clear filters.
- **Error:** an `Alert` near the failed content with a recovery action. `toast` is for transient
  feedback, never the only record of a persistent error.
- **Forms:** see [ui.md](./docs/standards/ui.md) and
  [react.md: Forms](./docs/standards/react.md#forms).
- **Destructive:** explain the consequence, confirm, and return focus to a logical control.

## Responsive Layout

- No horizontal page scroll at 360 CSS px. A table, editor, canvas, or code block may scroll inside
  its own labelled region.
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
