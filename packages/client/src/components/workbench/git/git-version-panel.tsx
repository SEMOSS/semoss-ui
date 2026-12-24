import { GitBranchIcon } from "lucide-react";
import type { FC } from "react";
import { useEffect } from "react";
import { useAccess } from "@semoss/panels";
import { useIteratorPixel } from "@semoss/sdk/react";
import type {
	WorkbenchPanelConfig,
	WorkbenchPanelProps,
} from "@semoss/workbench";
import {
	useWorkbenchControl,
	useWorkbenchPanel,
	WorkbenchPanelError,
	WorkbenchPanelLoading,
} from "@semoss/workbench";
import type { GitCommit, GitDataStatus } from "@/components/git";
import { GitHistory } from "@/components/git";
import { GitCommitRowAdapter } from "./git-commit-row";
import { gitResourceArgument } from "./git-panel.types";
import {
	GitVersionControl,
	type GitVersionParams,
} from "./git-version-control";

const PAGE_SIZE = 20;

interface GitVersionPanelContentProps extends WorkbenchPanelProps {
	/** The branch control drawn in the panel's chrome. */
	control: FC<WorkbenchPanelProps>;
}

/** Connect scoped commit history and panel refresh state to shared Git UI. */
export const GitVersionPanelContent = ({
	id,
	control,
}: GitVersionPanelContentProps) => {
	const { config, value } = useWorkbenchPanel<GitVersionParams, number>(id);

	const access = useAccess(config.type, config.id);
	const prefix = config.type === "ENGINE" ? "Engine" : "Project";
	const resource = gitResourceArgument(config);
	const history = useIteratorPixel<GitCommit[], GitCommit>(
		(limit, offset) =>
			access.status === "ready"
				? `${prefix}CommitDetails(${resource}, limit=["${limit}"], offset=["${offset}"]);`
				: "",
		(response) => (response.length < PAGE_SIZE ? -1 : Infinity),
		(response) => response,
		{ limit: PAGE_SIZE },
		[config.id, config.type, config.branch, access.status],
	);
	const historyStatus: GitDataStatus = history.isError
		? history.data.length === 0
			? "ERROR"
			: "SUCCESS"
		: history.isLoading
			? history.data.length === 0
				? "LOADING"
				: "SUCCESS"
			: history.totalCount === 0
				? "INITIAL"
				: "SUCCESS";

	useWorkbenchControl(id, control);

	useEffect(() => {
		if (value === undefined) return;
		history.reset();
	}, [history.reset, value]);

	if (access.status === "loading") {
		return <WorkbenchPanelLoading label="Loading resource access" />;
	}

	if (access.status === "error") {
		return (
			<WorkbenchPanelError
				message={access.error}
				onRetry={() => void access.refresh()}
			/>
		);
	}

	return (
		<div className="relative size-full">
			<GitHistory
				commits={history.data}
				status={historyStatus}
				onRetry={history.reset}
				hasMore={history.hasMore}
				isLoadingMore={history.isLoading && history.data.length > 0}
				loadMoreError={history.isError && history.data.length > 0}
				onLoadMore={history.isError ? history.reset : history.next}
				renderCommit={(commit) => (
					<GitCommitRowAdapter
						key={commit.commitId}
						type={config.type}
						id={config.id}
						branch={config.branch}
						canRestore={!access.readOnly}
						commit={commit}
						onRestored={history.reset}
					/>
				)}
			/>
		</div>
	);
};

/** Version history whose control checks branches out in place. */
const GitVersionPanel = ({ id }: WorkbenchPanelProps) => (
	<GitVersionPanelContent id={id} control={GitVersionControl} />
);

/** Scope-aware version history blueprint shared by project and engine workbenches. */
export const GIT_VERSION_PANEL: WorkbenchPanelConfig<GitVersionParams, number> =
	{
		name: "Version Control",
		helpText: "Version Control",
		icon: ({ className }) => <GitBranchIcon className={className} />,
		canClose: false,
		canRename: false,
		canSplitTab: true,
		mount: "keepAlive",
		matches: (a, b) => a.type === b.type && a.id === b.id,
		content: GitVersionPanel,
	};
