import { createComponentImplementation } from "@a2ui/react";
import { TextApi } from "@a2ui/web_core/v1_0";
import { z } from "zod/v3";
import { Alert, AlertDescription, AlertTitle } from "@semoss/ui/alert";
import { toDisplayText } from "@semoss/utility/text";
import type { A2uiComponentProps } from "../catalog/catalog-types";

/** A highlighted note; `destructive` marks a warning or risk. */
const api = {
	name: "Callout",
	schema: z.object({
		title: TextApi.schema.shape.text.optional(),
		text: TextApi.schema.shape.text,
		tone: z.enum(["default", "destructive"]).optional(),
	}),
};

function Callout({ props }: A2uiComponentProps<typeof api>) {
	const destructive = props.tone === "destructive";
	return (
		<Alert
			variant={destructive ? "destructive" : "default"}
			// A plain note is not an alert: it must not interrupt a screen reader on arrival.
			role={destructive ? "alert" : "note"}
		>
			{toDisplayText(props.title).trim() && (
				<AlertTitle>{toDisplayText(props.title)}</AlertTitle>
			)}
			<AlertDescription>{toDisplayText(props.text)}</AlertDescription>
		</Alert>
	);
}

/** The `Callout` catalog entry. */
export const semossCallout = createComponentImplementation(api, Callout);
