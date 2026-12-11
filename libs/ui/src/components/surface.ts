import { cva, type VariantProps } from "class-variance-authority";

/**
 * The board's glass levels as one variant, for components that draw their own surface (the flow
 * kit's canvas, nodes, controls, and minimap; cards) without copying the glass recipe. Each level
 * carries its fill, blur, `glass-edge` border, and lift; blur stays in libs/ui.
 *
 * - `glass`: controls and toolbars (`glass · xl · xs`)
 * - `card`: content cards, the flow canvas, and flow nodes (`card · xl · xs`)
 * - `popover`: floating panels and menus (`popover · 2xl · md`)
 * - `overlay`: dialogs and sheets (`popover · 2xl · lg`)
 * - `sidebar`: side panels (`sidebar · xl · xs`)
 * - `panel`: workbench rails, bodies, and tabsets (`sidebar · xs`, no blur). Every panel is its
 *   own view, so it stays flat instead of frosting whatever sits behind it.
 */
const surfaceVariants = cva("border-glass-edge border backdrop-saturate-150", {
	variants: {
		material: {
			glass: "bg-glass text-foreground shadow-xs backdrop-blur-xl",
			card: "bg-card text-card-foreground shadow-xs backdrop-blur-xl",
			popover:
				"bg-popover text-popover-foreground shadow-md backdrop-blur-2xl",
			overlay:
				"bg-popover text-popover-foreground shadow-lg backdrop-blur-2xl",
			sidebar:
				"bg-sidebar text-sidebar-foreground shadow-xs backdrop-blur-xl",
			panel: "bg-sidebar text-sidebar-foreground backdrop-filter-none shadow-xs",
		},
	},
	defaultVariants: { material: "card" },
});

/** Props for a component that takes a `material`. */
type SurfaceVariantProps = VariantProps<typeof surfaceVariants>;

export { type SurfaceVariantProps, surfaceVariants };
