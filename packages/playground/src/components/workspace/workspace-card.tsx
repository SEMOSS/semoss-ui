import { PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { observer } from "mobx-react-lite";
import { useState } from "react";
import { useNavigate } from "react-router";
import { useTranslation } from "@semoss/i18n";
import { AppCatalogAvatar } from "@semoss/shared";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardFooter,
	CardTitle,
} from "@semoss/ui/card";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { parseTimestampWithUtcDefault } from "@semoss/utility/date";
import type { Workspace } from "@/types";

interface WorkspaceCardProps {
	workspace: Pick<Workspace, "workspace_id" | "name" | "description">;
	onDeleteClick: () => void;
	/**
	 * The viewing user's permission on this workspace. Gates the Edit
	 * (EDIT/OWNER) and Delete (OWNER) buttons. A badge in the metadata row
	 * names the role only when it is not OWNER, since owning is the default
	 * and a label on every owned agent is noise. When omitted, both icons
	 * render (backward compatible) and no badge is shown.
	 */
	permission?: "OWNER" | "EDIT" | "READ_ONLY";
	/**
	 * ISO date string for when the workspace was created. When provided,
	 * shown as a relative time in the metadata row.
	 */
	dateCreated?: string;
}

/**
 * Renders a card representing a workspace
 *
 * @component
 */
export const WorkspaceCard = observer(
	({
		workspace,
		onDeleteClick,
		permission,
		dateCreated,
	}: WorkspaceCardProps) => {
		// When permission is undefined, render both icons (backward compatible).
		// When provided, gate per role.
		const canEdit =
			permission === undefined ||
			permission === "OWNER" ||
			permission === "EDIT";
		const canDelete = permission === undefined || permission === "OWNER";
		/**
		 * Library Hooks
		 */
		const navigate = useNavigate();
		const { t } = useTranslation(["workspace", "common"]);

		const [deleteModal, setDeleteModal] = useState(false);

		const permissionLabel =
			permission === "EDIT"
				? t("workspace:members.editor")
				: permission === "READ_ONLY"
					? t("workspace:members.readOnly")
					: null;

		const createdLabel = (() => {
			if (!dateCreated) return null;
			const d = parseTimestampWithUtcDefault(dateCreated);
			if (!d.isValid()) return null;
			return t("workspace:card.createdAgo", { when: d.fromNow() });
		})();

		const hasMetadata = !!permissionLabel || !!createdLabel;

		return (
			<>
				<Card
					className="h-full cursor-pointer"
					onClick={() => {
						navigate(`/agent/${workspace.workspace_id}`);
					}}
				>
					<CardContent>
						<div className="flex min-w-0 items-center gap-3">
							<AppCatalogAvatar
								projectId={workspace.workspace_id}
								name={workspace.name}
								className="size-9 shrink-0 rounded-md text-base"
							/>
							<CardTitle className="line-clamp-2 min-w-0 flex-1">
								{workspace.name}
							</CardTitle>
						</div>
						{workspace.description && (
							<CardDescription className="line-clamp-2">
								{workspace.description}
							</CardDescription>
						)}
						{hasMetadata && (
							<div className="text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
								{createdLabel && <span>{createdLabel}</span>}
								{permissionLabel && (
									<Badge variant="secondary">
										{permissionLabel}
									</Badge>
								)}
							</div>
						)}
					</CardContent>

					<CardFooter className="mt-auto gap-2">
						<Button
							size="sm"
							onClick={(e) => {
								e.stopPropagation();
								navigate(
									`/new?workspaceId=${workspace.workspace_id}`,
								);
							}}
							variant="outline"
							className="min-w-0 shrink"
						>
							<PlusIcon className="shrink-0" />
							<span className="truncate">
								{t("workspace:actions.newChat")}
							</span>
						</Button>
						{(canEdit || canDelete) && (
							<div className="ms-auto -me-2 flex shrink-0 items-center gap-0">
								{canEdit && (
									<Tooltip>
										<TooltipTrigger
											render={
												<Button
													variant="ghost"
													size="icon-sm"
													aria-label={t(
														"workspace:actions.edit",
													)}
													onClick={(e) => {
														e.stopPropagation();
														navigate(
															`/agent/${workspace.workspace_id}/edit`,
														);
													}}
												/>
											}
										>
											<PencilIcon />
										</TooltipTrigger>
										<TooltipContent>
											{t("workspace:actions.edit")}
										</TooltipContent>
									</Tooltip>
								)}
								{canDelete && (
									<Tooltip>
										<TooltipTrigger
											render={
												<Button
													variant="ghost"
													size="icon-sm"
													aria-label={t(
														"workspace:actions.delete",
													)}
													onClick={(e) => {
														e.stopPropagation();
														setDeleteModal(true);
													}}
												/>
											}
										>
											<Trash2Icon />
										</TooltipTrigger>
										<TooltipContent>
											{t("workspace:actions.delete")}
										</TooltipContent>
									</Tooltip>
								)}
							</div>
						)}
					</CardFooter>
				</Card>
				<Dialog open={deleteModal} onOpenChange={setDeleteModal}>
					<DialogContent>
						<DialogHeader>
							<DialogTitle>
								{t("workspace:card.deleteConfirmTitle")}
							</DialogTitle>
							<DialogDescription>
								{t("workspace:card.deleteConfirmDescription", {
									name: workspace.name,
								})}
							</DialogDescription>
						</DialogHeader>
						<DialogFooter>
							<Button
								variant="outline"
								onClick={(e) => {
									e.stopPropagation();
									setDeleteModal(false);
								}}
								data-testid={`workspace-card--cancel-delete-btn`}
							>
								{t("common:buttons.cancel")}
							</Button>
							<Button
								variant="destructive"
								data-testid={`workspace-card--confirm-delete-btn`}
								onClick={(e) => {
									e.stopPropagation();
									setDeleteModal(false);
									onDeleteClick();
								}}
							>
								{t("workspace:actions.delete")}
							</Button>
						</DialogFooter>
					</DialogContent>
				</Dialog>
			</>
		);
	},
);
