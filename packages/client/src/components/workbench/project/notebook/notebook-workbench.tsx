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
import { NOTEBOOK_ANALYST_AGENT } from "@/stores/assistant/assistant-agents";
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

/** Notebook every project of type NOTEBOOK is created with. */
const NOTEBOOK_PATH = "/public/main.ipynb";
const NOTEBOOK_NAME = "main.ipynb";

/**
 * The same notebook as the agent's file tools address it: relative to the
 * project asset folder the run is bound to, which reject a leading slash.
 */
const NOTEBOOK_AGENT_PATH = "public/main.ipynb";

/** The seeded main.ipynb editor tab. Dedupe happens on `config.path`. */
const NOTEBOOK_EDITOR_ID = "notebook-main";

/** The default arrangement: main.ipynb open, files on the left. */
const createNotebookWorkbenchLayout = (
	projectId: string,
	permission: Role,
): WorkbenchLayout => {
	const readOnly = !(permission === "OWNER" || permission === "EDIT");
	return {
		tree: {
			type: "tabset",
			id: "main",
			size: 1,
			panelIds: [NOTEBOOK_EDITOR_ID],
			activeId: NOTEBOOK_EDITOR_ID,
		},
		panels: {
			[NOTEBOOK_EDITOR_ID]: {
				id: NOTEBOOK_EDITOR_ID,
				type: WORKBENCH_COMPONENTS.FILE_NOTEBOOK_EDITOR,
				name: NOTEBOOK_NAME,
				canClose: true,
				config: {
					mode: { type: "APP", app: projectId },
					name: NOTEBOOK_NAME,
					path: NOTEBOOK_PATH,
				},
			},
			[WORKBENCH_PANEL_RECORDS.FILE_EXPLORER.id]: {
				...WORKBENCH_PANEL_RECORDS.FILE_EXPLORER,
				config: { mode: { type: "APP", app: projectId } },
			},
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
			[WORKBENCH_PANEL_RECORDS.ASSISTANT.id]:
				WORKBENCH_PANEL_RECORDS.ASSISTANT,
		},
		borders: {
			left: {
				panelIds: [
					WORKBENCH_COMPONENTS.FILE_EXPLORER,
					...(!readOnly ? [WORKBENCH_COMPONENTS.GIT_VERSION] : []),
				],
				activeId: WORKBENCH_COMPONENTS.FILE_EXPLORER,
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
export const NOTEBOOK_WORKBENCH_COMPONENTS: Record<
	string,
	WorkbenchPanelConfigAny
> = {
	...FILE_PANEL_COMPONENTS,
	[WORKBENCH_COMPONENTS.GIT_VERSION]: GIT_VERSION_PANEL,
	[WORKBENCH_COMPONENTS.GIT_DIFF]: GIT_DIFF_PANEL,
	[WORKBENCH_COMPONENTS.PROJECT_TERMINAL]: PROJECT_TERMINAL_PANEL,
	// the shared tabs plus Dependencies, right after Overview
	[WORKBENCH_COMPONENTS.PROJECT_SETTINGS]: createProjectSettingsPanel(
		withTab(
			PROJECT_SETTINGS_TABS,
			{
				name: "Dependencies",
				component: "project-dependencies",
				restrict: ["OWNER", "EDIT", "READ_ONLY"],
			},
			1,
		),
	),
	[ASSISTANT_TOOL_PANEL_TYPE]: ASSISTANT_TOOL_PANEL,
	[WORKBENCH_COMPONENTS.ASSISTANT]: ASSISTANT_PANEL,
};

/**
 * Notebook workbench — the editable surface for a NOTEBOOK project. Opens
 * `main.ipynb` in the main tabset alongside the project file explorer, a Pixel
 * terminal, and the shared assistant panel.
 */
export const NotebookWorkbench: React.FC = () => {
	const { project, permission, refresh } = useProject();
	// saving the project's smss.json changes what the layout read
	useSmssJsonSaved({ type: "APP", app: project.project_id }, refresh);
	const insight = useInsight();
	const readOnly = !(permission === "OWNER" || permission === "EDIT");
	const workbenchLayout = useMemo(
		() => createNotebookWorkbenchLayout(project.project_id, permission),
		[project.project_id, permission],
	);

	// What this workbench is known by: its own cache entry, and — where there
	// is an assistant — the workbench its conversations are tagged with,
	// server-side. Read-only variants keep their own arrangement.
	const workbenchId = readOnly
		? `${project.project_id}--read-only`
		: project.project_id;

	const [snapshot, onSnapshotChange] = useCacheData<WorkbenchSnapshot>(
		`workbench-layout--${workbenchId}--1`,
		workbenchLayout,
	);

	const assistantStore = useAssistantStore(workbenchId);

	// Keep project context and tools in sync; the agent defines notebook behavior.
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
			defaultAgent: NOTEBOOK_ANALYST_AGENT,
			onRunCompleted: filesChanged,
			systemPrompt: `Active notebook workbench: ${name}. Project ID: ${project.project_id}. User permission: ${permission}. Your working directory is this project's asset folder. Its notebooks are the .ipynb files under public, and you can create, edit, and add notebooks there with your file tools. ${NOTEBOOK_AGENT_PATH} is the default notebook; the workbench shows it as ${NOTEBOOK_PATH}. Pass file tools workbench paths without the leading slash. The default notebook does not identify the currently selected editor tab; use the conversation and the existing files to determine the destination.`,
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
		...createFileCommands({ readOnly: readOnly }),
		createOpenPanelCommand({
			id: "workbench.project-file-explorer.open",
			label: "Open File Explorer",
			type: WORKBENCH_COMPONENTS.FILE_EXPLORER,
			config: {
				mode: { type: "APP", app: project.project_id },
			},
		}),
		createOpenPanelCommand({
			id: "workbench.project-terminal.open",
			label: "Open Terminal",
			type: WORKBENCH_COMPONENTS.PROJECT_TERMINAL,
		}),
		createNewTerminalCommand(WORKBENCH_COMPONENTS.PROJECT_TERMINAL),
		createOpenPanelCommand({
			id: "workbench.project-settings.open",
			label: "Open Settings",
			type: WORKBENCH_COMPONENTS.PROJECT_SETTINGS,
		}),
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
