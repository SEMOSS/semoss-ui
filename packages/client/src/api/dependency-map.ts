import { Env, get, runPixel } from "@semoss/sdk/react";
import { z } from "@semoss/ui/next";
import { auditPixelLiteral } from "./audit-pixel";

/** Which way a traced network follows links from its root. */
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
});

/** One item a user can use, with their best access and where it comes from. */
export type UserCatalogAccess = z.infer<typeof accessSchema>["access"][number];

const syncSchema = z.object({
	engines: count,
	agents: count,
	automations: count,
	blocks: count,
	code: count,
	failed: z.array(z.string()).default([]),
});

/** What a sync of the automatic dependencies read, and the ids it could not. */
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

/** Options for a traced network: only the items around one root. */
export interface DependencyGraphScope {
	/** The root */
	catalogId: string;
	/** Which way to follow links */
	direction: DependencyDirection;
	/** How many links to follow, or null for all of them */
	depth: number | null;
}

/**
 * Builds the `AdminGetCatalogDependencyGraph` call.
 *
 * @param scope - The traced network, or null for the whole platform.
 * @returns The pixel.
 */
export const buildDependencyGraphPixel = (
	scope: DependencyGraphScope | null,
): string => {
	if (!scope) {
		return "AdminGetCatalogDependencyGraph();";
	}
	const keys = [
		`catalogId=[${auditPixelLiteral(scope.catalogId)}]`,
		`direction=[${auditPixelLiteral(scope.direction)}]`,
	];
	if (scope.depth !== null) {
		keys.push(`depth=[${scope.depth}]`);
	}
	return `AdminGetCatalogDependencyGraph(${keys.join(", ")});`;
};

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
 * @returns The items the user can use.
 */
export const parseUserCatalogAccess = (output: unknown): UserCatalogAccess[] =>
	parseReply(accessSchema, output, "user access").access;

/**
 * Reads every engine and project a user can use
 * (`/auth/admin/user/getUserCatalogAccess`), with their best access as
 * Effective Permissions counts it (direct, through a team, or public). A user
 * is an id and a login type, since the same id can sign in two ways; without
 * the type the id alone is matched. Admin only.
 *
 * @param userId - The user.
 * @param userType - Their login type, such as NATIVE, or empty.
 * @returns The items the user can use.
 * @throws Error with the backend's reason, or when the reply is not the shape
 *   expected.
 */
export const getUserCatalogAccess = async (
	userId: string,
	userType = "",
): Promise<UserCatalogAccess[]> => {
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
 * Works out the automatic dependencies of every engine, agent, automation,
 * blocks app and code app again from their saved configuration. Manual
 * dependencies are kept. Admin only, and safe to run again.
 *
 * @returns How many of each were read, and the ids that failed.
 */
export const syncAutomaticDependencies =
	async (): Promise<DependencySyncResult> =>
		parseReply(
			syncSchema,
			await runAdminPixel(
				"AdminBackfillCatalogDependencies();",
				"The automatic dependencies could not be synced.",
			),
			"sync",
		);
