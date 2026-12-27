"use client";

import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";
import { cva, type VariantProps } from "class-variance-authority";
import { tabsTrack } from "@/lib/recipes";
import { cn } from "@/lib/utils";

/**
 * Tab set root, on Base UI's `Tabs`. Names itself `group/tabs` so the list and triggers lay out
 * by orientation: horizontal tabs stack the list above the panels, vertical tabs sit beside them.
 * Selectors read Base UI's `data-orientation`, because this package defines no `data-horizontal`
 * variant.
 */
function Tabs({
	className,
	orientation = "horizontal",
	...props
}: TabsPrimitive.Root.Props) {
	return (
		<TabsPrimitive.Root
			data-slot="tabs"
			data-orientation={orientation}
			orientation={orientation}
			className={cn(
				"group/tabs flex gap-2 data-[orientation=horizontal]:flex-col",
				className,
			)}
			{...props}
		/>
	);
}

/**
 * Class recipe for `TabsList`. `default` is the board's `track` pill (`tabsTrack`: `p-0.5` inset, `h-8`
 * around h-7 triggers; `rounded-2xl` when vertical); `line` is the page-level underline strip
 * (h-8 triggers over a `border` rule). The list takes its height from its triggers, so a
 * consumer `className` never fights a fixed height.
 */
const tabsListVariants = cva(
	"group/tabs-list text-muted-foreground inline-flex w-fit items-center justify-center group-data-[orientation=vertical]/tabs:flex-col group-data-[orientation=vertical]/tabs:items-stretch",
	{
		variants: {
			variant: {
				default: cn(
					tabsTrack,
					"group-data-[orientation=vertical]/tabs:rounded-2xl",
				),
				line: "border-border gap-1 rounded-none bg-transparent group-data-[orientation=horizontal]/tabs:border-b group-data-[orientation=vertical]/tabs:border-e",
			},
		},
		defaultVariants: {
			variant: "default",
		},
	},
);

/**
 * The row (or column) of tab triggers: the `track` pill, or an underline strip with
 * `line`. `size="sm"` shrinks every trigger to h-6 `text-xs`.
 */
function TabsList({
	className,
	variant = "default",
	size = "default",
	...props
}: TabsPrimitive.List.Props &
	VariantProps<typeof tabsListVariants> & { size?: "default" | "sm" }) {
	return (
		<TabsPrimitive.List
			data-slot="tabs-list"
			data-variant={variant}
			data-size={size}
			className={cn(tabsListVariants({ variant }), className)}
			{...props}
		/>
	);
}

/**
 * One tab, on Base UI's `Tab`: h-7 `px-2.5` borderless pill in `text-sm font-medium` with 14px icons (h-6 `px-2 text-xs` in a
 * `sm` list). The active tab turns `font-semibold` in both variants, as the board draws it. In the
 * `default` track it is the board's selected pill (`accent` fill, inset `edge` ring, `shadow-sm`);
 * `accent` rather than `popover` because the dark board draws the pill as a white 14% lift, not
 * the opaque popover grey. In `line` it reads `foreground` over a 2px `primary` underline drawn
 * with `after:`. Disabled triggers drop to 50% opacity.
 */
function TabsTrigger({ className, ...props }: TabsPrimitive.Tab.Props) {
	return (
		<TabsPrimitive.Tab
			data-slot="tabs-trigger"
			className={cn(
				"text-foreground focus-visible:ring-ring focus-visible:ring-offset-background relative inline-flex h-7 flex-1 items-center justify-center gap-1.5 rounded-full px-2.5 text-sm font-medium whitespace-nowrap transition-[color,background-color,box-shadow] outline-none group-data-[orientation=vertical]/tabs:w-full group-data-[orientation=vertical]/tabs:justify-start group-data-[size=sm]/tabs-list:h-6 group-data-[size=sm]/tabs-list:px-2 group-data-[size=sm]/tabs-list:text-xs focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 data-active:font-semibold [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3.5",
				// The selected pill (`accent` fill, `shadow-sm`) plus the inset `edge` ring, scoped to the `default` track. Spelled out
				// because Tailwind only scans literal class names.
				"group-data-[variant=default]/tabs-list:data-active:bg-accent group-data-[variant=default]/tabs-list:data-active:text-foreground group-data-[variant=default]/tabs-list:data-active:inset-ring-edge group-data-[variant=default]/tabs-list:data-active:shadow-sm group-data-[variant=default]/tabs-list:data-active:inset-ring",
				"group-data-[variant=line]/tabs-list:text-muted-foreground group-data-[variant=line]/tabs-list:hover:text-foreground group-data-[variant=line]/tabs-list:data-active:text-foreground group-data-[variant=line]/tabs-list:h-8 group-data-[variant=line]/tabs-list:rounded-none group-data-[variant=line]/tabs-list:group-data-[size=sm]/tabs-list:h-6",
				"after:bg-primary after:absolute after:opacity-0 after:transition-opacity group-data-[orientation=horizontal]/tabs:after:inset-x-0 group-data-[orientation=horizontal]/tabs:after:-bottom-px group-data-[orientation=horizontal]/tabs:after:h-0.5 group-data-[orientation=vertical]/tabs:after:inset-y-0 group-data-[orientation=vertical]/tabs:after:-end-px group-data-[orientation=vertical]/tabs:after:w-0.5 group-data-[variant=line]/tabs-list:data-active:after:opacity-100",
				className,
			)}
			{...props}
		/>
	);
}

/** One tab's panel, on Base UI's `Panel`. */
function TabsContent({ className, ...props }: TabsPrimitive.Panel.Props) {
	return (
		<TabsPrimitive.Panel
			data-slot="tabs-content"
			className={cn("flex-1 text-sm outline-none", className)}
			{...props}
		/>
	);
}

export { Tabs, TabsContent, TabsList, TabsTrigger, tabsListVariants };
