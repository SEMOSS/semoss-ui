import type { ReactNode } from "react";
import { cn } from "@semoss/ui/utils";

export interface ImportGridProps {
	/**
	 * `fields` lays form fields two-up from `sm`; `tiles` fills the row with catalog tiles of at
	 * least 13rem.
	 */
	variant?: "fields" | "tiles";
	/** The cells. */
	children: ReactNode;
	/** Extra classes for the grid. */
	className?: string;
}

/** The one grid import pages use, for a section's fields and for a catalog's tiles. */
export const ImportGrid = ({
	variant = "fields",
	children,
	className,
}: ImportGridProps) => (
	<div
		data-slot="import-grid"
		className={cn(
			"grid",
			variant === "fields"
				? "gap-x-4 gap-y-4 sm:grid-cols-2"
				: "grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] gap-2",
			className,
		)}
	>
		{children}
	</div>
);

export interface ImportGridItemProps {
	/** Spans the whole row, for long controls such as a text area or a file drop. */
	wide?: boolean;
	/** Hides the cell without unmounting it, so a hidden field keeps its form state. */
	hidden?: boolean;
	/** The cell's content. */
	children: ReactNode;
	/** Extra classes for the cell. */
	className?: string;
}

/** One cell of an `ImportGrid`; `wide` makes it take the full row. */
export const ImportGridItem = ({
	wide,
	hidden,
	children,
	className,
}: ImportGridItemProps) => (
	<div
		hidden={hidden}
		className={cn("min-w-0", wide && "col-span-full", className)}
	>
		{children}
	</div>
);
