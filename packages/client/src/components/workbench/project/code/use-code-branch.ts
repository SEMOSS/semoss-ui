import { useCallback, useEffect } from "react";
import { usePixel } from "@semoss/sdk/react";
import { useWorkbench } from "@semoss/workbench";
import type { GitStatus } from "@/components/git";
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
 * Stop treating the open branch as a separate one once it is the default, which
 * an author may have done since this layout was saved.
 *
 * @param codeBranch - The workbench's branch state.
 */
export const useReconcileCodeBranch = ({
	branch,
	openBranch,
}: CodeBranch): void => {
	const { project } = useProject();
	const status = usePixel<GitStatus>(
		branch
			? `ProjectGitStatus(${gitResourceArgument({ type: "PROJECT", id: project.project_id })});`
			: "",
	);
	const defaultBranch = status.data?.branch;

	// the default branch is only known once the backend answers
	useEffect(() => {
		if (branch && branch === defaultBranch) {
			openBranch(undefined);
		}
	}, [branch, defaultBranch, openBranch]);
};
