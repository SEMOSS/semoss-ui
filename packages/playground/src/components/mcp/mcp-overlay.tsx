import {
	BookOpenIcon,
	Bot,
	CheckIcon,
	HammerIcon,
	PuzzleIcon,
} from "lucide-react";
import type React from "react";
import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { useSessionPixel } from "@semoss/sdk/react";
import {
	type MCPConfig,
	MCPSelector,
	type SkillConfig,
	SkillSelector,
} from "@semoss/shared";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Badge } from "@semoss/ui/badge";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@semoss/ui/tabs";
import { cn } from "@semoss/ui/utils";
import {
	getAddedSkills,
	type RoomSkill,
	toRoomSkills,
	toSkillConfigs,
} from "@/features/room-skills/room-skills";
import { useRoot } from "@/hooks/use-root";
import type { Workspace } from "@/types";
import {
	getPlaygroundAgentLinks,
	mcpToPlatformUrl,
	splitMcpByType,
} from "@/utility/mcp-utils";
import { NewKnowledgeFormBody } from "../knowledge/new-knowledge-form-body";
import { AgentSelector } from "./agent-selector";

/** The overlay's tabs. */
export type MCPOverlayTab = "AGENT" | "KNOWLEDGE" | "TOOLBOX" | "SKILLS";
type WorkspaceRef = Pick<Workspace, "workspace_id"> &
	Partial<Pick<Workspace, "name" | "external_agent">>;

interface MCPOverlaySave {
	mcp: MCPConfig[];
	/** The skills to attach to the room. */
	skills: RoomSkill[];
	/** Only present when the overlay was opened with an `workspace` prop. */
	workspace?: WorkspaceRef | null;
	/** Only present when the overlay was opened with an `isDefaultAgent` prop. */
	isDefaultAgent?: boolean;
}

interface MCPOverlayProps {
	/** Open */
	open: boolean;

	/** Which tab is active when the overlay opens */
	defaultTab: MCPOverlayTab;

	/** Full MCP list (any types). The overlay splits these into the two tabs. */
	values: MCPConfig[];

	/** The skills attached to the room, without the ones its agent brings. */
	skills?: RoomSkill[];

	/**
	 * Currently-selected agent (workspace), if any. When `agentEditable` is
	 * true this hydrates the Agent tab; either way it's used to merge the
	 * agent's MCPs into the drafts as `fromWorkspace` entries.
	 */
	workspace?: WorkspaceRef | null;

	/**
	 * Whether the user can change the agent inside the overlay. Defaults to
	 * `false` — callers must explicitly opt in. When false the Agent tab is
	 * omitted entirely (existing rooms have their workspace baked in).
	 */
	agentEditable?: boolean;
	/**
	 * Whether the chat is in agent mode, where the agent's own skills are used
	 * and shown in the Skills tab. It also names the Agent tab's choice of no
	 * saved agent: Default Agent in agent mode, else No Agent.
	 */
	isAgentMode?: boolean;
	/**
	 * Whether Default Agent is picked. Passing it offers Default Agent and No
	 * agent as separate choices in the Agent tab, and the save reports
	 * `isDefaultAgent`.
	 */
	isDefaultAgent?: boolean;
	/** Keep selections visible when the conversation becomes busy. */
	disabled?: boolean;

	/**
	 * Fired when the overlay closes. Receives the next draft state when the
	 * user saves, or `undefined` when they cancel.
	 */
	onClose: (next?: MCPOverlaySave) => void;
}

/**
 * One tab's trigger. On phones each is as wide as its label needs, so four tabs fit a narrow
 * dialog; from `sm` up they share the width equally.
 */
const TAB_CLASS_NAME = "min-w-0 flex-auto gap-1 max-sm:px-1 sm:flex-1 sm:gap-2";

const NO_SKILLS: SkillConfig[] = [];

export const MCPOverlay: React.FC<MCPOverlayProps> = ({
	open,
	defaultTab,
	values,
	skills,
	workspace,
	agentEditable = false,
	isAgentMode = false,
	isDefaultAgent,
	disabled = false,
	onClose,
}) => {
	const { t } = useTranslation(["mcp", "knowledge", "common", "room"]);
	const { root } = useRoot();

	const [knowledge, setKnowledge] = useState<MCPConfig[]>(
		() => splitMcpByType(values).knowledge,
	);
	const [toolbox, setToolbox] = useState<MCPConfig[]>(
		() => splitMcpByType(values).toolbox,
	);
	const [skillDraft, setSkillDraft] = useState<SkillConfig[]>(() =>
		toSkillConfigs(skills),
	);
	const [workspaceDraft, setWorkspaceDraft] = useState<WorkspaceRef | null>(
		workspace ?? null,
	);
	const offersDefaultAgent = isDefaultAgent !== undefined;
	const [defaultAgentDraft, setDefaultAgentDraft] = useState(
		isDefaultAgent ?? false,
	);
	const [activeTab, setActiveTab] = useState<MCPOverlayTab>(defaultTab);

	// Routed view inside the overlay. "list" shows tabs + selectors; "create"
	// swaps the body for the create-knowledge form so we don't stack Dialogs.
	const [view, setView] = useState<"list" | "create">("list");
	const [isCreating, setIsCreating] = useState(false);
	const createFormId = useId();

	// Tracks which workspace's MCPs are currently merged into the drafts.
	// Used to detect when the user picks a different agent (or clears it)
	// inside the modal so we can swap workspace MCPs in/out of the drafts
	// live, rather than waiting for the room to refetch after save.
	const mergedWorkspaceId = useRef<string | null>(
		workspace?.workspace_id ?? null,
	);

	// Reset drafts on the closed → open transition only. Mutations to props
	// while the dialog is already open would otherwise discard the user's
	// in-progress edits.
	const wasOpen = useRef(open);
	useEffect(() => {
		if (open && !wasOpen.current) {
			const next = splitMcpByType(values);
			setKnowledge(next.knowledge);
			setToolbox(next.toolbox);
			setSkillDraft(toSkillConfigs(skills));
			setWorkspaceDraft(workspace ?? null);
			setDefaultAgentDraft(isDefaultAgent ?? false);
			setActiveTab(defaultTab);
			setView("list");
			mergedWorkspaceId.current = workspace?.workspace_id ?? null;
		}
		wasOpen.current = open;
	}, [open, values, skills, defaultTab, workspace, isDefaultAgent]);

	// Fetch the selected agent's MCPs whenever the user picks one in the
	// modal. Empty string disables the call (per the usePixel convention).
	const getWorkspace = useSessionPixel<Workspace | null>(
		open && workspaceDraft?.workspace_id
			? `GetWorkspace(${JSON.stringify(workspaceDraft.workspace_id)});`
			: "",
		{ data: null },
	);

	// When the selected agent changes (including to null), strip any
	// fromWorkspace MCPs from the drafts. The follow-up effect below will
	// then merge in the new agent's MCPs once the pixel resolves.
	useEffect(() => {
		const draftId = workspaceDraft?.workspace_id ?? null;
		if (draftId === mergedWorkspaceId.current) return;
		setKnowledge((prev) => prev.filter((m) => !m.fromWorkspace));
		setToolbox((prev) => prev.filter((m) => !m.fromWorkspace));
		mergedWorkspaceId.current = null;
	}, [workspaceDraft?.workspace_id]);

	// Merge the loaded workspace's MCPs into the drafts as fromWorkspace
	// entries. Guards against stale pixel responses for a previously
	// selected agent.
	useEffect(() => {
		const draftId = workspaceDraft?.workspace_id ?? null;
		if (!draftId) return;
		if (mergedWorkspaceId.current === draftId) return;
		if (getWorkspace.status !== "SUCCESS" || !getWorkspace.data) return;
		if (getWorkspace.data.workspace_id !== draftId) return;

		const workspaceMcps: MCPConfig[] = (getWorkspace.data.mcp || []).map(
			(m) => ({ ...m, fromWorkspace: true }),
		);
		const { knowledge: wsK, toolbox: wsT } = splitMcpByType(workspaceMcps);
		const wsKnowledgeIds = new Set(wsK.map((m) => m.id));
		const wsToolboxIds = new Set(wsT.map((m) => m.id));
		setKnowledge((prev) => [
			...wsK,
			...prev.filter(
				(m) => !m.fromWorkspace && !wsKnowledgeIds.has(m.id),
			),
		]);
		setToolbox((prev) => [
			...wsT,
			...prev.filter((m) => !m.fromWorkspace && !wsToolboxIds.has(m.id)),
		]);
		mergedWorkspaceId.current = draftId;
	}, [workspaceDraft?.workspace_id, getWorkspace.status, getWorkspace.data]);

	// The skills the picked agent brings. Only an agent run uses them, and where
	// the overlay offers Default Agent, picking a saved agent starts agent mode.
	const usesAgentSkills = isAgentMode || offersDefaultAgent;
	const agentSkills =
		usesAgentSkills &&
		workspaceDraft &&
		getWorkspace.data?.workspace_id === workspaceDraft.workspace_id
			? (getWorkspace.data.skills ?? NO_SKILLS)
			: NO_SKILLS;
	const skillCount =
		agentSkills.length + getAddedSkills(skillDraft, agentSkills).length;

	const popupRef = useRef<HTMLDivElement>(null);
	const needsAgentLoad =
		!!workspaceDraft &&
		mergedWorkspaceId.current !== workspaceDraft.workspace_id;
	// the tools of the agent the overlay opened with are in the drafts already, so
	// a failed read leaves out only its skills
	const agentLoadFailed =
		!!workspaceDraft &&
		(needsAgentLoad || usesAgentSkills) &&
		(getWorkspace.status === "ERROR" ||
			(getWorkspace.status === "SUCCESS" && !getWorkspace.data));

	return (
		<Dialog
			open={open}
			onOpenChange={(next) => {
				// Don't let the user dismiss while a create is in-flight; the
				// pixel calls can't be cancelled and the draft state would
				// be lost.
				if (!next && !isCreating) {
					onClose();
				}
			}}
		>
			<DialogContent
				className="flex h-160 max-h-dvh w-full flex-col gap-4 sm:max-w-4xl"
				showCloseButton={!isCreating}
				ref={popupRef}
				// Base UI hands focus back to what had it before the overlay opened
				initialFocus={() =>
					popupRef.current?.querySelector("input") ?? true
				}
			>
				{view === "create" ? (
					<>
						<DialogHeader>
							<DialogTitle>
								{t("knowledge:newSource.title")}
							</DialogTitle>
							<DialogDescription>
								{t("knowledge:newSource.description")}
							</DialogDescription>
						</DialogHeader>

						{/* px-1 py-1: overflow-y-auto implicitly clips overflow-x,
						    which trims the focus ring on the inputs at the edges.
						    A tiny inset gives the rings room. */}
						<div className="min-h-0 flex-1 overflow-y-auto px-1 py-1">
							<NewKnowledgeFormBody
								formId={createFormId}
								onLoadingChange={setIsCreating}
								onSuccess={(next) => {
									setKnowledge((prev) =>
										prev.some((m) => m.id === next.id)
											? prev
											: [...prev, next],
									);
									setView("list");
									setActiveTab("KNOWLEDGE");
								}}
							/>
						</div>

						<DialogFooter>
							<Button
								variant="ghost"
								disabled={isCreating}
								onClick={() => setView("list")}
							>
								{t("common:buttons.back")}
							</Button>
							<Button
								type="submit"
								form={createFormId}
								variant="default"
								disabled={isCreating}
							>
								{isCreating ? (
									<Spinner />
								) : (
									t("common:buttons.create")
								)}
							</Button>
						</DialogFooter>
					</>
				) : (
					<>
						<DialogHeader>
							<DialogTitle>{t("overlay.title")}</DialogTitle>
							<DialogDescription>
								{t("overlay.description")}
							</DialogDescription>
						</DialogHeader>

						<Tabs
							value={activeTab}
							onValueChange={(value) => {
								if (
									value === "AGENT" ||
									value === "TOOLBOX" ||
									value === "KNOWLEDGE" ||
									value === "SKILLS"
								)
									setActiveTab(value);
							}}
							className="flex min-h-0 flex-1 flex-col gap-3"
						>
							{/* Triggers stay one 28px line: labels truncate, and the
							    icons and counts drop below sm so phones keep the words. */}
							<TabsList className="flex w-full">
								{agentEditable && (
									<TabsTrigger
										value="AGENT"
										className={cn(
											"relative",
											TAB_CLASS_NAME,
										)}
									>
										<Bot
											aria-hidden="true"
											className="hidden size-4 sm:block"
										/>
										<span className="min-w-0 truncate">
											{t("overlay.tabAgent")}
										</span>
										{/* Absolutely positioned so the centered label
										    doesn't shift when the indicator appears. On
										    phones it follows the label, which has no
										    space beside it to spare. */}
										{workspaceDraft ||
										(offersDefaultAgent &&
											defaultAgentDraft) ? (
											<CheckIcon
												aria-hidden="true"
												className="text-foreground absolute end-2.5 size-3.5 max-sm:static max-sm:shrink-0"
											/>
										) : null}
									</TabsTrigger>
								)}
								<TabsTrigger
									value="KNOWLEDGE"
									className={TAB_CLASS_NAME}
								>
									<BookOpenIcon
										aria-hidden="true"
										className="hidden size-4 sm:block"
									/>
									<span className="min-w-0 truncate">
										{t("overlay.tabKnowledge")}
									</span>
									<Badge
										variant="outline"
										className="shrink-0 max-sm:hidden"
									>
										{knowledge.length}
									</Badge>
								</TabsTrigger>
								<TabsTrigger
									value="TOOLBOX"
									className={TAB_CLASS_NAME}
								>
									<HammerIcon
										aria-hidden="true"
										className="hidden size-4 sm:block"
									/>
									<span className="min-w-0 truncate">
										{t("overlay.tabToolbox")}
									</span>
									<Badge
										variant="outline"
										className="shrink-0 max-sm:hidden"
									>
										{toolbox.length}
									</Badge>
								</TabsTrigger>
								<TabsTrigger
									value="SKILLS"
									className={TAB_CLASS_NAME}
								>
									<PuzzleIcon
										aria-hidden="true"
										className="hidden size-4 sm:block"
									/>
									<span className="min-w-0 truncate">
										{t("overlay.tabSkills")}
									</span>
									<Badge
										variant="outline"
										className="shrink-0 max-sm:hidden"
									>
										{skillCount}
									</Badge>
								</TabsTrigger>
							</TabsList>

							{agentEditable && (
								<TabsContent
									value="AGENT"
									className="flex min-h-0 flex-1 flex-col"
								>
									{activeTab === "AGENT" && (
										<AgentSelector
											isAgentMode={isAgentMode}
											disabled={disabled}
											value={workspaceDraft}
											onChange={setWorkspaceDraft}
											isDefaultAgent={defaultAgentDraft}
											onDefaultAgentChange={
												offersDefaultAgent
													? setDefaultAgentDraft
													: undefined
											}
										/>
									)}
								</TabsContent>
							)}
							<TabsContent
								value="KNOWLEDGE"
								className="flex min-h-0 flex-1 flex-col"
							>
								{activeTab === "KNOWLEDGE" && (
									<MCPSelector
										disabled={disabled}
										type="KNOWLEDGE"
										values={knowledge}
										onChange={setKnowledge}
										onRequestCreateKnowledge={() => {
											if (!disabled) setView("create");
										}}
										autoFocus
										enableKnowledgeMCP={
											root.theme.featureFlags
												.enableKnowledgeMCP
										}
										getPlatformUrl={
											root.theme.featureFlags
												.showPlatformLinks
												? mcpToPlatformUrl
												: undefined
										}
									/>
								)}
							</TabsContent>
							<TabsContent
								value="TOOLBOX"
								className="flex min-h-0 flex-1 flex-col"
							>
								{activeTab === "TOOLBOX" && (
									<MCPSelector
										disabled={disabled}
										type="TOOLBOX"
										values={toolbox}
										onChange={setToolbox}
										autoFocus
										enableKnowledgeMCP={
											root.theme.featureFlags
												.enableKnowledgeMCP
										}
										showSystemTools={
											root.theme.featureFlags
												.showSystemTools
										}
										getPlatformUrl={
											root.theme.featureFlags
												.showPlatformLinks
												? mcpToPlatformUrl
												: undefined
										}
									/>
								)}
							</TabsContent>
							<TabsContent
								value="SKILLS"
								className="flex min-h-0 flex-1 flex-col"
							>
								{activeTab === "SKILLS" && (
									<SkillSelector
										disabled={disabled}
										values={skillDraft}
										agentSkills={agentSkills}
										onChange={setSkillDraft}
										autoFocus
										showSystemSkills={
											root.theme.featureFlags
												.showSystemSkills
										}
										getPlatformUrl={
											getPlaygroundAgentLinks(
												root.theme.featureFlags
													.showPlatformLinks,
											).getSkillUrl
										}
									/>
								)}
							</TabsContent>
						</Tabs>

						{agentLoadFailed && (
							<Alert variant="destructive">
								<AlertDescription>
									{t(
										needsAgentLoad
											? "room:settings.agentLoadError"
											: "room:settings.agentSkillsLoadError",
									)}
								</AlertDescription>
								<Button
									type="button"
									variant="outline"
									size="sm"
									onClick={getWorkspace.refresh}
								>
									{t("room:studio.retry")}
								</Button>
							</Alert>
						)}
						<DialogFooter>
							<Button
								type="button"
								variant="ghost"
								onClick={() => onClose()}
							>
								{t("buttons.cancel")}
							</Button>
							<Button
								variant="default"
								disabled={disabled || needsAgentLoad}
								onClick={() =>
									!disabled &&
									!needsAgentLoad &&
									onClose({
										mcp: [...knowledge, ...toolbox],
										skills: toRoomSkills(
											skillDraft,
											skills,
										),
										workspace: workspaceDraft,
										...(offersDefaultAgent
											? {
													isDefaultAgent:
														defaultAgentDraft,
												}
											: {}),
									})
								}
							>
								{t("buttons.save")}
							</Button>
						</DialogFooter>
					</>
				)}
			</DialogContent>
		</Dialog>
	);
};
