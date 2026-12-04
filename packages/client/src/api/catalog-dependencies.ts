import { Env, get, runPixel } from "@semoss/sdk/react";
import type { CatalogDependency, CatalogDependencyLink } from "@semoss/shared";
import { z } from "@semoss/ui/next";
import {
	accessSourceSchema,
	type DependencyDirection,
	graphItemSchema,
	graphLinkSchema,
	parseReply,
	permissionSchema,
	reachedLinkAccessSchema,
} from "./dependency-map";

/**
 * The id of the node that stands for the items that use another and that the
 * user cannot view, in `GetCatalogDependencyGraph`.
 */
export const HIDDEN_DEPENDENTS_ID = "hidden-dependents";

/** The role of a link from those items to an item one of them uses. */
export const HIDDEN_ROLE = "HIDDEN";

const itemNodeSchema = graphItemSchema.extend({
	name: z.string().default(""),
	side: z.enum(["ROOT", "DEPENDENCIES", "DEPENDENTS"]),
	depth: z.number().int().nonnegative(),
	isPrivate: z.boolean().default(false),
	tags: z.array(z.string()).default([]),
	permission: permissionSchema.nullable().default(null),
	accessSource: accessSourceSchema.nullable().default(null),
	requestedPermission: permissionSchema.nullable().default(null),
});

const hiddenNodeSchema = z.object({
	id: z.literal(HIDDEN_DEPENDENTS_ID),
	depth: z.number().int().positive(),
	hiddenCount: z.number().int().positive(),
});

const itemEdgeSchema = graphLinkSchema.extend({
	isDelegated: z.boolean().default(false),
	access: reachedLinkAccessSchema.nullable().default(null),
});

const itemGraphSchema = z.object({
	root: z.string().min(1),
	nodes: z.array(z.union([hiddenNodeSchema, itemNodeSchema])),
	edges: z.array(itemEdgeSchema),
});

/**
 * An engine or project in the graph around an item, with the signed-in user's
 * own access to it: `permission` is the level they hold (1 owner, 2 edit, 3
 * read only) and `accessSource` where it comes from, both null when they have
 * none; `requestedPermission` is a level they asked for that waits. `side`
 * says where it sits (the item itself, what it uses, or what uses it) and
 * `depth` how many links away. One private to the user (`isPrivate`) has no
 * name, description or tags.
 */
export type ItemGraphNode = z.infer<typeof itemNodeSchema>;

/**
 * One link in the graph around an item: `source` depends on `target`, in one
 * role. `isDelegated` says the target gives the source a permission, which the
 * source's own work uses for people with no access to the target themselves;
 * `delegatedPermission` is its level, sent only to the source's editors.
 * `access` is how the signed-in user gets through the link, as the backend
 * walks every path to it from the item and the items shown that use it which
 * they can use; null when no path of theirs reaches it.
 */
export type ItemGraphEdge = z.infer<typeof itemEdgeSchema>;

/**
 * The graph around one engine or project as the signed-in user may see it
 * (`GetCatalogDependencyGraph`): what it uses and what uses it, in one shape.
 */
export interface ItemDependencyGraph {
	/** The id of the item the graph is around */
	readonly root: string;
	/** Every engine and project sent, the item itself included */
	readonly nodes: readonly ItemGraphNode[];
	/**
	 * Every link. One that starts at {@link HIDDEN_DEPENDENTS_ID} is from the
	 * items the user cannot view, and one that ends there is to them
	 */
	readonly edges: readonly ItemGraphEdge[];
	/**
	 * The items that use the item, or something that uses it, and that the
	 * user cannot view: how many, and how many links away the nearest is; null
	 * when there are none
	 */
	readonly hidden: { readonly count: number; readonly depth: number } | null;
}

/** Which part of the graph around an item to read. */
export interface ItemGraphScope {
	/** Which way to follow links; both ways when left out */
	readonly direction?: DependencyDirection;
	/** How many links to follow at most; all of them when left out */
	readonly depth?: number;
}

const neededItemSchema = z.object({
	id: z.string().min(1),
	kind: z.enum(["ENGINE", "PROJECT"]),
	type: z.string().min(1),
	isPrivate: z.boolean().default(false),
	name: z.string().default(""),
	dependentId: z.string().min(1),
	role: z.string().min(1),
});

const dependencyAccessSchema = z.object({
	ready: z.boolean(),
	missing: z.array(neededItemSchema).default([]),
	delegated: z
		.array(
			neededItemSchema.extend({
				delegatedTo: z.array(z.string().min(1)).default([]),
			}),
		)
		.default([]),
});

/**
 * Whether the signed-in user has everything an engine or project needs
 * (`getCatalogDependencyAccess`). The backend follows every path the item's
 * calls take. `missing` lists each dependency that some path reaches with
 * nothing to cover it; `delegated` each one they cannot use themselves that
 * delegated permissions cover on every path, with `delegatedTo`, the ids of
 * the apps, agents and engines that hold them. `ready` is true when nothing is
 * missing. Each has `dependentId`, the id of the item that uses it, and no
 * name when it is private to the user.
 */
export type CatalogDependencyAccess = z.infer<typeof dependencyAccessSchema>;

/** What `GetCatalogDependencies` returns. */
export interface CatalogDependenciesResponse {
	/** One node per engine or project in the graph */
	dependencies: CatalogDependency[];
	/** Ids of the item's direct dependencies */
	dependencyIds: string[];
	/** One entry per link and role in the graph; absent from older backends */
	links?: CatalogDependencyLink[];
}

/** One `SetCatalogDependencies` entry: a manual dependency to keep or add. */
export interface CatalogDependencyPayload {
	/** The target's id */
	readonly id: string;
	/** The target's specific type */
	readonly type: string;
	/** The link's name, unique per owner */
	readonly name?: string;
	/** What the dependency is for */
	readonly description?: string;
}

/**
 * The `GetCatalogDependencies` pixel: everything an engine or a project
 * uses, all the way down, with every link between them. The id alone names
 * the item: the backend reads its type, so none is sent.
 *
 * @param catalogId - The item's id.
 * @returns The pixel, its input escaped.
 */
export const getCatalogDependenciesPixel = (catalogId: string): string =>
	`GetCatalogDependencies(catalogId=${JSON.stringify(catalogId)});`;

/**
 * The `GetCatalogDependencyGraph` pixel: the graph around an engine or a
 * project, what it uses and what uses it, as the signed-in user may see it.
 * The backend reads the item's type and sends it back on the item's own node.
 *
 * @param catalogId - The item's id.
 * @param scope - Which way to follow links and how far; everything when left out.
 * @returns The pixel, its inputs escaped.
 */
export const getCatalogDependencyGraphPixel = (
	catalogId: string,
	{ direction, depth }: ItemGraphScope = {},
): string => {
	const keys = [`catalogId=${JSON.stringify(catalogId)}`];
	if (direction) {
		keys.push(`direction=${JSON.stringify(direction)}`);
	}
	if (depth !== undefined) {
		keys.push(`depth=[${depth}]`);
	}
	return `GetCatalogDependencyGraph(${keys.join(", ")});`;
};

/**
 * Reads a `GetCatalogDependencyGraph` reply. The node that stands for the
 * items the user cannot view is taken out of the nodes and kept as `hidden`.
 *
 * @param output - The reply.
 * @returns The graph.
 * @throws Error when the reply is not the shape expected.
 */
export const parseItemDependencyGraph = (
	output: unknown,
): ItemDependencyGraph => {
	const { root, nodes, edges } = parseReply(
		itemGraphSchema,
		output,
		"dependency graph",
	);
	const items: ItemGraphNode[] = [];
	let hidden: ItemDependencyGraph["hidden"] = null;
	for (const node of nodes) {
		if ("hiddenCount" in node) {
			hidden = { count: node.hiddenCount, depth: node.depth };
		} else {
			items.push(node);
		}
	}
	return { root, nodes: items, edges, hidden };
};

/**
 * Reads a `getCatalogDependencyAccess` reply.
 *
 * @param output - The reply.
 * @returns What is missing and what delegated access covers.
 * @throws Error when the reply is not the shape expected.
 */
export const parseCatalogDependencyAccess = (
	output: unknown,
): CatalogDependencyAccess =>
	parseReply(dependencyAccessSchema, output, "dependency access");

/**
 * Reads whether the signed-in user has everything an engine or a project
 * needs (`/auth/catalogDependency/getCatalogDependencyAccess`). The id alone
 * names the item.
 *
 * @param catalogId - The item's id.
 * @returns What is missing and what delegated access covers.
 * @throws Error with the backend's reason, such as no access to view the
 *   item, or when the reply is not the shape expected.
 */
export const getCatalogDependencyAccess = async (
	catalogId: string,
): Promise<CatalogDependencyAccess> => {
	const params = new URLSearchParams({ catalogId });
	const response = await get<unknown>(
		`${Env.MODULE}/api/auth/catalogDependency/getCatalogDependencyAccess?${params.toString()}`,
	);
	return parseCatalogDependencyAccess(response.data);
};

/**
 * The output of a pixel that returns a map.
 *
 * @param response - What `runPixel` resolved with.
 * @param what - What was read, for the error.
 * @returns The map.
 * @throws Error with the backend's reason, or when the output is not a map.
 */
const readMapOutput = (
	response: { errors: string[]; pixelReturn: { output?: unknown }[] },
	what: string,
): Record<string, unknown> => {
	if (response.errors.length > 0) {
		throw new Error(response.errors.join(""));
	}
	const output = response.pixelReturn[0]?.output;
	if (
		typeof output !== "object" ||
		output === null ||
		Array.isArray(output)
	) {
		throw new Error(`The backend did not return ${what}`);
	}
	return output as Record<string, unknown>;
};

/**
 * Reads the graph around an engine or a project (`GetCatalogDependencyGraph`),
 * for traversing from it on the Ontology tab: upstream to what it uses, or
 * downstream to what uses it.
 *
 * @param catalogId - The item's id.
 * @param scope - Which way to follow links and how far.
 * @returns The graph.
 * @throws Error with the backend's reason, such as no access to view the item.
 */
export const getCatalogDependencyGraph = async (
	catalogId: string,
	scope: ItemGraphScope,
): Promise<ItemDependencyGraph> =>
	parseItemDependencyGraph(
		readMapOutput(
			await runPixel<[unknown]>(
				getCatalogDependencyGraphPixel(catalogId, scope),
			),
			"the dependency graph",
		),
	);

/**
 * Records an engine's or a project's automatic dependencies again from its
 * configuration as it is now (`SyncCatalogDependencies`), for when a change
 * made outside its settings left them out of date. Only its editors can.
 * Its manual dependencies are kept.
 *
 * @param catalogId - The owner's id.
 * @returns How many automatic dependencies it has now.
 * @throws Error with the backend's reason, such as no edit access.
 */
export const syncCatalogDependencies = async (
	catalogId: string,
): Promise<number> => {
	const output = readMapOutput(
		await runPixel<[unknown]>(
			`SyncCatalogDependencies(catalogId=${JSON.stringify(catalogId)});`,
		),
		"how many dependencies it recorded",
	);
	if (typeof output.automatic !== "number") {
		throw new Error(
			"The backend did not return how many dependencies it recorded",
		);
	}
	return output.automatic;
};

/**
 * Saves an engine's or a project's manual dependencies: the whole set at
 * once, replacing the manual ones it had. The backend keeps the automatic
 * ones, so they are never sent.
 *
 * @param catalogId - The owner's id.
 * @param dependencies - Every manual dependency it should have.
 * @throws Error with the backend's reason, such as a name used twice.
 */
export const setCatalogDependencies = async (
	catalogId: string,
	dependencies: readonly CatalogDependencyPayload[],
): Promise<void> => {
	const response = await runPixel<[unknown]>(
		`SetCatalogDependencies(catalogId=${JSON.stringify(catalogId)}, dependencies=${JSON.stringify(dependencies)});`,
	);
	if (response.errors.length > 0) {
		throw new Error(response.errors.join(""));
	}
};
