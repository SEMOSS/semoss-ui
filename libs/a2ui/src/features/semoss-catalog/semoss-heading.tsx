import { createComponentImplementation } from "@a2ui/react";
import { TextApi } from "@a2ui/web_core/v1_0";
import { z } from "zod/v3";
import { H3, H4, Lead, Overline } from "@semoss/ui/typography";
import { toDisplayText } from "@semoss/utility/text";
import type { A2uiComponentProps } from "../catalog/catalog-types";

/** A section heading with an optional eyebrow above and a subtitle below. */
const api = {
	name: "Heading",
	schema: z.object({
		text: TextApi.schema.shape.text,
		eyebrow: TextApi.schema.shape.text.optional(),
		subtitle: TextApi.schema.shape.text.optional(),
		level: z.enum(["h1", "h2", "h3"]).optional(),
	}),
};

function Heading({ props }: A2uiComponentProps<typeof api>) {
	const text = toDisplayText(props.text);
	return (
		<div className="flex min-w-0 flex-col gap-1">
			{toDisplayText(props.eyebrow) && (
				<Overline>{toDisplayText(props.eyebrow)}</Overline>
			)}
			{props.level === "h3" ? (
				<H4 className="min-w-0 wrap-anywhere">{text}</H4>
			) : (
				<H3
					className={
						props.level === "h2"
							? "min-w-0 text-lg wrap-anywhere"
							: "min-w-0 wrap-anywhere"
					}
				>
					{text}
				</H3>
			)}
			{toDisplayText(props.subtitle) && (
				<Lead className="min-w-0 text-sm wrap-anywhere">
					{toDisplayText(props.subtitle)}
				</Lead>
			)}
		</div>
	);
}

/** The `Heading` catalog entry. */
export const semossHeading = createComponentImplementation(api, Heading);
