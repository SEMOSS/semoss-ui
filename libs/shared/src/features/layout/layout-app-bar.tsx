import type { ComponentProps, HTMLAttributes, ReactNode } from "react";
import { cn } from "@semoss/ui/utils";

/** Props for {@link LayoutAppBar}. */
export interface LayoutAppBarProps
	extends Omit<ComponentProps<"header">, "children"> {
	/** The bar's start: the menu button and brand, or a page's breadcrumb or title. */
	start?: ReactNode;
	/**
	 * The bar's centre, such as a page title. With it, start and end share the remaining width
	 * equally so it sits in the middle of the bar; without it the bar lays out as before.
	 */
	main?: ReactNode;
	/** The bar's end: search, notifications, and page actions. */
	end?: ReactNode;
	/** Extra props for the start and end slots, such as the ids a page portals into. */
	slotProps?: {
		start?: HTMLAttributes<HTMLDivElement>;
		end?: HTMLAttributes<HTMLDivElement>;
	};
}

/**
 * The 52px bar across the top of every app. It has no fill and no blur at any width, so the scene
 * shows through; pages that need a surface draw their own below it.
 */
export function LayoutAppBar({
	start,
	main,
	end,
	slotProps,
	className,
	...props
}: LayoutAppBarProps) {
	return (
		<header
			data-slot="layout-app-bar"
			className={cn("text-foreground w-full shrink-0", className)}
			{...props}
		>
			<div className="flex h-13 w-full flex-row items-center justify-between gap-3 px-5">
				<div
					{...slotProps?.start}
					className={cn(
						"flex min-w-6 flex-1 flex-row items-center justify-start gap-2 overflow-hidden",
						main && "basis-0",
						slotProps?.start?.className,
					)}
				>
					{start}
				</div>
				{main && (
					<div className="flex max-w-full min-w-0 shrink flex-row items-center justify-center gap-2">
						{main}
					</div>
				)}
				{/* an empty end adds no slot, so the row's gap leaves no dead space */}
				{(end || main || slotProps?.end) && (
					<div
						{...slotProps?.end}
						className={cn(
							"flex flex-row items-center justify-end gap-0.5",
							main && "min-w-6 flex-1 basis-0",
							slotProps?.end?.className,
						)}
					>
						{end}
					</div>
				)}
			</div>
		</header>
	);
}
