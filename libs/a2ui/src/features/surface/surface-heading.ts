import type { GraphSurface } from "../payload/payload-graph";

const HEADING_VARIANTS = new Set(["h1", "h2", "h3"]);

/**
 * Whether the surface already opens with its own heading, so the host can skip drawing the
 * agent's title above it. Looks at the root, or the first child of a root `Column`.
 */
export function surfaceHasOwnHeading(surface: GraphSurface): boolean {
	const root = surface.componentsModel.get(surface.rootId);
	const first =
		root?.type === "Column" && Array.isArray(root.properties.children)
			? surface.componentsModel.get(String(root.properties.children[0]))
			: root;
	if (!first) {
		return false;
	}
	return (
		first.type === "Heading" ||
		(first.type === "Text" &&
			typeof first.properties.variant === "string" &&
			HEADING_VARIANTS.has(first.properties.variant))
	);
}
