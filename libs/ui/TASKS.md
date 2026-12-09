# TASKS - @semoss/ui on Base UI and glass

Moves every component in [src/next/](src/next/) from Radix to shadcn's Base UI set
(`base-vega`, package `@base-ui/react`) and onto the materials in
[DESIGN.md: Component Materials](../../DESIGN.md#component-materials). This is item 1 of the
[root TASKS.md](../../TASKS.md); consumer work (typography roles in pages, flow colours, overlays
outside libs/ui) stays there.

## Approach

- **Swap the primitive, keep the contract.** Consumers have 862 `asChild` uses in 432 files,
  and use Radix props such as `type="single"`, `onOpenAutoFocus`, and `forceMount`. Each wrapper
  accepts its current props and translates them to Base UI, so no consumer changes in this pass.
  A consumer codemod is a separate, later task (Phase 7).
- **One component per change.** Swap the primitive and apply its material in the same PR, then
  check it in playground before the next one. A component and its own sub-parts move together.
- **Keep** `data-slot` on every part, the existing `cva` variant and size names, `className` last
  in `cn()`, and every export in [src/next/index.ts](src/next/index.ts).
- **Glass stays in components.** The recipe is
  `bg-glass backdrop-blur-xl backdrop-saturate-150 border border-glass-edge shadow-xs`. Overlay
  surfaces are `bg-popover` with blur and `border-glass-edge`; never leave blur to consumers.
- **DESIGN.md wins on materials.** The old root list put Tabs, Toggle Group, and Button Group on a
  `muted` track; DESIGN.md puts their tracks on `glass`, so these tasks use `glass`.

### Radix → Base UI translation

Apply these in every wrapper that has the Radix prop or attribute.

| Radix (current contract) | Base UI | Where it is handled |
|---|---|---|
| `asChild` + `Slot` | `render` prop / `useRender` | `src/lib/render.ts` helper (Phase 0) |
| `data-[state=open\|closed]` | `data-open`, `data-closed`, `data-starting-style`, `data-ending-style` | Wrapper classes |
| `data-[state=checked\|active\|on]` | `data-checked`, the Tabs active attribute, `data-pressed` | Wrapper classes |
| `--radix-*-trigger-width`, `--radix-*-content-available-height`, `--radix-*-transform-origin` | `--anchor-width`, `--available-height`, `--transform-origin` | Wrapper classes; also set the `--radix-*` name on the popup so 31 consumer files keep working |
| `side`, `align`, `sideOffset`, `alignOffset` on Content | Same props on `Positioner` | Content wrapper forwards them |
| `onOpenAutoFocus` / `onCloseAutoFocus` | `initialFocus` / `finalFocus` | Content wrapper (43 consumer files) |
| `onEscapeKeyDown`, `onInteractOutside`, `onPointerDownOutside` | `onOpenChange(open, details)` with `details.reason` and `details.cancel()` | Content wrapper (36 consumer files) |
| `forceMount` | `keepMounted` | Portal and panel wrappers (16 consumer files) |
| `type="single" \| "multiple"`, `collapsible` | `multiple`, array `value` | Accordion and Toggle Group wrappers convert string ↔ array |
| `checked="indeterminate"` | `indeterminate` | Checkbox wrapper |
| `delayDuration` | Base UI `delay` | Tooltip wrapper |

## Phase 0 - Foundation

- [ ] **Add `@base-ui/react`** to `libs/ui/package.json`. This changes `pnpm-lock.yaml`, which
      agents must not edit (root AGENTS.md rule 14): a maintainer runs the install.
- [ ] **`src/lib/render.ts`**: `useSlot({ asChild, render, children, defaultTagName })` built on
      Base UI's `useRender` and `mergeProps`, so every polymorphic part accepts both `asChild` and
      `render`. Unit test it (`render.test.tsx`): merges `className`, chains handlers, forwards
      the ref.
- [ ] **Animation map** in `src/styles/globals.css` or a shared class constant: the
      `tw-animate-css` enter and exit classes keyed on Base UI's starting and ending styles, used
      by every overlay.
- [ ] **Removed tokens**: `ring-offset-*` is still read by `dialog.tsx`, `sheet.tsx`, and
      `resizable.tsx`. Replace it with the `ring` focus style.
- [ ] **Done already**: `components.json` in libs/ui, client, and playground use `base-vega`.

## Phase 1 - Static parts (no primitive to swap)

Glass and shape only; no Base UI import.

- [ ] **Card** (`card.tsx`): `card` material, `rounded-2xl`, `shadow-md`, `border-glass-edge`,
      blur. Content padding to DESIGN.md's `p-6`.
- [ ] **Input** (`input.tsx`): glass recipe, `rounded-full`, heights 32/36/40 to match Button,
      `ring` focus. Optionally move to Base UI `Input` for Field wiring.
- [ ] **Textarea** (`textarea.tsx`): glass recipe, `rounded-xl` (multi-line is not a pill),
      `ring` focus.
- [ ] **Alert** (`alert.tsx`): status tints `bg-<status>/15` + `text-<status>` for
      `destructive`, `success`, `warning`; add the `info` variant.
- [ ] **Kbd** (`kbd.tsx`): `muted`, `rounded-md`.
- [ ] **Skeleton** (`skeleton.tsx`): `muted`, keeps its geometry.
- [ ] **Spinner** (`spinner.tsx`): `muted-foreground`; check contrast on glass.
- [ ] **Table** (`table.tsx`): `border` dividers, `tabular-nums` on figures, row hover `accent`.
      No surface of its own; the frame is a Card.
- [ ] **Typography** (`typography.tsx`): in progress (uncommitted). Roles and the new `Overline`
      are tracked in root TASKS.md section 2.

## Phase 2 - Polymorphic parts (`Slot` → `useSlot`)

- [ ] **Button** (`button.tsx`): `useSlot`; `rounded-full`; sizes `xs`/`sm`/`default`/`lg` =
      24/32/36/40, icon sizes to match; `default` is graphite `primary`; `outline` and
      `secondary` on glass. Keep `data-variant` and `data-size`. Most-used component: check every
      variant in playground.
- [ ] **Badge** (`badge.tsx`): `useSlot`; `rounded-full`; status tints `bg-<status>/15` +
      `text-<status>`; add `info`. Running and Editor badges use `text-info`.
- [ ] **Breadcrumb** (`breadcrumb.tsx`): `useSlot` on `BreadcrumbLink`; `muted-foreground` links,
      `foreground` current page.
- [ ] **Button Group** (`button-group.tsx`): `useSlot`; `glass` track, inner radius follows the
      pill.
- [ ] **Item** (`item.tsx`): `useSlot`; `card` variant with `shadow-md`, `rounded-2xl`; `outline`
      and `muted` variants unchanged in name.
- [ ] **Tree View** (`tree-view.tsx`): `useSlot`; rows `rounded-md`, hover `accent`, selected
      `ring`. Run `tree-view.spec.tsx`.

## Phase 3 - Form controls

- [ ] **Label** (`label.tsx`): drop `@radix-ui/react-label` for a plain `<label>` (Base UI has
      none); `text-sm font-medium`.
- [ ] **Field** (`field.tsx`): optionally back with Base UI `Field` and `Fieldset`; error text in
      `text-destructive`, error tint per Alert.
- [ ] **Input Group** (`input-group.tsx`): one glass surface around the addons and the inner
      Input/Textarea (inner fields go transparent so glass is not doubled). Run
      `input-group.test.tsx`.
- [ ] **Checkbox** (`checkbox.tsx`): Base UI `Checkbox` + `Indicator`; map
      `checked="indeterminate"`; checked fill `primary`.
- [ ] **Radio Group** (`radio-group.tsx`): Base UI `RadioGroup` + `Radio`; checked `primary`.
- [ ] **Switch** (`switch.tsx`): Base UI `Switch` + `Thumb`; `muted` track, `primary` when checked.
- [ ] **Slider** (`slider.tsx`): Base UI `Slider` (`Control`, `Track`, `Indicator`, `Thumb`);
      `muted` track, `primary` range; keep `value: number[]` in and out.
- [ ] **Progress** (`progress.tsx`): Base UI `Progress` (`Track`, `Indicator`); `muted` track. Run
      `progress.spec.tsx`.
- [ ] **Toggle** (`toggle.tsx`): Base UI `Toggle`; `data-pressed` → `accent`.
- [ ] **Toggle Group** (`toggle-group.tsx`): Base UI `ToggleGroup`; convert `type="single"`
      string value ↔ array; `glass` track, active item `accent` + `shadow-sm`, `rounded-full`.
- [ ] **Select** (`select.tsx`): Base UI `Select`. Trigger on glass (`rounded-full`); popup
      `popover` + blur + `shadow-md`. `SelectValue` (188 consumer files) must keep showing the
      item's label, not the raw value: collect item labels for Base UI's `items`, or render the
      label in `SelectValue`. Keep `onValueChange(value)`. Highest-risk control.
- [ ] **Form** (`form.tsx`): no primitive; re-verify every field type it renders after the
      controls above land.
- [ ] **File Dropzone** (`file-dropzone.tsx`): glass, `rounded-xl`, dashed `border`; drag-over
      uses `ring`, not `primary/5`.

## Phase 4 - Overlays

All on `popover` with blur and `border-glass-edge`. Dialog-like ones sit over `bg-scrim`.

- [ ] **Dialog** (`dialog.tsx`): Base UI `Dialog` (`Backdrop`, `Popup`). Overlay already on
      `bg-scrim` (uncommitted); content `bg-background` → `popover`, `rounded-2xl`, `shadow-lg`.
      Map the focus and dismiss props per the translation table.
- [ ] **Sheet** (`sheet.tsx`): Base UI `Dialog` with side placement; `popover`, `shadow-lg`,
      `bg-scrim` (overlay done).
- [ ] **Drawer** (`drawer.tsx`): stays on `vaul` unless the `base-vega` registry ships a Base UI
      drawer (`pnpm dlx shadcn view drawer`); `popover`, `shadow-lg`, `bg-scrim` (overlay done),
      `muted` handle.
- [ ] **Popover** (`popover.tsx`): Base UI `Popover` (`Positioner`, `Popup`); `shadow-md`,
      `rounded-xl`.
- [ ] **Hover Card** (`hover-card.tsx`): Base UI `PreviewCard`; `popover`, `shadow-md`.
- [ ] **Tooltip** (`tooltip.tsx`): Base UI `Tooltip`; keep the provider default delay of 0 and map
      `delayDuration`. Move from inverted `bg-foreground` to `popover` + `shadow-md` as root
      TASKS says, and confirm `text-xs` contrast on it.
- [ ] **Dropdown Menu** (`dropdown-menu.tsx`): Base UI `Menu` (sub-menus, checkbox and radio
      items, groups); `popover`, `shadow-md`; highlighted item `accent`, `rounded-md`.
- [ ] **Context Menu** (`context-menu.tsx`): Base UI `ContextMenu`; same styles as Dropdown Menu.
      Drop the `radix-ui` umbrella import.
- [ ] **Command** (`command.tsx`): stays on `cmdk`; `popover` surface, and `CommandDialog` inherits
      Dialog.
- [ ] **Toaster** (`sonner.tsx`): stays on `sonner`; `popover` + blur, `shadow-md`, status tints
      per type.

## Phase 5 - Layout and navigation

- [ ] **Tabs** (`tabs.tsx`): Base UI `Tabs` (`List`, `Tab`, `Panel`, optional `Indicator`).
      `default` list on glass, active tab `accent` + `shadow-sm`, `rounded-full`; `line` variant
      keeps its underline.
- [ ] **Accordion** (`accordion.tsx`): Base UI `Accordion`; convert `type` and `collapsible`;
      animate with `--accordion-panel-height`. `border` dividers only.
- [ ] **Collapsible** (`collapsible.tsx`): Base UI `Collapsible` (`Panel` behind the existing
      `CollapsibleContent` name).
- [ ] **Scroll Area** (`scroll-area.tsx`): Base UI `ScrollArea`; `muted-foreground` thumb at low
      opacity.
- [ ] **Separator** (`separator.tsx`): Base UI `Separator`; `border`.
- [ ] **Resizable** (`resizable.tsx`): stays on `react-resizable-panels` v3 (do not take shadcn's
      v4 API change here); `border` handle, `ring` focus in place of `ring-offset`.
- [ ] **Sidebar** (`sidebar.tsx`): `useSlot` on its 17 `asChild` parts; `sidebar` material with
      blur; make the inset `SidebarProvider` wrapper (`has-data-[variant=inset]:bg-sidebar`)
      transparent so the scene is not washed out; map any upstream `bg-sidebar-primary` to
      `primary`; its Sheet and Tooltip inherit Phase 4.
- [ ] **Pagination** (`pagination.tsx`): glass track, pill buttons through Button.
- [ ] **Calendar** (`calendar.tsx`): stays on `react-day-picker`; `card` material, selected day
      `primary`, today `accent`, `rounded-full` days.
- [ ] **Stepper** (`stepper.tsx`): no primitive; current step `primary`, done `success`, connector
      `border`.
- [ ] **Avatar** (`avatar.tsx`): Base UI `Avatar`; fallback on `muted`.
- [ ] **Direction** (`direction.tsx`): Base UI `DirectionProvider`; keep the export name.

## Phase 6 - SEMOSS composites

No Radix inside; check each against glass once the primitives they use have moved.

- [ ] **Agent User Input Card** (`agent-user-input-card.tsx`): `card` surface; inner blocks on
      `border` and `muted`, not a third translucent layer; agent accents use `assistant`.
- [ ] **Code** (`code.tsx`): `card` frame, `muted` background, `text-xs` mono; check both Shiki
      themes on translucent `card`.
- [ ] **Code Editor**, **Code Diff Editor**, **Diff Code Editor** (`code-editor.tsx`,
      `code-diff-editor.tsx`, `diff-code-editor.tsx`): Monaco on an opaque frame inside `card`;
      `diff-code-editor.tsx` is only a re-export (keep or fold it).
- [ ] **Markdown**, **Markdown Math** (`markdown.tsx`, `markdown-math.tsx`): code blocks and tables
      through Code and Table; no ad-hoc colours. Run `markdown.spec.tsx`.
- [ ] **Loading Screen** (`loading-screen.tsx`): `bg-background/50` → `bg-scrim`; drop the
      arbitrary `z-[1501]` for a z-index token or the overlay layer.
- [ ] **Theme**, **Theme Provider**, **Chart Tokens** (`theme.ts`, `theme-provider.tsx`,
      `chart-tokens.ts`): `theme.ts` presets in progress (uncommitted); covered by root TASKS.md
      sections 7 and 8.

## Phase 7 - Cleanup

- [ ] Remove every `@radix-ui/*`, `radix-ui`, and (once unused) Radix `Slot` dependency from
      `package.json`. Needs the lockfile owner, as in Phase 0.
- [ ] Update [build-component](../../skills/build-component.skill.md) to teach `render` / `useSlot`
      instead of Radix `asChild` with `Slot`.
- [ ] Update [AGENTS.md](AGENTS.md) to say the move is done and drop the link here.
- [ ] Decide on the consumer codemod (`asChild` → `render`, Radix props → Base UI). Until then the
      wrappers keep the Radix contract, which is the public API.

## Not in the inventory

DESIGN.md lists materials for Alert Dialog, Combobox, Empty, Input OTP, Native Select, Menubar,
and Navigation Menu, but `src/next/` has none of them. Add one from `base-vega` only when a
consumer needs it, with its material from DESIGN.md.

## Verify each component

```bash
pnpm exec biome check libs/ui
pnpm --filter @semoss/ui test
pnpm --filter @semoss/ui build
pnpm --filter @semoss/playground dev
```

In playground, check the component in light and dark, with reduced transparency emulated, by
keyboard only, and against DESIGN.md's Definition of Done.

```bash
# Radix imports left in libs/ui: should reach zero
grep -rlE "from ['\"](@radix-ui|radix-ui)" libs/ui/src | wc -l
# Components with glass applied: should grow
grep -rlE "backdrop-blur|bg-glass" libs/ui/src/next | wc -l
```
