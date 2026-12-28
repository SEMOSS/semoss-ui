---
name: build-component
description: "Use when adding or changing a design-system component in @semoss/ui (src/components), or a reusable component in @semoss/shared or an app. Covers the CVA + data-slot authoring pattern, per-path exports, and folding single-use pieces."
---

# Build a Component

## When to Use

Adding or changing a reusable component. If the piece has one consumer, first check whether it
should be folded into that consumer ([Fold Single-Use Pieces](../docs/standards/react.md#fold-single-use-pieces)).

## Read First

- [libs/ui/AGENTS.md](../libs/ui/AGENTS.md) for token, import, and boundary rules;
  [src/components/](../libs/ui/src/components/) is the component inventory
- [DESIGN.md](../DESIGN.md) and [ui.md: Styling](../docs/standards/ui.md#styling)
- The component's artboard on the board ([DESIGN.md: Source of Truth](../DESIGN.md#source-of-truth))
- [react.md](../docs/standards/react.md) and [ui.md: Accessibility](../docs/standards/ui.md#accessibility)

## Steps

1. Look for an existing `@semoss/ui` component or local composite. Extend it with a variant
   before creating a new one.
2. Choose the owner:
   - A design-system primitive with no product logic goes in `libs/ui/src/components/`.
   - A product component reused across apps goes in `libs/shared`.
   - Anything else stays in the app feature that uses it.
3. **In `libs/ui`**, add the component as a flat kebab-case file in `src/components/`, starting
   from its upstream `base-vega` item (`pnpm dlx shadcn@latest view <name>`; never
   `shadcn add --overwrite` onto `src/components/`) and styled to the board. One file is one
   public path: `src/components/<name>.tsx` ships as `@semoss/ui/<name>` with no export list or
   barrel to update.
   - Use `cva` for variants, reusing the names already in
     [button.tsx](../libs/ui/src/components/button.tsx) rather than inventing synonyms.
   - Put `data-slot="<name>"` on the root and on every sub-part.
   - Make polymorphic parts take Base UI's `render` prop (`useRender` + `mergeProps`); never
     `asChild` or Radix `Slot`.
   - Compose classes with `cn(...)`, passing `className` last. Use the internal `@/lib/utils`
     inside `libs/ui` only.
   - Take surface blur, focus and invalid rings, popup surfaces, and menu items from `@/lib/recipes`
     or `surfaceVariants`; never copy their classes. Radius and lift are Tailwind's steps.
   - Keep it generic: no `@semoss/*` imports and no SEMOSS domain names; every user-facing
     string is a prop or children.
   - Use lucide-react icons at their default stroke; never set `strokeWidth`.
   - Colocate related sub-components in the same file and export them, with any `xVariants`,
     from it. Every export gets a TSDoc comment.
   - Add tests to the matching `*.test.tsx` in `src/components/`.
4. **Outside `libs/ui`**, write one component per file, with a typed props
   interface that has TSDoc. Import UI from `@semoss/ui/<file>` paths only.
5. Give it an accessible name and keyboard behavior. Overlays must manage focus.
6. Make sure it uses only semantic tokens, has stable dimensions, and has no arbitrary values.

## Checklist

- [ ] Reuses existing variants and sizes rather than inventing new ones
- [ ] Has `data-slot` on every part (when in `libs/ui`)
- [ ] Imports no `@semoss/*` package and hard-codes no user-facing string (when in `libs/ui`)
- [ ] Places `className` last in `cn()`
- [ ] Has no new state library ([ui boundaries](../libs/ui/AGENTS.md#boundaries))
- [ ] Is keyboard operable with visible focus
- [ ] Is a public export only if it has more than one consumer

## Verify

```bash
pnpm exec biome check <touched files>
pnpm --filter @semoss/ui test             # when libs/ui changed; includes exports.test.ts
pnpm --filter @semoss/ui build            # when libs/ui changed
pnpm --filter @semoss/playground dev      # check it in a consumer
```
