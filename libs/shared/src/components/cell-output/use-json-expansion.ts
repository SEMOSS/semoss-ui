import { useState } from "react";
import type { JsonViewerProps } from "./json-viewer";

/** What {@link useJsonExpansion} returns. */
export interface JsonExpansion {
	/** Whether the tree has a level under its root to open or close. */
	canToggle: boolean;
	/** Whether every level is open, which names the control: collapse when it is, expand when not. */
	isExpanded: boolean;
	/** Opens every level, or closes every level under the root. */
	toggle: () => void;
	/** Spread onto the `JsonViewer` the control drives. */
	viewerProps: Pick<JsonViewerProps, "forceOpen" | "forceVersion">;
}

/** The objects and arrays directly inside a value. */
const getNestedValues = (value: unknown): object[] =>
	value !== null && typeof value === "object"
		? Object.values(value).filter(
				(child): child is object =>
					child !== null && typeof child === "object",
			)
		: [];

/**
 * The state behind an expand-all control for a `JsonViewer`. A `JsonViewer` opens its first two
 * levels, so a value with nothing nested deeper starts out expanded.
 */
export const useJsonExpansion = (data: unknown): JsonExpansion => {
	const [choice, setChoice] = useState<{
		isExpanded: boolean;
		version: number;
	} | null>(null);
	const nested = getNestedValues(data);
	const isExpanded =
		choice?.isExpanded ??
		!nested.some((child) => getNestedValues(child).length > 0);

	return {
		canToggle: nested.length > 0,
		isExpanded,
		toggle: () =>
			setChoice((previous) => ({
				isExpanded: !isExpanded,
				version: (previous?.version ?? 0) + 1,
			})),
		// No version until the first toggle, so the tree opens at its own default depth.
		viewerProps: { forceOpen: isExpanded, forceVersion: choice?.version },
	};
};
