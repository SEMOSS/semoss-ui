import type {
	WorkbenchPanelConfig,
	WorkbenchPanelProps,
} from "@semoss/workbench";
import type { GitVersionParams } from "../../git/git-version-control";
import {
	GIT_VERSION_PANEL,
	GitVersionPanelContent,
} from "../../git/git-version-panel";
import { CodeBranchControl } from "./code-branch-control";

const CodeVersionPanel = ({ id }: WorkbenchPanelProps) => (
	<GitVersionPanelContent id={id} control={CodeBranchControl} />
);

/**
 * The version history of the open branch. Its control opens a branch's own
 * files, where the shared panel's checks the branch out for everyone.
 */
export const CODE_VERSION_PANEL: WorkbenchPanelConfig<
	GitVersionParams,
	number
> = {
	...GIT_VERSION_PANEL,
	content: CodeVersionPanel,
};
