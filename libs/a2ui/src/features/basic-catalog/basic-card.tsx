import { createComponentImplementation } from "@a2ui/react";
import { CardApi } from "@a2ui/web_core/v1_0";
import { Card, CardContent } from "@semoss/ui/card";
import { renderChild } from "../catalog/catalog-children";
import type { A2uiComponentProps } from "../catalog/catalog-types";
import { withWeight } from "../catalog/catalog-weight";

const api = {
	...CardApi,
	schema: CardApi.schema.pick({ weight: true, child: true }),
};

function CardEntry({ props, buildChild }: A2uiComponentProps<typeof api>) {
	return (
		<Card size="sm" className="min-w-0">
			<CardContent>{renderChild(buildChild, props.child)}</CardContent>
		</Card>
	);
}

/** The `Card` catalog entry. */
export const basicCard = createComponentImplementation(
	api,
	withWeight(CardEntry),
);
