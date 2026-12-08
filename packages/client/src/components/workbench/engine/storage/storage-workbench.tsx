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
import { makeEngineRoomMcp } from "@/api/rooms";
import { ASSISTANT_PANEL } from "@/components/assistant/assistant-view";
import { AssistantStoreProvider } from "@/contexts/assistant.context";
import { ASSISTANT_TOOL_PANEL } from "@/features/assistant-tools/assistant-tool-panel";
import { ASSISTANT_TOOL_PANEL_TYPE } from "@/features/assistant-tools/assistant-tool-ui";
import { useSmssJsonSaved } from "@/features/smss-json/use-smss-json-saved";
import { useAssistantStore } from "@/hooks/use-assistant-store";
import { useEngine } from "@/hooks/useEngine";
import {
	WORKBENCH_COMPONENTS,
	WORKBENCH_PANEL_RECORDS,
} from "@/stores/workbench/workbench.constants";
import { GIT_DIFF_PANEL } from "../../git/git-diff-panel";
import { GIT_VERSION_PANEL } from "../../git/git-version-panel";
import { TERMINAL_PANEL } from "../../terminal/terminal-panel";
import { useAssistantFilesChanged } from "../../use-assistant-files-changed";
import {
	createFileCommands,
	createNewTerminalCommand,
	createOpenPanelCommand,
	createReconnectCommand,
} from "../../workbench.presets";
import {
	createEngineSettingsPanel,
	ENGINE_SETTINGS_TABS,
} from "../engine-settings-panel";
import { EngineSettingsToggle } from "../engine-settings-toggle";
import { STORAGE_FILE_EXPLORER_PANEL } from "./storage-file-explorer-panel";

/**
 * The default arrangement: storage + files on the left, the terminal below,
 * assistant right.
 */
const createStorageWorkbenchLayout = (
	engineId: string,
	permission: Role,
): WorkbenchLayout => {
	const readOnly = !(permission === "OWNER" || permission === "EDIT");
	return {
		tree: {
			type: "tabset",
			id: "main",
			size: 1,
			panelIds: [],
			activeId: null,
		},
		panels: {
			[WORKBENCH_PANEL_RECORDS.STORAGE_EXPLORER.id]:
				WORKBENCH_PANEL_RECORDS.STORAGE_EXPLORER,
			[WORKBENCH_PANEL_RECORDS.FILE_EXPLORER.id]: {
				...WORKBENCH_PANEL_RECORDS.FILE_EXPLORER,
				config: { mode: { type: "ENGINE", engine: engineId } },
			},
			...(!readOnly
				? {
						[WORKBENCH_PANEL_RECORDS.GIT_VERSION.id]: {
							...WORKBENCH_PANEL_RECORDS.GIT_VERSION,
							config: { type: "ENGINE", id: engineId },
						},
					}
				: {}),
			[WORKBENCH_PANEL_RECORDS.TERMINAL.id]:
				WORKBENCH_PANEL_RECORDS.TERMINAL,
			[WORKBENCH_PANEL_RECORDS.ASSISTANT.id]:
				WORKBENCH_PANEL_RECORDS.ASSISTANT,
		},
		borders: {
			left: {
				panelIds: [
					WORKBENCH_COMPONENTS.STORAGE_EXPLORER,
					WORKBENCH_COMPONENTS.FILE_EXPLORER,
					...(!readOnly ? [WORKBENCH_COMPONENTS.GIT_VERSION] : []),
				],
				activeId: WORKBENCH_COMPONENTS.STORAGE_EXPLORER,
				size: 300,
			},
			bottom: {
				panelIds: [WORKBENCH_COMPONENTS.TERMINAL],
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
export const STORAGE_WORKBENCH_COMPONENTS: Record<
	string,
	WorkbenchPanelConfigAny
> = {
	[WORKBENCH_COMPONENTS.STORAGE_EXPLORER]: STORAGE_FILE_EXPLORER_PANEL,
	...FILE_PANEL_COMPONENTS,
	[WORKBENCH_COMPONENTS.GIT_VERSION]: GIT_VERSION_PANEL,
	[WORKBENCH_COMPONENTS.GIT_DIFF]: GIT_DIFF_PANEL,
	[WORKBENCH_COMPONENTS.TERMINAL]: TERMINAL_PANEL,
	[WORKBENCH_COMPONENTS.ENGINE_SETTINGS]:
		createEngineSettingsPanel(ENGINE_SETTINGS_TABS),
	[ASSISTANT_TOOL_PANEL_TYPE]: ASSISTANT_TOOL_PANEL,
	[WORKBENCH_COMPONENTS.ASSISTANT]: ASSISTANT_PANEL,
};

/**
 * Storage workbench that exposes the engine's files through the shared file
 * explorer, editor, and MCP editor. Rendered inside an InsightProvider by the
 * page so its file operations share a single insight.
 */
export const StorageWorkbench: React.FC = () => {
	const { engine, permission, refresh } = useEngine();
	// saving the engine's smss.json changes what the layout read
	useSmssJsonSaved({ type: "ENGINE", engine: engine.engine_id }, refresh);
	const insight = useInsight();
	const readOnly = !(permission === "OWNER" || permission === "EDIT");
	const workbenchLayout = useMemo(
		() => createStorageWorkbenchLayout(engine.engine_id, permission),
		[engine.engine_id, permission],
	);

	// What this workbench is known by: its own cache entry, and — where there
	// is an assistant — the workbench its conversations are tagged with,
	// server-side. Read-only variants keep their own arrangement.
	const workbenchId = readOnly
		? `${engine.engine_id}--read-only`
		: engine.engine_id;

	const [snapshot, onSnapshotChange] = useCacheData<WorkbenchSnapshot>(
		`workbench-layout--${workbenchId}--2`,
		workbenchLayout,
	);

	const assistantStore = useAssistantStore(workbenchId);

	// Revalidate the engine's permission and keep the assistant prompt and
	// room tools in sync with it.
	const filesChanged = useAssistantFilesChanged({
		type: "ENGINE",
		engine: engine.engine_id,
	});

	useEffect(() => {
		Session.permissions.sync("ENGINE", engine.engine_id, permission);
		void Session.permissions
			.refresh("ENGINE", engine.engine_id)
			.catch(() => undefined);

		assistantStore.getState().configure({
			onRunCompleted: filesChanged,
			systemPrompt: `You are the assistant for the ${engine.engine_display_name || engine.engine_name} workbench (${engine.engine_id}). Your role is to help the user inspect and manage this storage engine. Use only the tools provided in this room. Never claim that an operation succeeded unless its tool result confirms success. Keep answers concise and grounded in the active engine.`,
			prepareRoom: (insightId) =>
				makeEngineRoomMcp(insightId, engine.engine_id),
		});
	}, [
		filesChanged,
		assistantStore,
		engine.engine_display_name,
		engine.engine_id,
		engine.engine_name,
		permission,
	]);

	useWorkbenchCommands([
		createReconnectCommand(insight),
		...createFileCommands({
			// buckets have no create reactor, so this explorer gets upload and
			// refresh only
			explorerId: WORKBENCH_COMPONENTS.STORAGE_EXPLORER,
			readOnly: readOnly,
			canCreate: false,
		}),
		createOpenPanelCommand({
			id: "workbench.file-explorer.open",
			label: "Open File Explorer",
			type: WORKBENCH_COMPONENTS.FILE_EXPLORER,
			config: { mode: { type: "ENGINE", engine: engine.engine_id } },
		}),
		createOpenPanelCommand({
			id: "workbench.version-control.open",
			label: "Open Version Control",
			type: WORKBENCH_COMPONENTS.GIT_VERSION,
			config: { type: "ENGINE", id: engine.engine_id },
			visible: !readOnly,
		}),
		createOpenPanelCommand({
			id: "workbench.storage-explorer.open",
			label: "Open Storage Explorer",
			type: WORKBENCH_COMPONENTS.STORAGE_EXPLORER,
		}),
		createOpenPanelCommand({
			id: "workbench.terminal.open",
			label: "Open Terminal",
			type: WORKBENCH_COMPONENTS.TERMINAL,
		}),
		createNewTerminalCommand(WORKBENCH_COMPONENTS.TERMINAL),
		createOpenPanelCommand({
			id: "workbench.settings.open",
			label: "Open Settings",
			type: WORKBENCH_COMPONENTS.ENGINE_SETTINGS,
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
								<EngineSettingsToggle />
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
