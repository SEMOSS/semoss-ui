import { ArrowDownIcon, ArrowUpIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { useInsight } from "@semoss/sdk/react";
import { Button } from "@semoss/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import { Spinner } from "@semoss/ui/spinner";
import { toast } from "@semoss/ui/toast";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { getErrorMessage } from "@semoss/utility/error";
import {
	type ProjectRemote,
	type ProjectRemoteResult,
	pullProjectBranch,
	pushProjectBranch,
} from "@/api/git";
import { getJavaCompileError } from "../java-compile-error";

interface CodeRemoteControlProps {
	/** The project's id, with the branch when it is not the default. */
	space: string;
	/** How the branch compares with the server. */
	remote: ProjectRemote | undefined;
	/** The open branch's name. */
	branch: string;
	/** The branch has new commits or other files. */
	onChanged: () => void;
	/** Nothing changed here, but the server may have. */
	onRefresh: () => void;
	buttonClassName?: string;
}

/**
 * Send the open branch to the app's Git server and bring its commits back. Shows
 * nothing for an app that has no server.
 */
export const CodeRemoteControl = ({
	space,
	remote,
	branch,
	onChanged,
	onRefresh,
	buttonClassName,
}: CodeRemoteControlProps) => {
	const { t } = useTranslation("appBranches");
	const { insightId } = useInsight();
	const [running, setRunning] = useState<"push" | "pull" | null>(null);
	const [conflicts, setConflicts] = useState<string[]>([]);

	// one folder of a shared repository only updates when that repository does
	if (!remote?.linked || remote.subdir) {
		return null;
	}
	const { name, ahead = 0, behind = 0, error } = remote;

	/** Run one direction and tell what came of it. */
	const run = async (
		direction: "push" | "pull",
		work: () => Promise<ProjectRemoteResult>,
	) => {
		setRunning(direction);
		try {
			const result = await work();
			if (result.conflicts?.length) {
				setConflicts(result.conflicts);
				return;
			}
			setConflicts([]);
			toast.add({
				type: "success",
				title: result.changed
					? t(`remote.${direction}ed`, { branch, name })
					: t("remote.upToDate", { branch }),
				description: result.savedBranch
					? t("remote.saved", { branch: result.savedBranch })
					: undefined,
			});
			if (result.compileErrors) {
				toast.add({
					type: "warning",
					title: t("compileFailed"),
					description: getJavaCompileError(result.compileErrors),
				});
			}
			onChanged();
		} catch (failure) {
			console.error(failure);
			onRefresh();
			toast.add({
				type: "error",
				title: getErrorMessage(failure, t(`remote.${direction}Failed`)),
			});
		} finally {
			setRunning(null);
		}
	};

	const buttons = [
		{
			direction: "pull" as const,
			Icon: ArrowDownIcon,
			count: behind,
			work: () => pullProjectBranch(insightId, space),
		},
		{
			direction: "push" as const,
			Icon: ArrowUpIcon,
			count: ahead,
			work: () => pushProjectBranch(insightId, space),
		},
	];

	return (
		<>
			{buttons.map(({ direction, Icon, count, work }) => (
				<Tooltip key={direction}>
					<TooltipTrigger
						render={
							<Button
								variant="ghost"
								size="sm"
								className={buttonClassName}
								disabled={running !== null}
								aria-label={t(`remote.${direction}Label`, {
									branch,
									name,
									count,
								})}
								onClick={() => void run(direction, work)}
							/>
						}
					>
						{running === direction ? (
							<Spinner className="size-3.5" />
						) : (
							<Icon aria-hidden className="size-3.5" />
						)}
						{count > 0 ? (
							<span className="tabular-nums">{count}</span>
						) : null}
					</TooltipTrigger>
					<TooltipContent>
						{error ??
							t(`remote.${direction}Label`, {
								branch,
								name,
								count,
							})}
					</TooltipContent>
				</Tooltip>
			))}
			<Dialog
				open={conflicts.length > 0}
				onOpenChange={(open) =>
					!open && running === null && setConflicts([])
				}
			>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>{t("remote.conflict.title")}</DialogTitle>
						<DialogDescription>
							{t("remote.conflict.description", { branch })}
						</DialogDescription>
					</DialogHeader>
					<ul className="max-h-48 overflow-auto text-sm">
						{conflicts.map((file) => (
							<li key={file} className="break-all">
								{file}
							</li>
						))}
					</ul>
					<DialogFooter>
						<Button
							type="button"
							variant="outline"
							disabled={running !== null}
							onClick={() => setConflicts([])}
						>
							{t("remote.conflict.keep")}
						</Button>
						<Button
							type="button"
							disabled={running !== null}
							onClick={() =>
								void run("pull", () =>
									pullProjectBranch(insightId, space, true),
								)
							}
						>
							{running ? <Spinner className="size-4" /> : null}
							{t("remote.conflict.useServer")}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</>
	);
};
