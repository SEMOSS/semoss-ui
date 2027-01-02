import {
	Bookmark,
	BookmarkCheck,
	Copy,
	Info,
	LockKeyhole,
	LockKeyholeOpen,
	Trash2,
} from "lucide-react";
import { AppCatalogAvatar, type Project } from "@semoss/shared";
import { Button } from "@semoss/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { CatalogGridItem } from "@/features/catalog/catalog-grid-item";
import { ExternalAgentBadge } from "@/features/external-agent/external-agent-badge";
import { normalizeTagArray } from "@/utility/tags";

export interface ProjectGridItemProps {
	/** Display style - list row or grid card */
	variant: "LIST" | "CARD";
	/** Path to navigate to */
	path: string;
	/** The project data to display */
	project: Project;
	/** Whether this project is favorited */
	isFavorited: boolean;
	/** Show the favorite/bookmark button */
	showFavorite: boolean;
	/** Show the global toggle button (e.g., in admin mode) */
	showGlobal: boolean;
	/** Show the ability to clone */
	showClone: boolean;
	/** Override whether the user can delete (defaults to owner permission check) */
	showDelete: boolean;
	/** Show the info button */
	showInfo?: boolean;
	/** Callback when favorite/bookmark is toggled (required if showFavorite is true) */
	onFavorite: (project: Project) => void;
	/** Callback when info button is clicked */
	onInfo: (project: Project) => void;
	/** Callback when global toggle is clicked */
	onGlobal: (project: Project) => void;
	/** Callback when delete is requested */
	onDelete: (project: Project) => void;
	/** Callback when clone is requested */
	onClone: (project: Project) => void;
}

/**
 * Unified project card component for catalog views.
 * Renders as either a row card or grid card based on gridStyle.
 */
export const ProjectGridItem: React.FC<ProjectGridItemProps> = ({
	path,
	project,
	variant,
	isFavorited = false,
	showFavorite = true,
	showGlobal = true,
	showClone = true,
	showDelete = true,
	showInfo = true,
	onInfo,
	onFavorite,
	onGlobal,
	onDelete,
	onClone,
}) => {
	const displayName = project.project_display_name || project.project_name;
	const projectTags = normalizeTagArray(project.tag);

	const menuItems: {
		icon: React.ReactNode;
		label: string;
		onClick: () => void;
	}[] = [];
	if (showClone) {
		menuItems.push({
			icon: <Copy />,
			label: "Clone",
			onClick: () => onClone(project),
		});
	}
	if (showDelete) {
		menuItems.push({
			icon: <Trash2 className="text-destructive" />,
			label: "Delete",
			onClick: () => onDelete(project),
		});
	}

	const actions = (
		<>
			{showInfo && (
				<Tooltip>
					<TooltipTrigger
						render={
							<Button
								aria-label={"Open Details in a New Tab"}
								variant="ghost"
								size="icon-sm"
								onClick={(e) => {
									e.preventDefault();
									e.stopPropagation();
									onInfo(project);
								}}
							/>
						}
					>
						<Info className="size-4" />
					</TooltipTrigger>
					<TooltipContent>Open Details in a New Tab</TooltipContent>
				</Tooltip>
			)}
			{typeof project.project_global === "boolean" && showGlobal && (
				<Tooltip>
					<TooltipTrigger
						render={
							<span
								className="inline-flex"
								tabIndex={
									project.user_permission !== 1
										? 0
										: undefined
								}
							/>
						}
					>
						<Button
							aria-label={
								project.project_global ? "Global" : "Private"
							}
							variant="ghost"
							size="icon-sm"
							onClick={(e) => {
								e.preventDefault();
								e.stopPropagation();
								if (project.user_permission === 1) {
									onGlobal(project);
								}
							}}
							disabled={project.user_permission !== 1}
						>
							{project.project_global ? (
								<LockKeyholeOpen className="text-muted-foreground size-4" />
							) : (
								<LockKeyhole className="text-muted-foreground size-4" />
							)}
						</Button>
					</TooltipTrigger>
					<TooltipContent>
						{project.user_permission !== 1
							? "Only an owner can change visibility"
							: project.project_global
								? "Global"
								: "Private"}
					</TooltipContent>
				</Tooltip>
			)}
			{showFavorite && onFavorite && (
				<Tooltip>
					<TooltipTrigger
						render={
							<Button
								aria-label={
									isFavorited
										? `Unbookmark ${displayName}`
										: `Bookmark ${displayName}`
								}
								variant="ghost"
								size="icon-sm"
								onClick={(e) => {
									e.preventDefault();
									e.stopPropagation();
									onFavorite(project);
								}}
							/>
						}
					>
						{isFavorited ? (
							<BookmarkCheck className="text-primary size-4" />
						) : (
							<Bookmark className="size-4" />
						)}
					</TooltipTrigger>
					<TooltipContent
						sideOffset={4}
						className="max-w-xs break-words"
					>
						{isFavorited
							? `Unbookmark ${displayName}`
							: `Bookmark ${displayName}`}
					</TooltipContent>
				</Tooltip>
			)}
		</>
	);

	const icon = (
		<AppCatalogAvatar
			projectId={project.project_id}
			name={displayName || project.project_id}
			className="size-10 rounded-lg text-sm"
		/>
	);

	return (
		<CatalogGridItem
			variant={variant}
			path={path}
			name={displayName}
			badge={project.external_agent ? <ExternalAgentBadge /> : undefined}
			description={project.description || ""}
			id={project.project_id}
			icon={icon}
			tags={projectTags}
			dateCreated={project.project_date_created || ""}
			dateLastEdited={project.project_date_last_edited || ""}
			actions={actions}
			menuItems={menuItems}
		/>
	);
};
