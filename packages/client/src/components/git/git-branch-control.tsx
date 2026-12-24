import {
	ChevronsUpDownIcon,
	GitBranchIcon,
	GitBranchPlusIcon,
	GitMergeIcon,
	RefreshCwIcon,
	StarIcon,
	Trash2Icon,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import {
	Command,
	CommandGroup,
	CommandInput,
	CommandItem,
	CommandList,
	CommandSeparator,
} from "@semoss/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@semoss/ui/popover";
import { Spinner } from "@semoss/ui/spinner";
import { toast } from "@semoss/ui/toast";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { cn } from "@semoss/ui/utils";
import type { GitBranches, GitStatus } from "./git.types";
import type { GitDataStatus } from "./git-commit-row";
import { GitCreateBranchDialog } from "./git-create-branch-dialog";

/** Props for selecting and refreshing repository branches. */
interface GitBranchControlProps {
	/** Current repository status. */
	status?: GitStatus;
	/** Available repository branches. */
	branches?: GitBranches;
	/** Current state of the branches request. */
	branchesStatus: GitDataStatus;
	/**
	 * The branch being worked on, for a resource that can work on one without
	 * checking it out. The checked-out branch is then marked as the default.
	 */
	openBranch?: string;
	/** Make the open branch the default one. Leave out when it cannot be. */
	onSetDefault?: () => void;
	/** Merge the open branch into the default one. Leave out when it cannot be. */
	onMerge?: () => void;
	/** Delete the open branch. Leave out when it cannot be. */
	onDelete?: () => void;
	/** Where a new branch starts from, when it is not checked out. */
	createDescription?: string;
	/** Whether repository status is currently refreshing. */
	isRefreshing: boolean;
	/** Whether branch mutations are disabled for this resource. */
	readOnly?: boolean;
	/** Accessible scope name for the control. */
	label: string;
	/** Notify the adapter when branch choices open or close. */
	onOpenChange: (open: boolean) => void;
	/** Check out an existing branch. */
	onSwitch: (branch: string) => Promise<void>;
	/** Create and check out a branch from HEAD. */
	onCreate: (branch: string) => Promise<void>;
	/** Refresh repository status and consumers. */
	onRefresh: () => void;
	/** Optional host-specific trigger styling. */
	triggerClassName?: string;
	/** Optional host-specific refresh-button styling. */
	refreshClassName?: string;
	/** Optional host-specific refresh-icon styling. */
	refreshIconClassName?: string;
}

/** Select, create, and refresh Git branches. */
export const GitBranchControl = ({
	status,
	branches,
	branchesStatus,
	openBranch,
	onSetDefault,
	onMerge,
	onDelete,
	createDescription,
	isRefreshing,
	readOnly = false,
	label,
	onOpenChange,
	onSwitch,
	onCreate,
	onRefresh,
	triggerClassName,
	refreshClassName,
	refreshIconClassName,
}: GitBranchControlProps) => {
	const { t } = useTranslation("appBranches");
	const [isOpen, setIsOpen] = useState(false);
	const [isCreateOpen, setIsCreateOpen] = useState(false);
	const [isSwitching, setIsSwitching] = useState(false);
	const [search, setSearch] = useState("");
	const availableBranches =
		branches?.branches.filter((branch) =>
			openBranch ? branch.name !== openBranch : !branch.current,
		) ?? [];
	const normalizedSearch = search.trim().toLocaleLowerCase();
	const filteredBranches = availableBranches.filter((branch) =>
		branch.name.toLocaleLowerCase().includes(normalizedSearch),
	);
	const branchLabel =
		openBranch ??
		(status?.detached ? "Detached HEAD" : status?.branch || "");

	/** Check out a branch and refresh repository consumers after success. */
	const switchBranch = async (branch: string) => {
		setIsOpen(false);
		setSearch("");
		setIsSwitching(true);
		try {
			await onSwitch(branch);
			onRefresh();
			toast.add({ type: "success", title: `Switched to ${branch}` });
		} catch (error) {
			console.error(error);
			toast.add({ type: "error", title: "Failed to switch branch" });
		} finally {
			setIsSwitching(false);
		}
	};

	/** Close the create dialog and refresh after a branch is created. */
	const handleCreateSubmit = (branch?: string) => {
		setIsCreateOpen(false);
		if (branch) {
			onRefresh();
		}
	};

	/** Synchronize popover state with the data-loading adapter. */
	const handleOpenChange = (open: boolean) => {
		setIsOpen(open);
		onOpenChange(open);
		if (!open) {
			setSearch("");
		}
	};

	// keep the branch list hidden until a refresh finishes
	useEffect(() => {
		if (!isRefreshing) {
			return;
		}
		setIsOpen(false);
		onOpenChange(false);
		setSearch("");
	}, [isRefreshing, onOpenChange]);

	/** Move focus from branch selection into the create-branch workflow. */
	const openCreateBranch = () => {
		handleOpenChange(false);
		setIsCreateOpen(true);
	};

	/** Hand over from the menu to the host's confirmation. */
	const handOver = (open: () => void) => {
		handleOpenChange(false);
		open();
	};

	const refreshLabel = `Refresh ${label.toLocaleLowerCase()}`;

	return (
		<>
			<Popover open={isOpen} onOpenChange={handleOpenChange}>
				<PopoverTrigger
					render={
						<Button
							variant="ghost"
							size="sm"
							disabled={readOnly || isSwitching || isRefreshing}
							className={cn(
								"border-input max-w-56 min-w-0 justify-between rounded-md border",
								triggerClassName,
							)}
							aria-label={`${label}: ${branchLabel}`}
							aria-expanded={isOpen}
						/>
					}
				>
					<GitBranchIcon aria-hidden className="size-3.5" />
					<span className="min-w-0 truncate">{branchLabel}</span>
					{isSwitching ? (
						<Spinner className="size-3.5" />
					) : (
						<ChevronsUpDownIcon
							aria-hidden
							className="size-3.5 opacity-60"
						/>
					)}
				</PopoverTrigger>
				<PopoverContent className="w-72 p-0" align="end">
					<Command shouldFilter={false}>
						<CommandInput
							placeholder="Search branches..."
							value={search}
							onValueChange={setSearch}
						/>
						<CommandList>
							{branchesStatus === "INITIAL" ||
							branchesStatus === "LOADING" ? (
								<CommandItem disabled>
									<Spinner className="size-3.5" />
									Loading branches
								</CommandItem>
							) : null}
							{branchesStatus === "ERROR" ? (
								<CommandItem disabled>
									Unable to load branches
								</CommandItem>
							) : null}
							{branchesStatus === "SUCCESS" &&
							filteredBranches.length === 0 ? (
								<CommandItem disabled>
									{availableBranches.length === 0
										? "No other branches."
										: "No matching branches."}
								</CommandItem>
							) : null}
							{filteredBranches.map((branch) => (
								<CommandItem
									key={branch.fullName}
									value={branch.name}
									onSelect={() =>
										void switchBranch(branch.name)
									}
								>
									{branch.name}
									{branch.remote ? " (remote)" : ""}
									{openBranch && branch.current ? (
										<Badge
											variant="secondary"
											className="ms-auto"
										>
											{t("defaultBadge")}
										</Badge>
									) : null}
								</CommandItem>
							))}
							<CommandSeparator />
							<CommandGroup>
								<CommandItem onSelect={openCreateBranch}>
									<GitBranchPlusIcon aria-hidden />
									New branch...
								</CommandItem>
								{onMerge ? (
									<CommandItem
										onSelect={() => handOver(onMerge)}
									>
										<GitMergeIcon aria-hidden />
										{t("merge.menu", {
											into: status?.branch,
										})}
									</CommandItem>
								) : null}
								{onSetDefault ? (
									<CommandItem
										onSelect={() => handOver(onSetDefault)}
									>
										<StarIcon aria-hidden />
										{t("setDefault.action")}
									</CommandItem>
								) : null}
								{onDelete ? (
									<CommandItem
										onSelect={() => handOver(onDelete)}
									>
										<Trash2Icon aria-hidden />
										{t("delete.menu")}
									</CommandItem>
								) : null}
							</CommandGroup>
						</CommandList>
					</Command>
				</PopoverContent>
			</Popover>
			<Tooltip>
				<TooltipTrigger
					render={
						<span
							className="inline-flex"
							tabIndex={isRefreshing ? 0 : undefined}
						/>
					}
				>
					<Button
						variant="ghost"
						size="icon-sm"
						onClick={onRefresh}
						disabled={isRefreshing}
						aria-label={refreshLabel}
						className={cn(
							"text-muted-foreground flex-none",
							refreshClassName,
						)}
					>
						{isRefreshing ? (
							<Spinner
								aria-hidden
								className={refreshIconClassName}
							/>
						) : (
							<RefreshCwIcon
								aria-hidden
								className={refreshIconClassName}
							/>
						)}
					</Button>
				</TooltipTrigger>
				<TooltipContent>
					{isRefreshing ? "Refreshing branches…" : refreshLabel}
				</TooltipContent>
			</Tooltip>
			{readOnly ? null : (
				<GitCreateBranchDialog
					open={isCreateOpen}
					description={createDescription}
					onCreate={onCreate}
					onSubmit={handleCreateSubmit}
				/>
			)}
		</>
	);
};
