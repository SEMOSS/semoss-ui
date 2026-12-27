import { createComponentImplementation } from "@a2ui/react";
import { IconApi } from "@a2ui/web_core/v1_0";
import { z } from "zod/v3";
import type { A2uiComponentProps } from "../catalog/catalog-types";
import { withWeight } from "../catalog/catalog-weight";
import { ICON_NAMES, ICONS } from "./basic-icon-names";

/** The spec's `Icon`, limited to its named icons (no raw SVG path data). */
const api = {
	...IconApi,
	schema: IconApi.schema
		.pick({ weight: true })
		.extend({ name: z.enum(ICON_NAMES) }),
};

function Icon({ props }: A2uiComponentProps<typeof api>) {
	const Glyph = ICONS[props.name as keyof typeof ICONS];
	return Glyph ? (
		<Glyph aria-hidden="true" className="size-5 shrink-0" />
	) : null;
}

/** The `Icon` catalog entry. */
export const basicIcon = createComponentImplementation(api, withWeight(Icon));
