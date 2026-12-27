import {
	type AccessLevel,
	addEngineUserPermissions,
	addProjectUserPermissions,
	editEngineUserPermissions,
	editProjectUserPermissions,
	type Role,
	removeEngineUserPermissions,
	removeProjectUserPermissions,
} from "@semoss/sdk";
import { Env, get, post, runPixel } from "@semoss/sdk/react";
import { isRecord } from "@semoss/utility/object";
import {
	addInsightUserPermissions,
	editInsightUserPermissions,
	removeInsightUserPermissions,
} from "./auth";

/**
 * User-centric access APIs.
 *
 * The rest of the app is resource-centric (given an engine/project, list its
 * users). These wrappers are the inverse: given a user, list the resources
 * they can access:
 *   - project/getAllUserProjects        (GET: userId, userType, projectTypes, searchTerm, limit, offset)
 *   - engine/getAllUserEngines          (GET: userId, userType, engineTypes, searchTerm, limit, offset)
 *   - insight/getAllProjectInsightUsers (POST: projectId, userId, userType)
 *
 * A user is their id and their login type; with no login type, the backend
 * reads the grants of every login of the id.
 *
 * The catalog lists are paginated (limit/offset) and drive infinite scroll via
 * useIteratorApi; unbounded fetches here were crashing the backend containers
 * on large-catalog tenants.
 *
 * Backend field names vary (app_, project_ and insight_ prefixed keys), so
 * responses are normalized here into a single shape. If the live backend
 * returns different keys, adjust the `pick(...)` lists below only.
 */

/** Paging + filter options shared by the user-access catalog wrappers. */
export interface UserAccessPageOptions {
	/** Restrict to these resource types (engine types / project types). */
	types?: string[];
	/** Server-side search across id / name / display name. */
	searchTerm?: string;
	/** Page size. */
	limit?: number;
	/** Page offset. */
	offset?: number;
}

export interface UserResourceAccess {
	/** Resource id (project / engine) */
	id: string;
	/** Display name */
	name: string;
	/** Engine type (DATABASE, MODEL, ...) when applicable */
	type?: string;
	/** Engine subtype (e.g. specific vendor); drives the engine icon */
	subtype?: string;
	/** The selected user's permission on this resource */
	permission: Role;
}

export interface UserInsightAccess extends UserResourceAccess {
	/** Owning project id */
	projectId: string;
}

const str = (value: unknown): string =>
	value === null || value === undefined ? "" : String(value);

/** Return the first defined value among the candidate keys. */
const pick = (row: Record<string, unknown>, keys: string[]): unknown => {
	for (const key of keys) {
		if (row[key] !== undefined && row[key] !== null) {
			return row[key];
		}
	}
	return undefined;
};

const authBase = (admin: boolean): string =>
	`${Env.MODULE}/api/auth/${admin ? "admin/" : ""}`;

/**
 * Build the query string for the paginated user-access endpoints. The type
 * filter is sent as repeated params (`projectTypes=CODE&projectTypes=BLOCKS`)
 * to match the backend `@QueryParam List<String>` binding.
 */
const accessQuery = (
	userId: string,
	userType: string | null,
	typesParam: "engineTypes" | "projectTypes",
	{ types, searchTerm, limit, offset }: UserAccessPageOptions,
): string => {
	const params = new URLSearchParams({ userId });
	if (userType) {
		params.set("userType", userType);
	}
	if (searchTerm) {
		params.set("searchTerm", searchTerm);
	}
	if (limit != null) {
		params.set("limit", String(limit));
	}
	if (offset != null) {
		params.set("offset", String(offset));
	}
	for (const type of types ?? []) {
		if (type) {
			params.append(typesParam, type);
		}
	}
	return params.toString();
};

/**
 * List a page of the projects (apps) one login of a user can access, with
 * their permission and project type. Paginated via `limit`/`offset`. A null
 * `userType` reads the user id under any login.
 */
export const getAllUserProjects = async (
	admin: boolean,
	userId: string,
	userType: string | null,
	options: UserAccessPageOptions = {},
): Promise<UserResourceAccess[]> => {
	const response = await get<Record<string, unknown>[]>(
		`${authBase(admin)}project/getAllUserProjects?${accessQuery(
			userId,
			userType,
			"projectTypes",
			options,
		)}`,
	).catch((error) => {
		throw Error(error);
	});

	if (!response) {
		throw Error("No Response to get user projects");
	}

	return (response.data ?? []).map((row) => ({
		id: str(pick(row, ["project_id", "id"])),
		name: str(pick(row, ["project_display_name", "project_name", "name"])),
		type: str(pick(row, ["project_type", "type"])) || undefined,
		permission: str(
			pick(row, ["project_permission", "permission"]),
		) as Role,
	}));
};

/**
 * List a page of the engines (databases, models, vectors, ...) one login of a
 * user can access, with their permission, engine type and subtype. Paginated
 * via `limit`/`offset`. A null `userType` reads the user id under any login.
 */
export const getAllUserEngines = async (
	admin: boolean,
	userId: string,
	userType: string | null,
	options: UserAccessPageOptions = {},
): Promise<UserResourceAccess[]> => {
	const response = await get<Record<string, unknown>[]>(
		`${authBase(admin)}engine/getAllUserEngines?${accessQuery(
			userId,
			userType,
			"engineTypes",
			options,
		)}`,
	).catch((error) => {
		throw Error(error);
	});

	if (!response) {
		throw Error("No Response to get user engines");
	}

	return (response.data ?? []).map((row) => ({
		id: str(pick(row, ["engine_id", "app_id", "id"])),
		name: str(
			pick(row, [
				"engine_display_name",
				"engine_name",
				"app_display_name",
				"app_name",
				"name",
			]),
		),
		type: str(pick(row, ["engine_type", "app_type", "type"])) || undefined,
		subtype: str(pick(row, ["engine_subtype", "app_subtype"])) || undefined,
		permission: str(
			pick(row, ["engine_permission", "app_permission", "permission"]),
		) as Role,
	}));
};

/**
 * List a page of the engines one login of a user does NOT have access to
 * (inverse of getAllUserEngines). Used by admins to grant new engine access:
 * the backend excludes engines the login already has, so no client-side diff
 * is needed. A null `userType` reads the user id under any login.
 */
export const getUserEnginesNoCredentials = async (
	admin: boolean,
	userId: string,
	userType: string | null,
	options: UserAccessPageOptions = {},
): Promise<{ id: string; name: string; type?: string; subtype?: string }[]> => {
	const response = await get<Record<string, unknown>[]>(
		`${authBase(admin)}engine/getUserEnginesNoCredentials?${accessQuery(
			userId,
			userType,
			"engineTypes",
			options,
		)}`,
	).catch((error) => {
		throw Error(error);
	});

	if (!response) {
		throw Error("No Response to get engines without user credentials");
	}

	return (response.data ?? []).map((row) => ({
		id: str(pick(row, ["engine_id", "app_id", "id"])),
		name: str(
			pick(row, [
				"engine_display_name",
				"engine_name",
				"app_display_name",
				"app_name",
				"name",
			]),
		),
		type: str(pick(row, ["engine_type", "app_type", "type"])) || undefined,
		subtype: str(pick(row, ["engine_subtype", "app_subtype"])) || undefined,
	}));
};

/**
 * List a page of the projects (apps) a given user does NOT have access to
 * (inverse of getAllUserProjects). Used by admins to grant new app access: the
 * backend excludes projects the login already has, so no client-side diff is
 * needed. Returns the project type so the grant list can badge it. A null
 * `userType` reads the user id under any login.
 */
export const getUserProjectsNoCredentials = async (
	admin: boolean,
	userId: string,
	userType: string | null,
	options: UserAccessPageOptions = {},
): Promise<{ id: string; name: string; type?: string }[]> => {
	const response = await get<Record<string, unknown>[]>(
		`${authBase(admin)}project/getUserProjectsNoCredentials?${accessQuery(
			userId,
			userType,
			"projectTypes",
			options,
		)}`,
	).catch((error) => {
		throw Error(error);
	});

	if (!response) {
		throw Error("No Response to get projects without user credentials");
	}

	return (response.data ?? []).map((row) => ({
		id: str(pick(row, ["project_id", "id"])),
		name: str(pick(row, ["project_display_name", "project_name", "name"])),
		type: str(pick(row, ["project_type", "type"])) || undefined,
	}));
};

/**
 * List the insights within a project along with the permission of one login
 * of a user. A null `userType` reads the user id under any login.
 * @public Called by name through `useAPI`.
 */
export const getAllProjectInsightUsers = async (
	admin: boolean,
	projectId: string,
	userId: string,
	userType: string | null,
): Promise<UserInsightAccess[]> => {
	const response = await post<Record<string, unknown>[]>(
		`${authBase(admin)}insight/getAllProjectInsightUsers`,
		{ projectId, userId, ...(userType ? { userType } : {}) },
		{},
	).catch((error) => {
		throw Error(error);
	});

	if (!response) {
		throw Error("No Response to get user insights");
	}

	return (response.data ?? []).map((row) => ({
		projectId: str(pick(row, ["project_id"])) || projectId,
		id: str(pick(row, ["insight_id", "id"])),
		name: str(pick(row, ["insight_name", "name"])),
		permission: str(
			pick(row, ["insight_permission", "permission"]),
		) as Role,
	}));
};

/** The kinds of resource a user's access can be managed for. */
export type AccessKind = "PROJECT" | "ENGINE" | "INSIGHT";

/** The permission subset the project permission APIs accept. */
type ProjectRole = "OWNER" | "EDIT" | "READ_ONLY";

interface AccessMutationArgs {
	/** Project id / engine id / insight id depending on kind */
	resourceId: string;
	/** The user being granted/edited/revoked */
	userId: string;
	/** The user's login type, such as NATIVE; null uses the id's sole login */
	userType: string | null;
	/** Owning project id; required for INSIGHT */
	projectId?: string;
}

/** Normalize the varied mutation return shapes into a single boolean. */
const succeeded = (result: unknown): boolean => {
	if (typeof result === "boolean") {
		return result;
	}
	const data = (result as { data?: { success?: boolean } })?.data;
	return Boolean(data?.success);
};

/**
 * Grant a user access to a resource.
 *
 * Wraps the resource-centric mutation APIs so callers don't have to remember
 * the differing argument orders (project/engine = admin last; insight = admin
 * first) or payload shapes.
 */
export const grantUserAccess = async (
	kind: AccessKind,
	admin: boolean,
	{ resourceId, userId, userType, projectId }: AccessMutationArgs,
	permission: Role,
): Promise<boolean> => {
	const users = [{ userid: userId, type: userType, permission }];
	switch (kind) {
		case "PROJECT":
			return succeeded(
				await addProjectUserPermissions(
					resourceId,
					[
						{
							userid: userId,
							type: userType,
							permission: permission as ProjectRole,
						},
					],
					admin,
				),
			);
		case "ENGINE":
			return succeeded(
				await addEngineUserPermissions(resourceId, users, admin),
			);
		case "INSIGHT":
			return succeeded(
				await addInsightUserPermissions(
					admin,
					resourceId,
					users,
					projectId ?? "",
				),
			);
	}
};

/** Change a user's permission level on a resource they already have access to. */
export const editUserAccess = async (
	kind: AccessKind,
	admin: boolean,
	{ resourceId, userId, userType, projectId }: AccessMutationArgs,
	permission: Role,
): Promise<boolean> => {
	const users = [{ userid: userId, type: userType, permission }];
	switch (kind) {
		case "PROJECT":
			return succeeded(
				await editProjectUserPermissions(
					resourceId,
					[
						{
							userid: userId,
							type: userType,
							permission: permission as ProjectRole,
						},
					],
					admin,
				),
			);
		case "ENGINE":
			return succeeded(
				await editEngineUserPermissions(resourceId, users, admin),
			);
		case "INSIGHT":
			return succeeded(
				await editInsightUserPermissions(
					admin,
					resourceId,
					users,
					projectId ?? "",
				),
			);
	}
};

/** Revoke a user's access to a resource. */
export const revokeUserAccess = async (
	kind: AccessKind,
	admin: boolean,
	{ resourceId, userId, userType, projectId }: AccessMutationArgs,
): Promise<boolean> => {
	const people = [{ id: userId, type: userType }];
	switch (kind) {
		case "PROJECT":
			return succeeded(
				await removeProjectUserPermissions(resourceId, people, admin),
			);
		case "ENGINE":
			return succeeded(
				await removeEngineUserPermissions(resourceId, people, admin),
			);
		case "INSIGHT":
			return succeeded(
				await removeInsightUserPermissions(
					admin,
					resourceId,
					people,
					projectId ?? "",
				),
			);
	}
};

/** What a user asks for access to */
export type AccessRequestTarget = "ENGINE" | "PROJECT";

/** The signed in user's own access request that waits for an owner's decision */
export interface MyAccessRequest {
	/** The request's id */
	id: string;
	/** The level asked for */
	permission: AccessLevel;
	/** The reason given, or null */
	comment: string | null;
	/** When it was asked, in UTC (ISO 8601), or null */
	requestedAt: string | null;
}

/** The pixels that read and withdraw a user's own request, and their key */
const MY_REQUEST_PIXELS: Record<
	AccessRequestTarget,
	{ read: string; withdraw: string; key: string }
> = {
	ENGINE: {
		read: "GetMyEngineAccessRequest",
		withdraw: "WithdrawMyEngineAccessRequest",
		key: "engine",
	},
	PROJECT: {
		read: "GetMyProjectAccessRequest",
		withdraw: "WithdrawMyProjectAccessRequest",
		key: "project",
	},
};

/** The levels a request can ask for */
const REQUESTABLE_LEVELS: readonly AccessLevel[] = [
	"OWNER",
	"EDIT",
	"READ_ONLY",
];

/**
 * Reads a waiting request from what the backend returned.
 *
 * @param value - the pixel's output
 * @returns the request, or null when there is none or it cannot be read
 */
const readMyAccessRequest = (value: unknown): MyAccessRequest | null => {
	if (!isRecord(value) || typeof value.id !== "string") {
		return null;
	}
	const permission = REQUESTABLE_LEVELS.find(
		(level) => level === value.permission,
	);
	if (!permission) {
		return null;
	}
	return {
		id: value.id,
		permission,
		comment: typeof value.comment === "string" ? value.comment : null,
		requestedAt:
			typeof value.requestedAt === "string" ? value.requestedAt : null,
	};
};

/**
 * Reads the signed in user's own access request on an engine or a project
 * that waits for a decision.
 *
 * @param insightId - the insight the pixel runs in
 * @param target - whether the id is an engine's or a project's
 * @param id - the engine or project id
 * @returns the request, or null when the user has none waiting
 * @throws Error with the backend's reason when it cannot be read
 */
export const getMyAccessRequest = async (
	insightId: string,
	target: AccessRequestTarget,
	id: string,
): Promise<MyAccessRequest | null> => {
	const { read, key } = MY_REQUEST_PIXELS[target];
	const response = await runPixel<[unknown]>(
		`${read}(${key}=[${JSON.stringify(id)}]);`,
		insightId,
	);
	if (response.errors.length > 0) {
		throw new Error(response.errors.join(""));
	}
	return readMyAccessRequest(response.pixelReturn[0]?.output);
};

/**
 * Withdraws the signed in user's own access request on an engine or a project
 * that waits for a decision.
 *
 * @param insightId - the insight the pixel runs in
 * @param target - whether the id is an engine's or a project's
 * @param id - the engine or project id
 * @throws Error with the backend's reason, such as no request waiting
 */
export const withdrawMyAccessRequest = async (
	insightId: string,
	target: AccessRequestTarget,
	id: string,
): Promise<void> => {
	const { withdraw, key } = MY_REQUEST_PIXELS[target];
	const response = await runPixel<[boolean]>(
		`${withdraw}(${key}=[${JSON.stringify(id)}]);`,
		insightId,
	);
	if (response.errors.length > 0) {
		throw new Error(response.errors.join(""));
	}
};

/** The pixels that ask for access to an engine or a project, and their key */
const REQUEST_PIXELS: Record<
	AccessRequestTarget,
	{ pixel: string; key: string }
> = {
	ENGINE: { pixel: "RequestEngine", key: "engine" },
	PROJECT: { pixel: "RequestProject", key: "project" },
};

/**
 * Asks the owners of an engine or a project for access at a level. The
 * backend refuses an item that is neither discoverable nor shared with the
 * user, a level they already hold, and a level they already asked for.
 *
 * @param insightId - the insight the pixel runs in
 * @param target - whether the id is an engine's or a project's
 * @param id - the engine or project id
 * @param level - the level asked for
 * @param comment - the reason, sent encoded; left out when empty
 * @returns the backend's confirmation
 * @throws Error with the backend's reason when the request is refused
 */
export const requestCatalogAccess = async (
	insightId: string,
	target: AccessRequestTarget,
	id: string,
	level: AccessLevel,
	comment: string,
): Promise<string> => {
	const { pixel, key } = REQUEST_PIXELS[target];
	const reason = comment.trim();
	const response = await runPixel<[unknown]>(
		`META | ${pixel}(${key}=[${JSON.stringify(id)}], permission=[${JSON.stringify(level)}]${
			reason ? `, comment=["<encode>${reason}</encode>"]` : ""
		});`,
		insightId,
	);
	if (response.errors.length > 0) {
		throw new Error(response.errors.join(""));
	}
	const result = response.pixelReturn[0];
	if (!result) {
		throw new Error("The request was not sent");
	}
	return String(result.output);
};
