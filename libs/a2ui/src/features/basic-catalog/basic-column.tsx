import { createComponentImplementation } from "@a2ui/react";
import { ColumnApi } from "@a2ui/web_core/v1_0";
import { z } from "zod/v3";
import { cn } from "@semoss/ui/utils";
import { renderChildren } from "../catalog/catalog-children";
import {
	A2UI_GAP_SIZES,
	ALIGN_CLASSES,
	GAP_CLASSES,
	JUSTIFY_CLASSES,
} from "../catalog/catalog-layout";
import type { A2uiComponentProps } from "../catalog/catalog-types";
import { withWeight } from "../catalog/catalog-weight";

const api = {
	...ColumnApi,
	schema: ColumnApi.schema
		.pick({ weight: true, children: true, justify: true, align: true })
		.extend({ gap: z.enum(A2UI_GAP_SIZES).optional() }),
};

function Column({ props, buildChild }: A2uiComponentProps<typeof api>) {
	return (
		<div
			className={cn(
				"flex min-w-0 flex-col",
				GAP_CLASSES[props.gap ?? "md"],
				JUSTIFY_CLASSES[props.justify ?? ""],
				ALIGN_CLASSES[props.align ?? ""],
			)}
		>
			{renderChildren(buildChild, props.children)}
		</div>
	);
}

/** The `Column` catalog entry. */
export const basicColumn = createComponentImplementation(
	api,
	withWeight(Column),
);
