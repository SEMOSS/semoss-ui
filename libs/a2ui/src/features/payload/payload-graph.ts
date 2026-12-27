import { isRecord } from "@semoss/utility/object";
import { A2UI_INPUT_COMPONENT_NAMES } from "../catalog/catalog-components";
import { A2uiPayloadError } from "./payload-errors";
import { assertInputValid } from "./payload-inputs";
import { MAX_DEPTH, MAX_TEMPLATE_ITEMS } from "./payload-limits";

/** A component as the SDK stores it before rendering. */
interface GraphComponent {
	type: string;
	properties: Record<string, unknown>;
}

/** The part of an SDK surface the graph rules read; any `SurfaceModel` satisfies it. */
export interface GraphSurface {
	rootId: string;
	componentsModel: {
		size: number;
		get(id: string): GraphComponent | undefined;
		readonly keys: Iterable<string>;
	};
	dataModel: { get(path: string): unknown };
}

/** What the walk learned that the request rules need. */
export interface GraphReport {
	/** Whether any `Button` in the tree answers the agent with an `action.event`. */
	hasButton: boolean;
}

const CHILD_LIST_TYPES: ReadonlySet<string> = new Set([
	"Row",
	"Column",
	"List",
	"Grid",
]);
const INPUT_TYPES: ReadonlySet<string> = new Set(A2UI_INPUT_COMPONENT_NAMES);

/**
 * Walks the surface from its root and rejects anything the user could not see or use:
 * shared or cyclic ids, a tree deeper than {@link MAX_DEPTH}, unreachable components,
 * unlabeled buttons, and inputs whose bound value does not fit them.
 */
export function validateSurfaceGraph(surface: GraphSurface): GraphReport {
	const visited = new Set<string>();
	const report: GraphReport = { hasButton: false };
	let current = surface.rootId;

	const visit = (id: string, depth: number, scoped: boolean): void => {
		current = id;
		if (depth > MAX_DEPTH || visited.has(id)) {
			throw new A2uiPayloadError(
				`Use a tree of unique component IDs, at most ${MAX_DEPTH} levels deep.`,
			);
		}
		visited.add(id);
		const component = surface.componentsModel.get(id);
		if (!component) {
			throw new A2uiPayloadError(`Missing component: ${id}.`);
		}
		const { type, properties: props } = component;
		const children = childrenOf(type, props, surface);
		for (const child of children.ids) {
			visit(child, depth + 1, scoped || children.template);
		}
		if (type === "Button") {
			assertButtonLabel(surface, props);
			// a button that only opens a link does not answer the agent
			if (isRecord(props.action) && props.action.event !== undefined) {
				report.hasButton = true;
			}
		}
		if (INPUT_TYPES.has(type)) {
			const pointer = isRecord(props.value)
				? props.value["@path"]
				: undefined;
			const value =
				typeof pointer === "string"
					? surface.dataModel.get(pointer)
					: undefined;
			assertInputValid(type, props, value, scoped);
		}
	};

	try {
		visit(surface.rootId, 1, false);
	} catch (error) {
		if (error instanceof A2uiPayloadError) {
			throw new A2uiPayloadError(
				`Component ${current}: ${error.message}`,
			);
		}
		throw error;
	}
	for (const id of surface.componentsModel.keys) {
		if (!visited.has(id)) {
			throw new A2uiPayloadError(
				`Component ${id} must be reachable from ${surface.rootId}.`,
			);
		}
	}
	return report;
}

/** The ids a component places directly beneath itself, and whether they repeat per list item. */
interface Children {
	ids: string[];
	template: boolean;
}

/** The ids a component places directly beneath itself, validated for shape. */
function childrenOf(
	type: string,
	props: Record<string, unknown>,
	surface: GraphSurface,
): Children {
	if (CHILD_LIST_TYPES.has(type)) {
		if (isRecord(props.children)) {
			return templateChildren(props.children, surface);
		}
		if (
			!Array.isArray(props.children) ||
			!props.children.every((child) => typeof child === "string")
		) {
			throw new A2uiPayloadError(
				"Rows, columns, grids, and lists take an array of child IDs, or a template {path, componentId} to repeat one component per item of a list.",
			);
		}
		return { ids: props.children, template: false };
	}
	if (type === "Card") {
		if (typeof props.child !== "string") {
			throw new A2uiPayloadError("A card child must be a component ID.");
		}
		return { ids: [props.child], template: false };
	}
	if (type === "Tabs") {
		if (!Array.isArray(props.tabs) || props.tabs.length === 0) {
			throw new A2uiPayloadError("Tabs require a non-empty tabs array.");
		}
		return {
			ids: props.tabs.map((tab) => {
				if (!isRecord(tab) || typeof tab.child !== "string") {
					throw new A2uiPayloadError(
						"Each tab requires a child component ID.",
					);
				}
				return tab.child;
			}),
			template: false,
		};
	}
	if (type === "Modal") {
		if (
			typeof props.trigger !== "string" ||
			typeof props.content !== "string"
		) {
			throw new A2uiPayloadError(
				"A modal needs a trigger and a content component ID.",
			);
		}
		return { ids: [props.trigger, props.content], template: false };
	}
	if (type === "Button" && typeof props.child === "string") {
		return { ids: [props.child], template: false };
	}
	return { ids: [], template: false };
}

/**
 * A list template repeats one component per item of an array in the data model. An absolute
 * `path` is checked against the data now, so the row count is bounded; a relative one (a list
 * inside a list) can only be resolved per row and is left to the SDK's own expansion limit.
 */
function templateChildren(
	template: Record<string, unknown>,
	surface: GraphSurface,
): Children {
	const { path, componentId } = template;
	if (typeof componentId !== "string" || typeof path !== "string") {
		throw new A2uiPayloadError(
			"A list template needs a string componentId and a string path to the list.",
		);
	}
	if (path.startsWith("/")) {
		const items = surface.dataModel.get(path);
		if (!Array.isArray(items)) {
			throw new A2uiPayloadError(
				`The list at ${path} must be an array in the data model.`,
			);
		}
		if (items.length > MAX_TEMPLATE_ITEMS) {
			throw new A2uiPayloadError(
				`A list may repeat over at most ${MAX_TEMPLATE_ITEMS} items; ${path} has ${items.length}.`,
			);
		}
	}
	return { ids: [componentId], template: true };
}

/** A button reads as its `Text` child's copy: literal and visible, or bound or computed. */
function assertButtonLabel(
	surface: GraphSurface,
	props: Record<string, unknown>,
): void {
	const label =
		typeof props.child === "string"
			? surface.componentsModel.get(props.child)
			: undefined;
	const text = label?.properties.text;
	const visible =
		typeof text === "string" ? text.trim() !== "" : isRecord(text);
	if (label?.type !== "Text" || !visible) {
		throw new A2uiPayloadError(
			"Each button needs a Text child with a visible label.",
		);
	}
}
