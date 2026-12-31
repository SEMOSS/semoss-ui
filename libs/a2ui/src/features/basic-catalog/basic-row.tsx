import { createComponentImplementation } from "@a2ui/react";
import { RowApi } from "@a2ui/web_core/v1_0";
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
	...RowApi,
	schema: RowApi.schema
		.pick({ weight: true, children: true, justify: true, align: true })
		.extend({ gap: z.enum(A2UI_GAP_SIZES).optional() }),
};

function Row({ props, buildChild }: A2uiComponentProps<typeof api>) {
	return (
		<div
			className={cn(
				"flex min-w-0 flex-wrap",
				GAP_CLASSES[props.gap ?? "md"],
				JUSTIFY_CLASSES[props.justify ?? ""],
				ALIGN_CLASSES[props.align ?? "stretch"],
				props.justify === "stretch" && "*:flex-1",
			)}
		>
			{renderChildren(buildChild, props.children)}
		</div>
	);
}

/** The `Row` catalog entry. */
export const basicRow = createComponentImplementation(api, withWeight(Row));
