import { runPixel } from "@semoss/sdk";
import { Env, getCsrfHeaders } from "@semoss/sdk/react";

/**
 * Restore a commit snapshot. Project restores also await the backend's rebuild
 * and publish when client source is present. A warning means the source was
 * restored but the rebuilt app could not be published.
 */
export const restoreGitCommit = async (
	insightId: string,
	type: "ENGINE" | "PROJECT",
	id: string,
	commitId: string,
): Promise<{ warning?: string }> => {
	const prefix = type === "ENGINE" ? "Engine" : "Project";
	const resource = type === "ENGINE" ? "engine" : "project";
	const { errors, pixelReturn } = await runPixel<[boolean | string]>(
		`${prefix}CommitRestore(${resource}=[${JSON.stringify(id)}], commitId=[${JSON.stringify(commitId)}]);`,
		insightId,
	);
	if (errors.length) {
		throw new Error(errors.join("\n"));
	}

	const result = pixelReturn[0];
	if (!result) {
		throw new Error("No response when restoring this commit");
	}
	if (result.operationType.includes("WARNING")) {
		return { warning: String(result.output) };
	}
	if (result.output !== true) {
		throw new Error("Failed to restore this commit");
	}
	return {};
};

/**
 * Create a project branch. It is not opened, and what the app's viewers get
 * does not change.
 *
 * @param insightId - The insight to run in.
 * @param projectId - The project's id.
 * @param branch - The new branch's name.
 * @param startPoint - The branch to start from; the default one when empty.
 */
export const createProjectBranch = async (
	insightId: string,
	projectId: string,
	branch: string,
	startPoint = "HEAD",
): Promise<void> => {
	const { errors } = await runPixel(
		`ProjectGitCreateBranch(project=[${JSON.stringify(projectId)}], branch=[${JSON.stringify(branch)}], startPoint=[${JSON.stringify(startPoint)}]);`,
		insightId,
	);
	if (errors.length) {
		throw new Error(errors.join("\n"));
	}
};

/**
 * Make a branch the one the app's viewers get. Only an author can.
 *
 * @param insightId - The insight to run in.
 * @param projectId - The project's id.
 * @param branch - The branch to make the default.
 * @return The compile output when the branch's Java did not compile.
 */
export const setDefaultProjectBranch = async (
	insightId: string,
	projectId: string,
	branch: string,
): Promise<{ compileErrors?: string }> => {
	const { errors, pixelReturn } = await runPixel<
		[{ compileErrors?: string }]
	>(
		`ProjectGitCheckout(project=[${JSON.stringify(projectId)}], branch=[${JSON.stringify(branch)}]);`,
		insightId,
	);
	if (errors.length) {
		throw new Error(errors.join("\n"));
	}
	return { compileErrors: pixelReturn[0]?.output?.compileErrors };
};

/** How a branch compares with the app's Git server. */
export interface ProjectRemote {
	/** Whether the app has a Git server at all. The rest is only set when it does. */
	linked: boolean;
	/** The repository's name, such as `team/app`. */
	name?: string;
	/** Set when the app is one folder of a shared repository, so it only updates. */
	subdir?: string | null;
	/** Whether the server has this branch. */
	onServer?: boolean;
	/** Commits only this app has. */
	ahead?: number;
	/** Commits only the server has. */
	behind?: number;
	/** Why the server could not be read. */
	error?: string;
}

/** What a push or pull did. */
export interface ProjectRemoteResult {
	success: boolean;
	/** Whether the branch moved. */
	changed?: boolean;
	/** Files both sides changed, which is why nothing was pulled. */
	conflicts?: string[];
	/** The branch that keeps work the server did not have. */
	savedBranch?: string;
	/** The compile output when the default branch's Java did not compile. */
	compileErrors?: string;
}

/**
 * Commit what is saved on a branch and send it to the app's Git server.
 *
 * @param insightId - The insight to run in.
 * @param space - The project's id, with the branch when it is not the default.
 */
export const pushProjectBranch = (
	insightId: string,
	space: string,
): Promise<ProjectRemoteResult> =>
	runRemotePixel(
		insightId,
		`ProjectGitPush(project=[${JSON.stringify(space)}]);`,
	);

/**
 * Bring the commits on the app's Git server into a branch.
 *
 * @param insightId - The insight to run in.
 * @param space - The project's id, with the branch when it is not the default.
 * @param useServer - Take the server's version instead of combining the two.
 */
export const pullProjectBranch = (
	insightId: string,
	space: string,
	useServer = false,
): Promise<ProjectRemoteResult> =>
	runRemotePixel(
		insightId,
		`ProjectGitPull(project=[${JSON.stringify(space)}], useServer=[${useServer}]);`,
	);

const runRemotePixel = async (
	insightId: string,
	pixel: string,
): Promise<ProjectRemoteResult> => {
	const { errors, pixelReturn } = await runPixel<[ProjectRemoteResult]>(
		pixel,
		insightId,
	);
	if (errors.length) {
		throw new Error(errors.join("\n"));
	}
	return pixelReturn[0].output;
};

/** The Git server an app is connected to with a token of its own. */
export interface GitServerConnection {
	/** Whether an admin set up Git servers and a secret store. */
	available: boolean;
	linked: boolean;
	/** The servers an admin allows. Only set when nothing is connected. */
	hosts?: string[];
	url?: string;
	username?: string;
	/** Disconnected, but the token is still in the secret store. */
	tokenKept?: boolean;
}

/**
 * Read, save or remove the Git server of an app. Owners only. The token is sent
 * in a request of its own, because a pixel is kept in recipes and logs.
 */
const requestGitServer = async (
	projectId: string,
	method: "GET" | "POST" | "DELETE",
	form?: Record<string, string>,
): Promise<GitServerConnection> => {
	const response = await fetch(
		`${Env.MODULE}/api/project-${encodeURIComponent(projectId)}/gitRemote`,
		{
			method,
			credentials: "include",
			headers: {
				Accept: "application/json",
				...(method === "GET" ? {} : await getCsrfHeaders()),
			},
			body: form ? new URLSearchParams(form) : undefined,
		},
	);
	const body = await response.json().catch(() => null);
	if (!response.ok || !body) {
		throw new Error(body?.errorMessage ?? response.statusText);
	}
	return body;
};

/** Get the Git server an app is connected to. */
export const getGitServer = (projectId: string): Promise<GitServerConnection> =>
	requestGitServer(projectId, "GET");

/** Connect an app to a repository. The token is checked before it is saved. */
export const connectGitServer = (
	projectId: string,
	connection: { url: string; username: string; token: string },
): Promise<GitServerConnection> =>
	requestGitServer(projectId, "POST", connection);

/** Disconnect an app from its Git server and delete the token. */
export const disconnectGitServer = (
	projectId: string,
): Promise<GitServerConnection> => requestGitServer(projectId, "DELETE");
