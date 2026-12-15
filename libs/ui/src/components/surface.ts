import { cva, type VariantProps } from "class-variance-authority";

/**
 * The board's surface levels as one variant, for components that draw their own surface (the
 * flow kit's canvas, nodes, controls, and minimap; cards) without copying the recipe. Each level
 * carries its fill, blur, `edge` border, and lift; blur stays in libs/ui.
 *
 * - `control`: controls and toolbars (`control · md · xs`)
 * - `card`: content cards, the flow canvas, and flow nodes (`card · md · xs`)
 * - `popover`: floating panels and menus (`popover · lg · md`)
 * - `overlay`: dialogs and sheets (`popover · lg · lg`)
 * - `sidebar`: side panels (`sidebar · md · xs`)
 * - `panel`: workbench rails, bodies, and tabsets (`sidebar · xs`, no blur). Every panel is its
 *   own view, so it stays flat instead of frosting whatever sits behind it.
 */
const surfaceVariants = cva("border-edge border backdrop-saturate-140", {
	variants: {
		material: {
			control: "bg-control text-foreground shadow-xs backdrop-blur-md",
			card: "bg-card text-card-foreground shadow-xs backdrop-blur-md",
			popover:
				"bg-popover text-popover-foreground shadow-md backdrop-blur-lg",
			overlay:
				"bg-popover text-popover-foreground shadow-lg backdrop-blur-lg",
			sidebar:
				"bg-sidebar text-sidebar-foreground shadow-xs backdrop-blur-md",
			panel: "bg-sidebar text-sidebar-foreground backdrop-filter-none shadow-xs",
		},
	},
	defaultVariants: { material: "card" },
});

/** Props for a component that takes a `material`. */
type SurfaceVariantProps = VariantProps<typeof surfaceVariants>;

export { type SurfaceVariantProps, surfaceVariants };
