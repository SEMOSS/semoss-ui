import { Env, get, runPixel } from "@semoss/sdk/react";
import { z } from "@semoss/ui/form";

/**
 * Which way to follow links from an item: upstream to what it uses
 * (`DEPENDENCIES`), downstream to what uses it (`DEPENDENTS`), or both. The
 * backend's dependency graph reactors take the same words.
 */
export type DependencyDirection = "DEPENDENCIES" | "DEPENDENTS" | "BOTH";

// Pixel serialization omits null map values; optional text defaults to null.
const nullableText = z.string().nullable().default(null);

/**
 * What every dependency graph read says of an engine or project: the admin
 * Ontology's and an item's Ontology tab's nodes both start from it, so the two
 * are read the same way.
 */
export const graphItemSchema = z.object({
	id: z.string().min(1),
	kind: z.enum(["ENGINE", "PROJECT"]),
	type: z.string().min(1),
	subtype: nullableText,
	name: z.string(),
	description: nullableText,
	discoverable: z.boolean().default(false),
	global: z.boolean().default(false),
	dateCreated: nullableText,
});

const nodeSchema = graphItemSchema.extend({
	createdBy: nullableText,
	createdByType: nullableText,
	missing: z.boolean().default(false),
	x: z.number(),
	y: z.number(),
});

/** An access level's id: 1 owner, 2 edit, 3 read only. */
export const permissionSchema = z.union([
	z.literal(1),
	z.literal(2),
	z.literal(3),
]);

/** Where a user's access to an item comes from. */
export const accessSourceSchema = z.enum(["DIRECT", "TEAM", "PUBLIC"]);

/**
 * What every dependency graph read says of a link: `source` depends on
 * `target`, in one role. The admin Ontology's and an item's Ontology tab's
 * edges both start from it.
 */
export const graphLinkSchema = z.object({
	id: z.string().min(1),
	source: z.string().min(1),
	target: z.string().min(1),
	role: z.string().min(1).default("MANUAL"),
	isAutomatic: z.boolean().default(false),
	name: nullableText,
	description: nullableText,
	delegatedPermission: permissionSchema.nullable().default(null),
});

const edgeSchema = graphLinkSchema.extend({
	dateAdded: nullableText,
	addedBy: nullableText,
	addedByType: nullableText,
	inCycle: z.boolean().default(false),
});

const count = z.number().int().nonnegative().default(0);

const graphSchema = z.object({
	nodes: z.array(nodeSchema),
	edges: z.array(edgeSchema),
	nodeSize: z
		.object({ width: z.number().positive(), height: z.number().positive() })
		.default({ width: 240, height: 64 }),
});

/**
 * An engine or project on the map, placed by the backend's layout. The user
 * who made it is `createdBy`, their id, with `createdByType`, their login
 * type, since the same id can sign in two ways.
 */
export type DependencyGraphNode = z.infer<typeof nodeSchema>;
/**
 * One link: `source` depends on `target`, in one role. `delegatedPermission`
 * is the access level the target gives the source now, which the source's own
 * work (an agent's run, an engine's own code, an app's custom reactors) uses
 * for people who hold no access to the target themselves; null when it gives
 * none, or the link's calls run as the signed-in user. The user who added the
 * link is `addedBy`, their id, with `addedByType`, their login type.
 */
export type DependencyGraphEdge = z.infer<typeof edgeSchema>;
/** The platform's dependency network, or the network around one item. */
export type DependencyGraph = z.infer<typeof graphSchema>;

/**
 * How a person gets through a link their calls reach, as the backend walks
 * every path to it from where they start: `OWN` when they can use its
 * dependency themselves, `DELEGATED` when a delegated permission covers it on
 * every path, and `GAP` when some path has nothing to cover it.
 */
export const reachedLinkAccessSchema = z.enum(["OWN", "DELEGATED", "GAP"]);

/** {@link reachedLinkAccessSchema}'s values. */
export type ReachedLinkAccess = z.infer<typeof reachedLinkAccessSchema>;

const accessSchema = z.object({
	userId: z.string(),
	access: z.array(
		z.object({
			id: z.string().min(1),
			kind: z.enum(["ENGINE", "PROJECT"]),
			permission: permissionSchema,
			source: accessSourceSchema,
		}),
	),
	links: z
		.array(
			z.object({
				id: z.string().min(1),
				access: reachedLinkAccessSchema,
				delegatedTo: z.array(z.string().min(1)).default([]),
			}),
		)
		.default([]),
	reachedIds: z.array(z.string().min(1)).default([]),
});

/** One item a user can use, with their best access and where it comes from. */
export type UserCatalogAccess = z.infer<typeof accessSchema>["access"][number];

/**
 * One link a user's calls reach, by the admin Ontology's edge id: how they get
 * through it, and `delegatedTo`, the ids of the apps, agents and engines whose
 * delegated permissions cover it on the paths they cover.
 */
export type UserLinkAccess = z.infer<typeof accessSchema>["links"][number];

/**
 * What a user can use and how far their calls reach, as the backend walks
 * every path from each engine and project they can use. A link no path of
 * theirs reaches is not in `links`.
 */
export interface UserCatalogReach {
	/** Each engine and project they can use, by id */
	readonly items: ReadonlyMap<string, UserCatalogAccess>;
	/** Each link their calls reach, by edge id */
	readonly links: ReadonlyMap<string, UserLinkAccess>;
	/** The items they hold no access to that delegated permissions reach for them */
	readonly reachedIds: ReadonlySet<string>;
}

const syncSchema = z.object({
	engines: count,
	agents: count,
	automations: count,
	blocks: count,
	code: count,
	failed: z.array(z.string()).default([]),
	skipped: z.array(z.string()).default([]),
});

/**
 * What a sync of the automatic dependencies read, the ids it could not read,
 * and the ids with nothing to derive.
 */
export type DependencySyncResult = z.infer<typeof syncSchema>;

/**
 * Runs an admin reactor and returns its output, failing with the backend's
 * reason when it gives one.
 *
 * @param pixel - The reactor's call.
 * @param failure - The error when the backend gives no reason.
 * @returns The output.
 */
const runAdminPixel = async (
	pixel: string,
	failure: string,
): Promise<unknown> => {
	const response = await runPixel(pixel);
	const result = response?.pixelReturn?.[0];
	if (!result || result.operationType?.includes("ERROR")) {
		throw new Error(
			typeof result?.output === "string" ? result.output : failure,
		);
	}
	return result.output;
};

/**
 * Parses a reply, failing with `what` when its shape is not the one expected.
 *
 * @param schema - The reply's schema.
 * @param output - The reply.
 * @param what - What was read, for the error.
 * @returns The parsed reply.
 */
export const parseReply = <T>(
	schema: z.ZodType<T>,
	output: unknown,
	what: string,
): T => {
	const parsed = schema.safeParse(output);
	if (!parsed.success) {
		throw new Error(`The ${what} response could not be read.`);
	}
	return parsed.data;
};

/** A reply as read, or why it could not be read. */
export interface ReadReply<T> {
	/** The reply, or null when there is none or it could not be read */
	readonly value: T | null;
	/** Why it could not be read, or null */
	readonly error: string | null;
}

/**
 * Reads a reply `usePixel` returned, keeping a reply that is not the shape
 * expected as its error rather than throwing during render.
 *
 * @param output - The reply, or null before there is one.
 * @param read - Parses the reply, throwing when it cannot.
 * @param failure - The error when the throw gives no message.
 * @returns The value, or the error.
 */
export const readReply = <T>(
	output: unknown,
	read: (output: unknown) => T,
	failure: string,
): ReadReply<T> => {
	if (output === null) {
		return { value: null, error: null };
	}
	try {
		return { value: read(output), error: null };
	} catch (cause: unknown) {
		return {
			value: null,
			error: cause instanceof Error ? cause.message : failure,
		};
	}
};

/**
 * The `AdminGetCatalogDependencyGraph` call that reads the whole platform's
 * network, every item placed by the backend's layout. The admin Ontology
 * draws every view, explorations included, from this one read.
 */
export const DEPENDENCY_GRAPH_PIXEL = "AdminGetCatalogDependencyGraph();";

/**
 * Reads an `AdminGetCatalogDependencyGraph` reply.
 *
 * @param output - The reply.
 * @returns The network.
 */
export const parseDependencyGraph = (output: unknown): DependencyGraph =>
	parseReply(graphSchema, output, "ontology");

/**
 * Reads a `getUserCatalogAccess` reply.
 *
 * @param output - The reply.
 * @returns The items the user can use and the links their calls reach.
 */
export const parseUserCatalogAccess = (output: unknown): UserCatalogReach => {
	const reply = parseReply(accessSchema, output, "user access");
	// keyed by id, since the map looks up an item or a link for every card and
	// edge it draws
	return {
		items: new Map(reply.access.map((item) => [item.id, item])),
		links: new Map(reply.links.map((link) => [link.id, link])),
		reachedIds: new Set(reply.reachedIds),
	};
};

/**
 * Reads every engine and project a user can use
 * (`/auth/admin/user/getUserCatalogAccess`), with their best access as
 * Effective Permissions counts it (direct, through a team, or public), and
 * every link their calls reach from those, with how they get through it. The
 * backend follows each path as the platform does when the calls run, so a
 * delegated permission an item gives an app or agent behind a chain of
 * engines covers the links that chain reaches. A user is an id and a login
 * type, since the same id can sign in two ways; without the type the id alone
 * is matched. Admin only.
 *
 * @param userId - The user.
 * @param userType - Their login type, such as NATIVE, or empty.
 * @returns The items the user can use and the links their calls reach.
 * @throws Error with the backend's reason, or when the reply is not the shape
 *   expected.
 */
export const getUserCatalogAccess = async (
	userId: string,
	userType = "",
): Promise<UserCatalogReach> => {
	const params = new URLSearchParams({ userId });
	if (userType) {
		params.set("userType", userType);
	}
	const response = await get<unknown>(
		`${Env.MODULE}/api/auth/admin/user/getUserCatalogAccess?${params.toString()}`,
	);
	return parseUserCatalogAccess(response.data);
};

/**
 * Works out the automatic dependencies of the chosen engines, agents,
 * automations, blocks apps and code apps again from their saved
 * configuration. Manual dependencies are kept. An item that is not open is
 * read from its files without being opened; on a cluster node, one whose
 * files are not on the node is pulled from cloud storage for the read and
 * removed again after it. Admin only, and safe to run again.
 *
 * @param catalogIds - The engine and project ids to sync.
 * @returns How many of each kind were read, the ids that failed, and the ids
 *   with nothing to derive.
 */
export const syncAutomaticDependencies = async (
	catalogIds: readonly string[],
): Promise<DependencySyncResult> =>
	parseReply(
		syncSchema,
		await runAdminPixel(
			`AdminSyncCatalogDependencies(catalogIds=${JSON.stringify(catalogIds)});`,
			"The automatic dependencies could not be synced.",
		),
		"sync",
	);
