import { runPixel } from "@semoss/sdk";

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

/** What merging a branch into the default one did. */
export interface ProjectMergeResult {
	success: boolean;
	/** Whether the default branch got anything new. */
	changed?: boolean;
	/** Files where both changed the same lines, which is why nothing was merged. */
	conflicts?: string[];
	/** Both had built pages, so the app has to be built again. */
	needsBuild?: boolean;
	/** The compile output when the merged Java did not compile. */
	compileErrors?: string;
}

/**
 * Merge a branch into the default one, whose code is then used at once.
 *
 * @param insightId - The insight to run in.
 * @param projectId - The project's id.
 * @param branch - The branch to merge.
 * @param useBranch - Take the branch's lines where both changed the same ones.
 */
export const mergeProjectBranch = (
	insightId: string,
	projectId: string,
	branch: string,
	useBranch = false,
): Promise<ProjectMergeResult> =>
	runResultPixel(
		insightId,
		`ProjectGitMergeBranch(project=[${JSON.stringify(projectId)}], branch=[${JSON.stringify(branch)}], useBranch=[${useBranch}]);`,
	);

/** What deleting a branch did, or what it would lose. */
export interface ProjectDeleteBranchResult {
	success: boolean;
	/** Commits that are nowhere else, which is why nothing was deleted. */
	commits?: number;
	/** Files that were never committed. */
	files?: string[];
}

/**
 * Delete a branch. A copy on GitHub stays.
 *
 * @param insightId - The insight to run in.
 * @param projectId - The project's id.
 * @param branch - The branch to delete.
 * @param force - Delete it even when it has work that is nowhere else.
 */
export const deleteProjectBranch = (
	insightId: string,
	projectId: string,
	branch: string,
	force = false,
): Promise<ProjectDeleteBranchResult> =>
	runResultPixel(
		insightId,
		`ProjectGitDeleteBranch(project=[${JSON.stringify(projectId)}], branch=[${JSON.stringify(branch)}], force=[${force}]);`,
	);

const runResultPixel = async <T>(
	insightId: string,
	pixel: string,
): Promise<T> => {
	const { errors, pixelReturn } = await runPixel<[T]>(pixel, insightId);
	if (errors.length) {
		throw new Error(errors.join("\n"));
	}
	return pixelReturn[0].output;
};
