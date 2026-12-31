import { getI18n } from "@semoss/i18n";
import {
	Env,
	get,
	post,
	runPixel,
	type SessionInsightStore,
} from "@semoss/sdk/react";

export interface SearchAppLogsResult {
	lines: string[];
	hasMore: boolean;
}

interface SearchAppLogsParams {
	projectId: string;
	query?: string;
	levels?: string[];
	/** Only events logged by users whose id contains this text. */
	user?: string;
	offset: number;
	limit: number;
	insightId?: string;
}

const isSearchAppLogsResult = (
	value: unknown,
): value is SearchAppLogsResult => {
	if (typeof value !== "object" || value === null) {
		return false;
	}

	const candidate = value as Record<string, unknown>;
	return (
		Array.isArray(candidate.lines) &&
		candidate.lines.every((line) => typeof line === "string") &&
		typeof candidate.hasMore === "boolean"
	);
};

/** Searches a project's bounded on-disk application log history. */
export const searchAppLogs = async ({
	projectId,
	query,
	levels,
	user,
	offset,
	limit,
	insightId,
}: SearchAppLogsParams): Promise<SearchAppLogsResult> => {
	const params: Record<string, string> = {
		projectId,
		offset: String(offset),
		limit: String(limit),
	};
	if (query) {
		params.query = query;
	}
	if (levels?.length) {
		params.levels = levels.join(",");
	}
	if (user) {
		params.user = user;
	}

	const { errors, pixelReturn } = await runPixel<[unknown]>(
		`SearchAppLogs(paramValues=[${JSON.stringify(params)}]);`,
		insightId,
	);
	if (errors.length) {
		throw new Error(errors.join("\n"));
	}

	const result = pixelReturn[0];
	if (!result) {
		throw new Error("No response when searching app logs");
	}

	let output: unknown = result.output;
	if (typeof output === "string") {
		try {
			output = JSON.parse(output);
		} catch (error) {
			throw new Error("Invalid app log search response", {
				cause: error,
			});
		}
	}
	if (!isSearchAppLogsResult(output)) {
		throw new Error("Invalid app log search response");
	}

	return output;
};

export const setProjectFavorite = async (
	projectId: string,
	favorite: boolean,
) => {
	let url = `${Env.MODULE}/api/auth/`;

	const postData: Record<string, unknown> = {
		projectId: projectId,
		isFavorite: favorite,
	};
	url += "project/setProjectFavorite";

	const response = await post<{
		success: boolean;
	}>(url, { ...postData }, {});
	return response;
};

export const addProject = async (
	groupId: string,
	projectId: string,
	permission: number,
	type?: string,
	endDate?: string,
) => {
	let url = `${Env.MODULE}/api/auth/admin/`;
	url += "group/addGroupProjectPermission";
	let postData: Record<string, unknown> = {
		groupId: groupId,
		projectId: projectId,
		permission: permission,
	};
	if (type) {
		postData = {
			...postData,
			type: type,
		};
	}
	if (endDate) {
		postData = {
			...postData,
			endDate: endDate,
		};
	}

	const response = await post<{
		success: boolean;
	}>(url, postData, {});
	return response;
};

/**
 * Change a team's access to a project. Admins only.
 * @param groupId - The team
 * @param groupType - The team's type
 * @param project - The project, the team's new level on it, and when the access
 * ends: a date and time sets it and "" removes it. A level or an end date left
 * out stays as it is.
 */
export const editProjectPermisison = async (
	groupId: string,
	groupType: string,
	project: {
		projectid: string;
		permission?: number;
		project_type?: string;
		endDate?: string;
	},
) => {
	let url = `${Env.MODULE}/api/auth/admin/`;
	url += "group/editGroupProjectPermission";
	let postData: Record<string, unknown> = {
		groupId: groupId,
		projectId: project.projectid,
	};
	if (project.permission !== undefined) {
		postData = { ...postData, permission: project.permission };
	}
	if (groupType) {
		postData = {
			...postData,
			type: project.project_type,
		};
	}
	if (project.endDate !== undefined) {
		postData = {
			...postData,
			endDate: project.endDate,
		};
	}

	const response = await post<{
		success: boolean;
	}>(url, postData, {});
	return response;
};

export const deleteProjectPermission = async (
	groupId,
	groupType: string,
	project: {
		projectid: string;
		group_type?: string;
	},
) => {
	let url = `${Env.MODULE}/api/auth/admin/`;
	url += "group/removeGroupProjectPermission";
	let postData: Record<string, unknown> = {
		groupId: groupId,
		projectId: project.projectid,
	};
	if (groupType) {
		postData = {
			...postData,
			type: groupType,
		};
	}
	const response = await post<{
		success: boolean;
	}>(url, { ...postData }, {});
	return response;
};

export const getProjects = async (
	admin: boolean,
	search?: string,
	offset?: number,
	limit?: number,
) => {
	let url = `${Env.MODULE}/api/auth/`;
	if (admin) {
		url += "admin/";
	}
	url += "project/getProjects?";
	url += search ? `&filterWord=${search}` : "";
	url += offset ? `&offset=${offset}` : "";
	url += limit ? `&limit=${limit}` : "";
	const response = await get<
		{
			project_global: boolean;
			project_id: string;
			project_name: string;
			project_display_name?: string;
			project_type?: string;
			project_permission: string;
			project_visibility: boolean;
		}[]
	>(url).catch((error) => {
		throw Error(error);
	});
	// there was no response, that is an error
	if (!response) {
		throw Error("No Response to get Projects");
	}
	return response.data;
};

export const setProjectGlobal = async (admin, appId, global: boolean) => {
	let url = `${Env.MODULE}/api/auth/`;
	const postData = {
		projectId: appId,
		public: global,
	};
	if (admin) {
		url += "admin/";
	}
	url += "project/setProjectGlobal";

	const response = await post<{
		success: boolean;
	}>(url, postData, {});
	return response;
};

export const setProjectTemplate = async (
	admin: boolean,
	appId: string,
	isTemplate: boolean,
) => {
	let url = `${Env.MODULE}/api/auth/`;
	const postData = {
		projectId: appId,
		template: isTemplate,
	};
	if (admin) {
		url += "admin/";
	}
	url += "project/setProjectTemplate";

	return post<{ success: boolean }>(url, postData, {});
};

/**
 * Set whether a project's portal has its own login page, so the portal is
 * served to signed out visitors for them to sign in there. Without one, only
 * signed in users who can view the project get its portal.
 *
 * @param admin - whether to set it as an admin, on any project
 * @param projectId - the project
 * @param hasCustomLogin - whether the portal has its own login page
 * @returns whether the setting was saved
 */
export const setProjectCustomLogin = async (
	admin: boolean,
	projectId: string,
	hasCustomLogin: boolean,
) => {
	const url = `${Env.MODULE}/api/auth/${admin ? "admin/" : ""}project/setProjectCustomLogin`;
	return post<{ success: boolean }>(
		url,
		{ projectId, customLogin: hasCustomLogin },
		{},
	);
};

export const setProjectVisiblity = async (admin, appId, visible) => {
	let url = `${Env.MODULE}/api/auth/`;

	const postData = {
		projectId: appId,
		discoverable: visible,
	};
	if (admin) {
		url += "admin/";
	}
	url += "project/setProjectDiscoverable";

	const response = await post<{
		success: boolean;
	}>(url, postData, {});
	return response;
};

export const uploadImage = async (
	files: File[],
	projectId: string | null,
	insightId?: string | null,
) => {
	const url = `${Env.MODULE}/api/images/projectImage/upload`,
		fd: FormData = new FormData();

	if (Array.isArray(files)) {
		for (let i = 0; i < files.length; i++) {
			fd.append("file", files[i]);
		}
	} else {
		// pasted data
		fd.append("file", files);
	}

	if (insightId) {
		fd.append("insightId", insightId);
	}

	if (projectId) {
		fd.append("projectId", projectId);
	}

	const response = await post<
		{
			app_id: string;
			app_name: string;
			message: string;
		}[]
	>(url, fd, {});

	return response.data;
};

/**
 * Saves new SMSS content for a project, which opens again with it.
 *
 * @param projectId - The project's id.
 * @param smssProps - The new content of the SMSS file.
 * @param smssHash - The hash the SMSS was read with. The save is refused with
 * a 409 and the error code `SMSS_CHANGED` when the SMSS changed since.
 * @param admin - Whether to save in admin mode, where an admin can update any
 * project; outside it the user must own the project.
 * @returns The response, whose `success` says the save went through and whose
 * `smssHash` is the hash of the SMSS as saved.
 */
export const updateProjectSmssProperties = async (
	projectId: string,
	smssProps: string,
	smssHash: string,
	admin = false,
) => {
	return await post<{
		success: boolean;
		smssHash?: string;
	}>(
		admin
			? `${Env.MODULE}/api/auth/admin/project/updateSmssFile`
			: `${Env.MODULE}/api/project-${projectId}/updateSmssFile`,
		{
			smss: smssProps,
			smssHash,
			engineId: projectId,
			projectId,
		},
		{},
	);
};

/**
 * Set the name a project is displayed under. Only the project's owner can.
 *
 * @name setProjectDisplayName
 * @param insightId - Insight the pixel executes against.
 * @param projectId - Project to rename.
 * @param name - New display name.
 * @return Resolves when the display name is persisted.
 */
export const setProjectDisplayName = async (
	insightId: string,
	projectId: string,
	name: string,
): Promise<void> => {
	const response = await runPixel<[boolean]>(
		`SetProjectDisplayName(project=[${JSON.stringify(projectId)}], name=[${JSON.stringify(name)}]);`,
		insightId,
	);
	if (response.errors.length > 0) {
		throw new Error(response.errors.join(""));
	}
};

/** Replace the app's assets from a ZIP and publish only after extraction and compilation succeed. */
export const updateAppFromZip = async (
	insight: Pick<SessionInsightStore, "run" | "upload">,
	projectId: string,
	file: File,
): Promise<void> => {
	const assetsPath = "version/assets/";
	const project = JSON.stringify(projectId);
	const runStep = async (pixel: string, ignoredError?: string) => {
		const { errors } = await insight.run(pixel);
		const failures = errors.filter((error) => error !== ignoredError);
		if (failures.length) {
			throw new Error(failures.join("\n"));
		}
	};

	// A retry after a failed upload can find the previous assets already cleared.
	await runStep(
		`DeleteAsset(filePath=["${assetsPath}"], space=[${project}]);`,
		"Could not find any of the files passed in to delete",
	);
	const [uploaded] = await insight.upload([file], projectId, assetsPath);
	if (!uploaded?.fileName) {
		throw new Error(getI18n().t("common:fileExplorer.toasts.uploadFailed"));
	}

	// UnzipFile starts in the project's assets directory, while upload starts at the project root.
	await runStep(
		`UnzipFile(filePath=${JSON.stringify([uploaded.fileName])}, space=[${project}]);`,
	);
	await runStep(`CompileAppReactors(project=${project}, release=true);`);
	await runStep(`PublishProject(project=${project}, release=true);`);
};
