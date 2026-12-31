import { useCallback, useEffect, useRef } from "react";
import { usePixel } from "@semoss/sdk/react";
import { useWorkbench } from "@semoss/workbench";
import type { GitBranches } from "@/components/git";
import { useProject } from "@/hooks";
import {
	WORKBENCH_COMPONENTS,
	WORKBENCH_PANEL_RECORDS,
} from "@/stores/workbench/workbench.constants";
import {
	type GitPanelScopeParams,
	gitResourceArgument,
} from "../../git/git-panel.types";

interface CodeBranch {
	/** The open branch, or undefined for the default one. */
	branch: string | undefined;
	/** Open a branch's files and history. Open file tabs stay on their own. */
	openBranch: (branch: string | undefined) => void;
}

/**
 * The branch the code workbench is working on.
 *
 * The seeded version panel's config holds it, so it is restored with the
 * layout, and the file explorer is kept on the same branch.
 *
 * @return The open branch and how to open another.
 */
export const useCodeBranch = (): CodeBranch => {
	const { project } = useProject();
	const branch = useWorkbench(
		(state) =>
			state.layout.panels[WORKBENCH_COMPONENTS.GIT_VERSION]?.config
				?.branch as GitPanelScopeParams["branch"],
	);
	const updatePanel = useWorkbench(
		(state) => state.layout.actions.updatePanel,
	);

	const openBranch = useCallback(
		(next: string | undefined) => {
			updatePanel(WORKBENCH_COMPONENTS.GIT_VERSION, {
				config: { branch: next },
			});
			const { name } = WORKBENCH_PANEL_RECORDS.FILE_EXPLORER;
			updatePanel(WORKBENCH_COMPONENTS.FILE_EXPLORER, {
				name: next ? `${name} (${next})` : name,
				config: {
					mode: {
						type: "APP",
						app: project.project_id,
						branch: next,
					},
				},
			});
		},
		[project.project_id, updatePanel],
	);

	return { branch, openBranch };
};

/**
 * Go back to the default branch when the open one is no longer a separate
 * branch: an author made it the default, or someone deleted it, after this
 * layout was saved.
 *
 * @param codeBranch - The workbench's branch state.
 */
export const useReconcileCodeBranch = ({
	branch,
	openBranch,
}: CodeBranch): void => {
	const { project } = useProject();
	// read once, when the first branch opens, so a later one may be missing from it
	const firstBranch = useRef(branch);
	firstBranch.current ??= branch;
	const isChecked = useRef(false);
	const { data } = usePixel<GitBranches>(
		branch
			? `ProjectGitBranches(${gitResourceArgument({ type: "PROJECT", id: project.project_id })});`
			: "",
	);

	useEffect(() => {
		if (!branch || !data) {
			return;
		}
		const isDeleted =
			!isChecked.current &&
			branch === firstBranch.current &&
			!data.branches.some((item) => !item.remote && item.name === branch);
		isChecked.current = true;
		if (branch === data.currentBranch || isDeleted) {
			openBranch(undefined);
		}
	}, [branch, data, openBranch]);
};
