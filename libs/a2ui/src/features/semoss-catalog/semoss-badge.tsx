import { createComponentImplementation } from "@a2ui/react";
import { TextApi } from "@a2ui/web_core/v1_0";
import { z } from "zod/v3";
import { Badge } from "@semoss/ui/badge";
import { toDisplayText } from "@semoss/utility/text";
import type { A2uiComponentProps } from "../catalog/catalog-types";

/** A short status or category label. */
const api = {
	name: "Badge",
	schema: z.object({
		label: TextApi.schema.shape.text,
		variant: z
			.enum(["default", "secondary", "destructive", "outline"])
			.optional(),
	}),
};

function BadgeEntry({ props }: A2uiComponentProps<typeof api>) {
	return (
		<Badge variant={props.variant ?? "default"}>
			{toDisplayText(props.label)}
		</Badge>
	);
}

/** The `Badge` catalog entry. */
export const semossBadge = createComponentImplementation(api, BadgeEntry);
