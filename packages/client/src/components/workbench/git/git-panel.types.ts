import { getFilePanelScope } from "@semoss/panels";
import { getAppSpace } from "@semoss/shared";

type GitPanelScope = "ENGINE" | "PROJECT";

/** Resource identity and access state carried by each Git panel config. */
export interface GitPanelScopeParams {
	type: GitPanelScope;
	id: string;
	/** A project branch other than the default one, which has its own files. */
	branch?: string;
}

/**
 * Name a Git resource the way the backend addresses it.
 *
 * @param params - The Git panel's resource.
 * @return The engine id, or the project id with its branch.
 */
export const gitResourceId = ({
	type,
	id,
	branch,
}: GitPanelScopeParams): string =>
	type === "PROJECT" ? getAppSpace(id, branch) : id;

/**
 * The Pixel argument that names a Git resource.
 *
 * @param params - The Git panel's resource.
 * @return `engine=["id"]` or `project=["id"]`.
 */
export const gitResourceArgument = (params: GitPanelScopeParams): string =>
	`${params.type === "ENGINE" ? "engine" : "project"}=[${JSON.stringify(gitResourceId(params))}]`;

/**
 * The file-event scope for a Git resource.
 *
 * Git names a project `PROJECT`, the file panels name the same thing `APP`.
 * One translation, here, so a `FILES_CHANGED` a Git panel emits reaches the
 * explorer and the editors that are showing those files.
 *
 * @param params - The Git panel's resource.
 * @return The scope key the file panels subscribe on.
 */
export const gitFileScope = ({
	type,
	id,
	branch,
}: GitPanelScopeParams): string =>
	getFilePanelScope(
		type === "ENGINE"
			? { type: "ENGINE", engine: id }
			: { type: "APP", app: id, branch },
	);
