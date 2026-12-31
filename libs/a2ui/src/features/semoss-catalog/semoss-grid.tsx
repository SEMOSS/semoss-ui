import { createComponentImplementation } from "@a2ui/react";
import { RowApi } from "@a2ui/web_core/v1_0";
import { z } from "zod/v3";
import { cn } from "@semoss/ui/utils";
import { renderChildren } from "../catalog/catalog-children";
import { A2UI_GAP_SIZES, GAP_CLASSES } from "../catalog/catalog-layout";
import type { A2uiComponentProps } from "../catalog/catalog-types";

/** A grid of up to four equal columns that collapses as its panel narrows. */
const api = {
	name: "Grid",
	schema: z.object({
		children: RowApi.schema.shape.children,
		columns: z.number().int().min(1).max(4).optional(),
		gap: z.enum(A2UI_GAP_SIZES).optional(),
	}),
};

// Breakpoints read the surface's own width (`@container/a2ui`, set by `A2uiSurfaceHost`),
// not the viewport, because the surface sits in a panel that is narrower than the window.
const COLUMN_CLASSES: Record<number, string> = {
	1: "grid-cols-1",
	2: "grid-cols-1 @sm/a2ui:grid-cols-2",
	3: "grid-cols-1 @sm/a2ui:grid-cols-2 @lg/a2ui:grid-cols-3",
	4: "grid-cols-1 @sm/a2ui:grid-cols-2 @2xl/a2ui:grid-cols-4",
};

function Grid({ props, buildChild }: A2uiComponentProps<typeof api>) {
	return (
		<div
			className={cn(
				"grid min-w-0 items-stretch",
				COLUMN_CLASSES[props.columns ?? 3],
				GAP_CLASSES[props.gap ?? "md"],
			)}
		>
			{renderChildren(buildChild, props.children)}
		</div>
	);
}

/** The `Grid` catalog entry. */
export const semossGrid = createComponentImplementation(api, Grid);
