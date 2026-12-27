import { createComponentImplementation } from "@a2ui/react";
import { ListApi } from "@a2ui/web_core/v1_0";
import { cn } from "@semoss/ui/utils";
import { childKey, renderChild } from "../catalog/catalog-children";
import { ALIGN_CLASSES } from "../catalog/catalog-layout";
import type { A2uiComponentProps } from "../catalog/catalog-types";
import { withWeight } from "../catalog/catalog-weight";

const api = {
	...ListApi,
	schema: ListApi.schema.pick({
		weight: true,
		children: true,
		direction: true,
		align: true,
	}),
};

// A real list, so assistive tech announces the item count.
function List({ props, buildChild }: A2uiComponentProps<typeof api>) {
	return (
		<ul
			className={cn(
				"m-0 flex min-w-0 list-none gap-2 p-0",
				props.direction === "horizontal"
					? "flex-row flex-wrap"
					: "flex-col",
				ALIGN_CLASSES[props.align ?? ""],
			)}
		>
			{props.children?.map((child) => (
				<li key={childKey(child)} className="min-w-0">
					{renderChild(buildChild, child)}
				</li>
			))}
		</ul>
	);
}

/** The `List` catalog entry. */
export const basicList = createComponentImplementation(api, withWeight(List));
