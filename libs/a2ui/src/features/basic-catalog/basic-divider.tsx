import { createComponentImplementation } from "@a2ui/react";
import { DividerApi } from "@a2ui/web_core/v1_0";
import { Separator } from "@semoss/ui/separator";
import type { A2uiComponentProps } from "../catalog/catalog-types";
import { withWeight } from "../catalog/catalog-weight";

const api = {
	...DividerApi,
	schema: DividerApi.schema.pick({ weight: true, axis: true }),
};

function Divider({ props }: A2uiComponentProps<typeof api>) {
	return (
		<Separator
			orientation={props.axis === "vertical" ? "vertical" : "horizontal"}
		/>
	);
}

/** The `Divider` catalog entry. */
export const basicDivider = createComponentImplementation(
	api,
	withWeight(Divider),
);
