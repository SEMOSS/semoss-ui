import {
	MessagesSquareIcon,
	PencilIcon,
	PlusIcon,
	Trash2Icon,
	UsersRound,
} from "lucide-react";
import { observer } from "mobx-react-lite";
import { useEffect, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router";
import { useTranslation } from "@semoss/i18n";
import { getUserProjectPermission, type Role } from "@semoss/sdk";
import { useSessionPixel } from "@semoss/sdk/react";
import {
	AgentDefinition,
	type AgentWorkspace,
	AppCatalogAvatar,
	MembersTable,
} from "@semoss/shared";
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
import { WorkspaceChatList } from "@/components/workspace/workspace-chat-list";
import { useChat } from "@/hooks/use-chat";
import { useRoot } from "@/hooks/use-root";
import type { Workspace } from "@/types";
import { getPlaygroundAgentLinks } from "@/utility/mcp-utils";

/**
 * Renders the Workspace (Agent) Detail Page.
 *
 * Read-only configuration view:
 *   - Header: agent name + Edit / Delete actions (top right)
 *   - Continue recent chats: scrollable list with a max height
 *   - The shared agent definition, the same view the client uses
 *   - Members
 */
export const WorkspaceDetailPage = observer(() => {
	const { t } = useTranslation(["workspace", "common"]);

	const { workspaceId } = useParams<{ workspaceId: string }>();
	const navigate = useNavigate();
	const { chat } = useChat();
	const { root } = useRoot();

	const [isDeleting, setIsDeleting] = useState(false);
	const [deleteModal, setDeleteModal] = useState(false);
	const [userPermission, setUserPermission] = useState<Role | null>(null);

	useEffect(() => {
		setUserPermission(null);
		if (!workspaceId) return;
		let cancelled = false;
		(async () => {
			try {
				const permission = await getUserProjectPermission(workspaceId);
				if (!cancelled && permission) {
					setUserPermission(permission);
				}
			} catch {
				// If permission fetch fails, leave as null — Edit/Delete stay hidden
			}
		})();
		return () => {
			cancelled = true;
		};
	}, [workspaceId]);

	const canEdit = userPermission === "EDIT" || userPermission === "OWNER";
	const canDelete = userPermission === "OWNER";

	const getWorkspace = useSessionPixel<
		AgentWorkspace & Pick<Workspace, "workspace_id">
	>(workspaceId ? `GetWorkspace(workspaceId=["${workspaceId}"]);` : "", {
		onError: (_d, e) => {
			toast.add({
				type: "error",
				title: t("workspace:detail.failedToLoad", {
					error: getErrorMessage(e, "Unknown error"),
				}),
			});
		},
	});

	if (
		getWorkspace.status === "LOADING" ||
		(getWorkspace.status === "SUCCESS" && !getWorkspace.data)
	) {
		return (
			<div className="flex h-full w-full items-center justify-center">
				<Spinner />
			</div>
		);
	}

	if (getWorkspace.status === "ERROR" || !workspaceId) {
		return <Navigate to="/agent" />;
	}

	const workspace = getWorkspace.data;
	if (!workspace) {
		return (
			<div className="flex h-full w-full items-center justify-center">
				<Spinner />
			</div>
		);
	}

	// GetWorkspace returns the instructions with escaped line breaks
	const definition = {
		...workspace,
		system_prompt: (workspace.system_prompt || "").replace(/\\n/g, "\n"),
	};

	return (
		<div className="@container h-full w-full overflow-y-auto">
			<div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6 sm:px-6">
				{/* Sticky header so New Chat / Edit / Delete stay reachable while scrolling */}
				<div className="bg-background sticky top-0 z-20 -mx-4 -mt-6 flex flex-wrap items-center gap-3 border-b px-4 py-4 sm:-mx-6 sm:px-6">
					<AppCatalogAvatar
						projectId={workspaceId}
						name={workspace.name}
						className="size-10 shrink-0 rounded-md text-base"
					/>
					<div className="min-w-0 flex-1">
						<div className="text-foreground text-2xl leading-tight font-semibold break-words">
							{workspace.name}
						</div>
					</div>
					<div className="flex shrink-0 items-center gap-2">
						{canEdit && (
							<Tooltip>
								<TooltipTrigger
									render={
										<Button
											variant="outline"
											size="icon"
											aria-label={t(
												"workspace:actions.edit",
											)}
											onClick={() =>
												navigate(
													`/agent/${workspaceId}/edit`,
												)
											}
											data-testid="workspace-detail-page--edit-btn"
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
											variant="outline"
											size="icon"
											aria-label={t(
												"workspace:actions.delete",
											)}
											onClick={() => setDeleteModal(true)}
											data-testid="workspace-detail-page--delete-btn"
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
						<Button
							onClick={() =>
								navigate(`/new?workspaceId=${workspaceId}`)
							}
							data-testid="workspace-detail-page--new-chat-btn"
						>
							<PlusIcon />
							{t("workspace:actions.newChat")}
						</Button>
					</div>
				</div>

				{/* Body — flows naturally; outer container scrolls */}
				<div className="flex flex-col gap-8">
					{/* Recent chats — timeline grouped by day */}
					<section className="flex min-w-0 flex-col gap-4">
						<h2 className="text-foreground flex items-center gap-2 text-lg font-semibold">
							<MessagesSquareIcon className="size-5" />
							{t("workspace:detail.recentChats.title")}
						</h2>
						<WorkspaceChatList workspaceId={workspaceId} />
					</section>

					{/* Agent definition, read-only */}
					<section aria-label={t("workspace:detail.about.title")}>
						<AgentDefinition
							workspace={definition}
							{...getPlaygroundAgentLinks(
								root.theme.featureFlags?.showPlatformLinks,
							)}
						/>
					</section>

					{/* Members */}
					<section className="flex min-w-0 flex-col gap-3">
						<h2 className="text-foreground flex items-center gap-2 text-lg font-semibold">
							<UsersRound className="size-5" />
							{t("workspace:detail.tabs.members")}
						</h2>
						<div className="min-h-32">
							<MembersTable
								id={workspaceId}
								type="WORKSPACE"
								readOnly
							/>
						</div>
					</section>
				</div>
			</div>

			{/* Delete confirmation */}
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
							data-testid="workspace-detail-page--cancel-delete-btn"
						>
							{t("common:buttons.cancel")}
						</Button>
						<Button
							variant="destructive"
							data-testid="workspace-detail-page--confirm-delete-btn"
							disabled={isDeleting}
							onClick={async (e) => {
								e.stopPropagation();
								setIsDeleting(true);
								try {
									await chat.deleteWorkspace(workspaceId);
									navigate("/agent");
								} catch (err) {
									toast.add({
										type: "error",
										title:
											err instanceof Error
												? err.message
												: t(
														"workspace:detail.failedToDelete",
													),
									});
								} finally {
									setIsDeleting(false);
								}
							}}
						>
							{t("workspace:actions.delete")}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</div>
	);
});
