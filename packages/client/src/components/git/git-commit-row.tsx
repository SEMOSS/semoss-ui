import { ChevronRightIcon, FileIcon, RotateCcwIcon } from "lucide-react";
import { useState } from "react";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "@semoss/ui/collapsible";
import {
	ContextMenu,
	ContextMenuContent,
	ContextMenuItem,
	ContextMenuTrigger,
} from "@semoss/ui/context-menu";
import { Skeleton } from "@semoss/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { Muted } from "@semoss/ui/typography";
import { formatLocalDateTime } from "@semoss/utility/date";
import type { GitCommit, GitCommitFile } from "./git.types";
import { GitRestoreDialog } from "./git-restore-dialog";

/** Loading state for Git data rendered by standalone components. */
export type GitDataStatus = "INITIAL" | "LOADING" | "SUCCESS" | "ERROR";

/** Props for one expandable commit history row. */
interface GitCommitRowProps {
	/** Commit metadata to display. */
	commit: GitCommit;
	/** Files changed by the commit. */
	files?: GitCommitFile[];
	/** Current state of the changed-files request. */
	filesStatus: GitDataStatus;
	/** Whether the commit details are expanded. */
	open: boolean;
	/** Update the expanded state. */
	onOpenChange: (open: boolean) => void;
	/** Open the diff for a changed file. */
	onOpenDiff: (file: GitCommitFile) => void;
	/** Restore the repository to this commit snapshot. */
	onRestore?: () => Promise<void>;
	/** Notify the adapter after a successful restore. */
	onRestored?: () => void;
}

/** Render an expandable Git commit and its changed files. */
export const GitCommitRow = ({
	commit,
	files,
	filesStatus,
	open,
	onOpenChange,
	onOpenDiff,
	onRestore,
	onRestored,
}: GitCommitRowProps) => {
	const [isRestoreOpen, setIsRestoreOpen] = useState(false);
	const subject = commit.commitMessage.split("\n")[0] || "Untitled commit";
	const trigger = (
		<CollapsibleTrigger
			render={
				<button
					type="button"
					aria-label={`${subject}, committed by ${commit.author.userId} on ${formatLocalDateTime(commit.date)}`}
					className="group hover:bg-accent focus-visible:ring-ring flex w-full items-start gap-2 px-3 py-2 text-left focus-visible:ring-2 focus-visible:outline-none"
				/>
			}
		>
			<ChevronRightIcon
				className="text-muted-foreground mt-0.5 size-4 shrink-0 transition-transform group-data-open:rotate-90"
				aria-hidden="true"
			/>
			<span className="min-w-0 flex-1">
				<span
					className="block truncate text-sm font-medium"
					title={subject}
				>
					{subject}
				</span>
				<span className="text-muted-foreground block truncate text-xs">
					{commit.author.userId} · {formatLocalDateTime(commit.date)}
				</span>
				{commit.refs && commit.refs.length > 0 ? (
					<span className="mt-1 flex flex-wrap gap-1">
						{commit.refs.map((ref) => (
							<Badge
								key={`${ref.type}-${ref.name}`}
								variant="outline"
								className="max-w-full truncate"
								title={ref.name}
							>
								{ref.name}
							</Badge>
						))}
					</span>
				) : null}
			</span>
			<span className="text-muted-foreground font-mono text-xs">
				{commit.commitId.slice(0, 7)}
			</span>
		</CollapsibleTrigger>
	);

	return (
		<>
			<Collapsible open={open} onOpenChange={onOpenChange}>
				<div className="group/commit-row flex items-center">
					{onRestore ? (
						<ContextMenu>
							<ContextMenuTrigger
								render={<div className="min-w-0 flex-1" />}
							>
								{trigger}
							</ContextMenuTrigger>
							<ContextMenuContent>
								<ContextMenuItem
									onClick={() => setIsRestoreOpen(true)}
								>
									<RotateCcwIcon aria-hidden="true" />
									Restore
								</ContextMenuItem>
							</ContextMenuContent>
						</ContextMenu>
					) : (
						<div className="min-w-0 flex-1">{trigger}</div>
					)}
					{onRestore ? (
						<Tooltip>
							<TooltipTrigger
								render={
									<Button
										type="button"
										variant="ghost"
										size="icon-sm"
										aria-label={`Restore to ${subject}`}
										onClick={() => setIsRestoreOpen(true)}
										className="text-muted-foreground hover:text-foreground mr-2 hidden group-hover/commit-row:inline-flex"
									/>
								}
							>
								<RotateCcwIcon aria-hidden="true" />
							</TooltipTrigger>
							<TooltipContent>Restore</TooltipContent>
						</Tooltip>
					) : null}
				</div>
				<CollapsibleContent className="p-2">
					<div className="border-border rounded-sm border">
						{filesStatus === "INITIAL" ||
						filesStatus === "LOADING" ? (
							<output
								className="flex flex-col gap-2 px-5 py-2"
								aria-live="polite"
							>
								<span className="sr-only text-xs">
									Loading changed files
								</span>
								<Skeleton className="h-6 w-full" />
								<Skeleton className="h-6 w-3/4" />
							</output>
						) : null}
						{filesStatus === "ERROR" ? (
							<Muted
								className="block px-5 py-2 text-xs"
								role="alert"
							>
								Unable to load changed files.
							</Muted>
						) : null}
						{filesStatus === "SUCCESS" && files?.length === 0 ? (
							<Muted className="block px-5 py-2 text-xs">
								No changed files.
							</Muted>
						) : null}
						{files?.length ? (
							<ul aria-label={`Files changed by ${subject}`}>
								{files.map((file) => (
									<li
										key={`${file.changeType}-${file.fileName}`}
									>
										<button
											type="button"
											className="hover:bg-accent focus-visible:ring-ring flex w-full items-center gap-2 px-5 py-1 text-left focus-visible:ring-2 focus-visible:outline-none"
											onClick={() => onOpenDiff(file)}
										>
											<FileIcon
												className="text-muted-foreground size-3"
												aria-hidden="true"
											/>
											<span
												className="min-w-0 flex-1 truncate font-mono text-xs"
												title={file.fileName}
											>
												{file.fileName}
											</span>
											<span className="text-muted-foreground text-xs">
												{file.changeType}
											</span>
										</button>
									</li>
								))}
							</ul>
						) : null}
					</div>
				</CollapsibleContent>
			</Collapsible>
			{onRestore ? (
				<GitRestoreDialog
					commit={commit}
					open={isRestoreOpen}
					onOpenChange={setIsRestoreOpen}
					onRestore={onRestore}
					onRestored={onRestored}
				/>
			) : null}
		</>
	);
};
