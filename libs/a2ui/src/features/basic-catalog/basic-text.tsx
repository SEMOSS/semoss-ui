import { createComponentImplementation } from "@a2ui/react";
import { TextApi } from "@a2ui/web_core/v1_0";
import { z } from "zod/v3";
import { H3, H4, Muted, P, Small } from "@semoss/ui/typography";
import { toDisplayText } from "@semoss/utility/text";
import type { A2uiComponentProps } from "../catalog/catalog-types";
import { withWeight } from "../catalog/catalog-weight";

/**
 * Text keeps the basic `caption` and `body` variants and adds `h1`-`h5` as a SEMOSS
 * extension: the `a2ui` skill documents them, and a dashboard needs headings inside cards.
 */
const api = {
	...TextApi,
	schema: TextApi.schema.pick({ text: true, weight: true }).extend({
		variant: z
			.enum(["h1", "h2", "h3", "h4", "h5", "caption", "body"])
			.optional(),
	}),
};

// Surfaces sit inside a panel, so the display sizes of the type scale are stepped down.
function Text({ props }: A2uiComponentProps<typeof api>) {
	const text = toDisplayText(props.text);
	const wrap = "min-w-0 wrap-anywhere";
	switch (props.variant) {
		case "h1":
			return <H3 className={wrap}>{text}</H3>;
		case "h2":
			return <H3 className={`${wrap} text-lg`}>{text}</H3>;
		case "h3":
			return <H4 className={wrap}>{text}</H4>;
		case "h4":
			return <H4 className={`${wrap} text-sm`}>{text}</H4>;
		case "h5":
			return <Small className={wrap}>{text}</Small>;
		case "caption":
			return (
				<Muted className={`${wrap} block whitespace-pre-wrap`}>
					{text}
				</Muted>
			);
		default:
			return <P className={`${wrap} whitespace-pre-wrap`}>{text}</P>;
	}
}

/** The `Text` catalog entry. */
export const basicText = createComponentImplementation(api, withWeight(Text));
