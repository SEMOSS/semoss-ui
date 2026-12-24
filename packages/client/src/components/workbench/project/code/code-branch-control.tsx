import type { FC } from "react";
import { useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { FILE_PANEL_EVENTS, useAccess } from "@semoss/panels";
import { useInsight, usePixel } from "@semoss/sdk/react";
import { toast } from "@semoss/ui/toast";
import type { WorkbenchPanelProps } from "@semoss/workbench";
import {
	useWorkbench,
	useWorkbenchPanel,
	WORKBENCH_STYLES,
} from "@semoss/workbench";
import {
	createProjectBranch,
	deleteProjectBranch,
	mergeProjectBranch,
	type ProjectRemote,
	setDefaultProjectBranch,
} from "@/api/git";
import type { GitBranches, GitStatus } from "@/components/git";
import { GitBranchControl } from "@/components/git";
import {
	type GitPanelScopeParams,
	gitFileScope,
	gitResourceArgument,
	gitResourceId,
} from "../../git/git-panel.types";
import { getJavaCompileError } from "../java-compile-error";
import { CodeRemoteControl } from "./code-remote-control";
import { DeleteBranchDialog } from "./delete-branch-dialog";
import { MergeBranchDialog } from "./merge-branch-dialog";
import { SetDefaultBranchDialog } from "./set-default-branch-dialog";
import { useCodeBranch } from "./use-code-branch";

/**
 * Choose the branch the code workbench works on. Opening a branch shows its own
 * files and never changes the app; an author changes the default separately.
 */
export const CodeBranchControl: FC<WorkbenchPanelProps> = ({ id }) => {
	const { t } = useTranslation("appBranches");
	const { config, setValue } = useWorkbenchPanel<GitPanelScopeParams, number>(
		id,
	);
	const insight = useInsight();
	const emit = useWorkbench((state) => state.events.actions.emit);
	const { branch, openBranch } = useCodeBranch();
	const [isMenuOpen, setIsMenuOpen] = useState(false);
	const [dialog, setDialog] = useState<"default" | "merge" | "delete">();
	const closeDialog = () => setDialog(undefined);

	const access = useAccess("PROJECT", config.id);
	const readOnly = access.status !== "ready" || access.readOnly;
	const isOwner = access.status === "ready" && access.permission === "OWNER";
	// the project itself, whose checked-out branch is the default one
	const project = { type: "PROJECT" as const, id: config.id };
	const resource = gitResourceArgument(project);
	const status = usePixel<GitStatus>(
		access.status === "ready" ? `ProjectGitStatus(${resource});` : "",
	);
	const branches = usePixel<GitBranches>(
		access.status === "ready" && isMenuOpen
			? `ProjectGitBranches(${resource});`
			: "",
	);
	const defaultBranch = status.data?.branch ?? undefined;
	const openSpace = gitResourceId({ ...project, branch });
	const remote = usePixel<ProjectRemote>(
		readOnly
			? ""
			: `ProjectGitRemote(project=[${JSON.stringify(openSpace)}]);`,
	);

	const refresh = () => {
		status.refresh();
		if (!readOnly) {
			remote.refresh();
		}
		setValue((revision = 0) => revision + 1);
	};

	/** Open a branch, first making a local one for a branch on the remote. */
	const switchBranch = async (name: string) => {
		const all = branches.data?.branches ?? [];
		let local = name;
		if (all.some((item) => item.remote && item.name === name)) {
			local = name.slice(name.indexOf("/") + 1);
			if (!all.some((item) => !item.remote && item.name === local)) {
				await createProjectBranch(
					insight.insightId,
					config.id,
					local,
					name,
				);
			}
		}
		openBranch(local === defaultBranch ? undefined : local);
	};

	const createBranch = async (name: string) => {
		await createProjectBranch(insight.insightId, config.id, name, branch);
		openBranch(name);
	};

	/** Open the default branch after its files changed. */
	const showDefault = (compileErrors?: string) => {
		openBranch(undefined);
		emit(FILE_PANEL_EVENTS.FILES_CHANGED, { scope: gitFileScope(project) });
		refresh();
		if (compileErrors) {
			toast.add({
				type: "warning",
				title: t("compileFailed"),
				description: getJavaCompileError(compileErrors),
			});
		}
	};

	const setDefault = async (name: string) => {
		const { compileErrors } = await setDefaultProjectBranch(
			insight.insightId,
			config.id,
			name,
		);
		showDefault(compileErrors);
	};

	const mergeBranch = async (name: string, useBranch: boolean) => {
		const result = await mergeProjectBranch(
			insight.insightId,
			config.id,
			name,
			useBranch,
		);
		if (result.success) {
			showDefault(result.compileErrors);
		}
		return result;
	};

	const deleteBranch = async (name: string, force: boolean) => {
		const result = await deleteProjectBranch(
			insight.insightId,
			config.id,
			name,
			force,
		);
		if (result.success) {
			openBranch(undefined);
			refresh();
		}
		return result;
	};

	/** Re-read the open branch after the server's commits came in. */
	const handleRemoteChanged = () => {
		emit(FILE_PANEL_EVENTS.FILES_CHANGED, {
			scope: gitFileScope({ ...project, branch }),
		});
		refresh();
	};
	const openName = branch ?? defaultBranch;

	return (
		<>
			{!readOnly && openName ? (
				<CodeRemoteControl
					key={openSpace}
					space={openSpace}
					remote={remote.data ?? undefined}
					onRefresh={() => remote.refresh()}
					branch={openName}
					onChanged={handleRemoteChanged}
					buttonClassName={WORKBENCH_STYLES.chromeSelect}
				/>
			) : null}
			<GitBranchControl
				status={status.data}
				branches={branches.data}
				branchesStatus={branches.status}
				openBranch={branch ?? defaultBranch}
				isRefreshing={status.status === "LOADING"}
				label={t("label")}
				readOnly={readOnly}
				createDescription={t("createDescription", {
					branch: branch ?? defaultBranch,
				})}
				onOpenChange={setIsMenuOpen}
				onSwitch={switchBranch}
				onCreate={createBranch}
				onSetDefault={
					branch && isOwner ? () => setDialog("default") : undefined
				}
				onMerge={
					// an app with a Git server merges there
					branch && !readOnly && remote.data?.linked === false
						? () => setDialog("merge")
						: undefined
				}
				onDelete={
					branch && !readOnly ? () => setDialog("delete") : undefined
				}
				onRefresh={refresh}
				triggerClassName={WORKBENCH_STYLES.chromeSelect}
				refreshClassName={WORKBENCH_STYLES.chromeButton}
				refreshIconClassName={WORKBENCH_STYLES.chromeIcon}
			/>
			{branch ? (
				<>
					<SetDefaultBranchDialog
						branch={branch}
						open={dialog === "default"}
						onOpenChange={closeDialog}
						onConfirm={() => setDefault(branch)}
					/>
					<MergeBranchDialog
						branch={branch}
						into={defaultBranch ?? ""}
						open={dialog === "merge"}
						onOpenChange={closeDialog}
						onMerge={(useBranch) => mergeBranch(branch, useBranch)}
					/>
					<DeleteBranchDialog
						branch={branch}
						open={dialog === "delete"}
						onOpenChange={closeDialog}
						onDelete={(force) => deleteBranch(branch, force)}
					/>
				</>
			) : null}
		</>
	);
};
