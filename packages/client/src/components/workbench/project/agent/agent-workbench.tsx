import { useEffect, useMemo } from "react";
import { FILE_PANEL_COMPONENTS } from "@semoss/panels";
import type { Role } from "@semoss/sdk";
import { Session, useInsight } from "@semoss/sdk/react";
import { useCacheData } from "@semoss/ui/next";
import type {
	WorkbenchLayout,
	WorkbenchPanelConfigAny,
	WorkbenchSnapshot,
} from "@semoss/workbench";
import {
	useWorkbenchCommands,
	Workbench,
	WorkbenchCommandMenuButton,
	WorkbenchResetButton,
} from "@semoss/workbench";
import { ASSISTANT_PANEL } from "@/components/assistant/assistant-view";
import { AssistantStoreProvider } from "@/contexts/assistant.context";
import { ASSISTANT_TOOL_PANEL } from "@/features/assistant-tools/assistant-tool-panel";
import { ASSISTANT_TOOL_PANEL_TYPE } from "@/features/assistant-tools/assistant-tool-ui";
import { useSmssJsonSaved } from "@/features/smss-json/use-smss-json-saved";
import { useAssistantStore } from "@/hooks/use-assistant-store";
import { useProject } from "@/hooks/use-project";
import {
	WORKBENCH_COMPONENTS,
	WORKBENCH_PANEL_RECORDS,
} from "@/stores/workbench/workbench.constants";
import { GIT_DIFF_PANEL } from "../../git/git-diff-panel";
import { GIT_VERSION_PANEL } from "../../git/git-version-panel";
import { useAssistantFilesChanged } from "../../use-assistant-files-changed";
import {
	createFileCommands,
	createNewTerminalCommand,
	createOpenPanelCommand,
	createReconnectCommand,
	withTab,
} from "../../workbench.presets";
import {
	createProjectSettingsPanel,
	PROJECT_SETTINGS_TABS,
	ProjectSettingsToggle,
} from "../project-settings-toggle";
import { PROJECT_TERMINAL_PANEL } from "../project-terminal-panel";
import { AGENT_EDITOR_PANEL } from "./agent-editor-panel";
import { AGENT_FILES_PANEL, AGENT_FILES_PATH } from "./agent-files-panel";

/**
 * The default arrangement: the agent editor front and centre, the agent's own
 * files (and, for editors, version control) on a collapsed left rail and the
 * terminal on a collapsed bottom rail, so they don't take space away from the
 * editor on first load.
 *
 * There is no project-wide Files panel here on purpose: a chat reads only the
 * agent's own files, so those are the only files the workbench offers.
 */
const createAgentWorkbenchLayout = (
	projectId: string,
	permission: Role,
): WorkbenchLayout => {
	const readOnly = !(permission === "OWNER" || permission === "EDIT");
	return {
		tree: {
			type: "tabset",
			id: "main",
			size: 1,
			panelIds: [WORKBENCH_COMPONENTS.AGENT_EDITOR],
			activeId: WORKBENCH_COMPONENTS.AGENT_EDITOR,
		},
		panels: {
			[WORKBENCH_PANEL_RECORDS.AGENT_EDITOR.id]:
				WORKBENCH_PANEL_RECORDS.AGENT_EDITOR,
			[WORKBENCH_PANEL_RECORDS.AGENT_FILES.id]: {
				...WORKBENCH_PANEL_RECORDS.AGENT_FILES,
				config: {
					mode: { type: "APP", app: projectId },
					rootPath: AGENT_FILES_PATH,
				},
			},
			[WORKBENCH_PANEL_RECORDS.ASSISTANT.id]:
				WORKBENCH_PANEL_RECORDS.ASSISTANT,
			...(!readOnly
				? {
						[WORKBENCH_PANEL_RECORDS.GIT_VERSION.id]: {
							...WORKBENCH_PANEL_RECORDS.GIT_VERSION,
							config: { type: "PROJECT", id: projectId },
						},
					}
				: {}),
			[WORKBENCH_PANEL_RECORDS.PROJECT_TERMINAL.id]:
				WORKBENCH_PANEL_RECORDS.PROJECT_TERMINAL,
		},
		borders: {
			left: {
				panelIds: [
					WORKBENCH_COMPONENTS.AGENT_FILES,
					...(!readOnly ? [WORKBENCH_COMPONENTS.GIT_VERSION] : []),
				],
				activeId: null,
				size: 400,
			},
			bottom: {
				panelIds: [WORKBENCH_COMPONENTS.PROJECT_TERMINAL],
				activeId: null,
				size: 300,
			},
			right: {
				panelIds: [WORKBENCH_COMPONENTS.ASSISTANT],
				activeId: null,
				size: 400,
			},
		},
	};
};

/** Blueprints, keyed by type. Module-scope so identities never churn. */
export const AGENT_WORKBENCH_COMPONENTS: Record<
	string,
	WorkbenchPanelConfigAny
> = {
	[WORKBENCH_COMPONENTS.AGENT_EDITOR]: AGENT_EDITOR_PANEL,
	[WORKBENCH_COMPONENTS.AGENT_FILES]: AGENT_FILES_PANEL,
	...FILE_PANEL_COMPONENTS,
	[WORKBENCH_COMPONENTS.GIT_VERSION]: GIT_VERSION_PANEL,
	[WORKBENCH_COMPONENTS.GIT_DIFF]: GIT_DIFF_PANEL,
	[WORKBENCH_COMPONENTS.PROJECT_TERMINAL]: PROJECT_TERMINAL_PANEL,
	[WORKBENCH_COMPONENTS.PROJECT_SETTINGS]: createProjectSettingsPanel(
		withTab(
			withTab(
				PROJECT_SETTINGS_TABS,
				{
					name: "Agent Activity",
					component: "agent-activity",
					restrict: ["OWNER", "EDIT", "READ_ONLY"],
				},
				// before Access Control, wherever the shared list puts it
				PROJECT_SETTINGS_TABS.findIndex(
					(tab) => tab.component === "access-control",
				),
			),
			{
				name: "Dependencies",
				component: "project-dependencies",
				restrict: ["OWNER", "EDIT", "READ_ONLY"],
			},
			// right after Overview, which leads the shared list
			1,
		),
	),
	[ASSISTANT_TOOL_PANEL_TYPE]: ASSISTANT_TOOL_PANEL,
	[WORKBENCH_COMPONENTS.ASSISTANT]: ASSISTANT_PANEL,
};

/**
 * Agent workbench — the editable surface for a WORKSPACE project. Opens the
 * agent configuration editor in the main tabset alongside the project file
 * explorer, a Pixel terminal, and the shared assistant panel.
 */
export const AgentWorkbench: React.FC = () => {
	const { project, permission, refresh } = useProject();
	// saving the project's smss.json changes what the layout read
	useSmssJsonSaved({ type: "APP", app: project.project_id }, refresh);
	const insight = useInsight();
	const readOnly = !(permission === "OWNER" || permission === "EDIT");
	const workbenchLayout = useMemo(
		() => createAgentWorkbenchLayout(project.project_id, permission),
		[project.project_id, permission],
	);

	// What this workbench is known by: its own cache entry, and — where there
	// is an assistant — the workbench its conversations are tagged with,
	// server-side. Read-only variants keep their own arrangement.
	const workbenchId = readOnly
		? `${project.project_id}--read-only`
		: project.project_id;

	const [snapshot, onSnapshotChange] = useCacheData<WorkbenchSnapshot>(
		`workbench-layout--${workbenchId}--4`,
		workbenchLayout,
	);

	const assistantStore = useAssistantStore(workbenchId);

	// keep the assistant's system prompt/tools in sync with the active skill
	const filesChanged = useAssistantFilesChanged({
		type: "APP",
		app: project.project_id,
	});

	useEffect(() => {
		const name = project.project_display_name || project.project_name;

		Session.permissions.sync("PROJECT", project.project_id, permission);
		void Session.permissions
			.refresh("PROJECT", project.project_id)
			.catch(() => undefined);

		assistantStore.getState().configure({
			onRunCompleted: filesChanged,
			systemPrompt: `You are the assistant for the ${name} agent workbench (${project.project_id}). Your role is to help the user configure this agent and work with the rest of the project's files. Use only the tools provided in this room. Never claim that an operation succeeded unless its tool result confirms success. Keep answers concise and grounded in the active project.`,
			mcp: [
				{
					type: "PROJECT",
					id: project.project_id,
					name: name,
				},
			],
			runParams: { project: project.project_id },
		});
	}, [
		filesChanged,
		assistantStore,
		permission,
		project.project_display_name,
		project.project_id,
		project.project_name,
	]);

	useWorkbenchCommands([
		createReconnectCommand(insight),
		...createFileCommands({
			explorerId: WORKBENCH_COMPONENTS.AGENT_FILES,
			readOnly: readOnly,
		}),
		createOpenPanelCommand({
			id: "workbench.project-agent-editor.open",
			label: "Open Agent Editor",
			type: WORKBENCH_COMPONENTS.AGENT_EDITOR,
		}),
		createOpenPanelCommand({
			id: "workbench.project-terminal.open",
			label: "Open Terminal",
			type: WORKBENCH_COMPONENTS.PROJECT_TERMINAL,
		}),
		createNewTerminalCommand(WORKBENCH_COMPONENTS.PROJECT_TERMINAL),
	]);

	return (
		<AssistantStoreProvider store={assistantStore}>
			<Workbench
				snapshot={snapshot}
				onChange={onSnapshotChange}
				borderSlots={{
					left: {
						after: (
							<>
								<WorkbenchCommandMenuButton />
								<ProjectSettingsToggle />
								<WorkbenchResetButton
									snapshot={workbenchLayout}
								/>
							</>
						),
					},
				}}
			/>
		</AssistantStoreProvider>
	);
};
