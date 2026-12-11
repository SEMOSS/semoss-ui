import { useEffect, useMemo, useState } from "react";
import type { StoreApi } from "zustand";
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
import { ModelChatStoreProvider } from "@/contexts/model-chat.context";
import { useSmssJsonSaved } from "@/features/smss-json/use-smss-json-saved";
import { useEngine } from "@/hooks/useEngine";
import type { ModelChatStoreInterface } from "@/stores/workbench/model/model-chat.store";
import { createModelChatStore } from "@/stores/workbench/model/model-chat.store";
import {
	WORKBENCH_COMPONENTS,
	WORKBENCH_PANEL_RECORDS,
} from "@/stores/workbench/workbench.constants";
import { GIT_DIFF_PANEL } from "../../git/git-diff-panel";
import { GIT_VERSION_PANEL } from "../../git/git-version-panel";
import { TERMINAL_PANEL } from "../../terminal/terminal-panel";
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
import { MODEL_CHAT_HISTORY_PANEL } from "./model-chat-conversations";
import { MODEL_CHAT_PANEL } from "./model-chat-panel";
import { MODEL_CHAT_SETTINGS_PANEL } from "./model-chat-settings";

/**
 * The default arrangement: the chat fills the main tabset, files on the left
 * (collapsed), the terminal below (collapsed), model settings and
 * conversation history on the right (collapsed). Every border starts closed
 * so the chat opens full width; their rails carry the toggles.
 *
 * A cached layout shadows the default forever, so changing this arrangement
 * needs the cache retired: bump the version at the end of the cache name in
 * `ModelWorkbench`.
 */
const createModelWorkbenchLayout = (
	engineId: string,
	permission: Role,
): WorkbenchLayout => {
	const readOnly = !(permission === "OWNER" || permission === "EDIT");
	return {
		tree: {
			type: "tabset",
			id: "main",
			size: 1,
			panelIds: [WORKBENCH_COMPONENTS.MODEL_CHAT],
			activeId: WORKBENCH_COMPONENTS.MODEL_CHAT,
		},
		panels: {
			[WORKBENCH_PANEL_RECORDS.MODEL_CHAT.id]:
				WORKBENCH_PANEL_RECORDS.MODEL_CHAT,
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
			[WORKBENCH_PANEL_RECORDS.MODEL_CHAT_SETTINGS.id]:
				WORKBENCH_PANEL_RECORDS.MODEL_CHAT_SETTINGS,
			[WORKBENCH_PANEL_RECORDS.MODEL_CHAT_HISTORY.id]:
				WORKBENCH_PANEL_RECORDS.MODEL_CHAT_HISTORY,
			[WORKBENCH_PANEL_RECORDS.TERMINAL.id]:
				WORKBENCH_PANEL_RECORDS.TERMINAL,
		},
		borders: {
			left: {
				panelIds: [
					WORKBENCH_COMPONENTS.FILE_EXPLORER,
					...(!readOnly ? [WORKBENCH_COMPONENTS.GIT_VERSION] : []),
				],
				activeId: null,
				size: 300,
			},
			bottom: {
				panelIds: [WORKBENCH_COMPONENTS.TERMINAL],
				activeId: null,
				size: 300,
			},
			right: {
				panelIds: [
					WORKBENCH_COMPONENTS.MODEL_CHAT_SETTINGS,
					WORKBENCH_COMPONENTS.MODEL_CHAT_HISTORY,
				],
				activeId: null,
				size: 360,
			},
		},
	};
};

/** Blueprints, keyed by type. Module-scope so identities never churn. */
export const MODEL_WORKBENCH_COMPONENTS: Record<
	string,
	WorkbenchPanelConfigAny
> = {
	...FILE_PANEL_COMPONENTS,
	[WORKBENCH_COMPONENTS.MODEL_CHAT]: MODEL_CHAT_PANEL,
	[WORKBENCH_COMPONENTS.MODEL_CHAT_SETTINGS]: MODEL_CHAT_SETTINGS_PANEL,
	[WORKBENCH_COMPONENTS.MODEL_CHAT_HISTORY]: MODEL_CHAT_HISTORY_PANEL,
	[WORKBENCH_COMPONENTS.GIT_VERSION]: GIT_VERSION_PANEL,
	[WORKBENCH_COMPONENTS.GIT_DIFF]: GIT_DIFF_PANEL,
	[WORKBENCH_COMPONENTS.TERMINAL]: TERMINAL_PANEL,
	[WORKBENCH_COMPONENTS.ENGINE_SETTINGS]:
		createEngineSettingsPanel(ENGINE_SETTINGS_TABS),
};

/**
 * Model workbench: a persistent chat with the model engine, alongside the
 * shared file explorer, editor, and MCP editor. Rendered inside an
 * InsightProvider by the page so the chat room and file operations share a
 * single insight.
 */
export const ModelWorkbench: React.FC = () => {
	const { engine, permission, refresh } = useEngine();
	// saving the engine's smss.json changes what the layout read
	useSmssJsonSaved({ type: "ENGINE", engine: engine.engine_id }, refresh);
	const insight = useInsight();
	const readOnly = !(permission === "OWNER" || permission === "EDIT");
	const workbenchLayout = useMemo(
		() => createModelWorkbenchLayout(engine.engine_id, permission),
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

	useEffect(() => {
		Session.permissions.sync("ENGINE", engine.engine_id, permission);
		void Session.permissions
			.refresh("ENGINE", engine.engine_id)
			.catch(() => undefined);
	}, [engine.engine_id, permission]);

	// Created once per workbench instance before its panels render.
	const [chatStore] = useState<StoreApi<ModelChatStoreInterface>>(() => {
		return createModelChatStore();
	});

	// The room can only be created once the insight exists; re-runs bind a new
	// room when the insight or the target engine changes.
	useEffect(() => {
		if (!insight.isReady || !insight.insightId) {
			return;
		}

		void chatStore
			.getState()
			.initialize(insight.insightId, engine.engine_id);
		return () => chatStore.getState().dispose();
	}, [chatStore, engine.engine_id, insight.isReady, insight.insightId]);

	useWorkbenchCommands([
		createReconnectCommand(insight),
		...createFileCommands({ readOnly: readOnly }),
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
		createOpenPanelCommand({
			id: "workbench.model-chat.open",
			label: "Open Model Chat",
			type: WORKBENCH_COMPONENTS.MODEL_CHAT,
		}),
		createOpenPanelCommand({
			id: "workbench.model-chat-settings.open",
			label: "Open Model Settings",
			type: WORKBENCH_COMPONENTS.MODEL_CHAT_SETTINGS,
		}),
		createOpenPanelCommand({
			id: "workbench.model-chat-history.open",
			label: "Open Conversation History",
			type: WORKBENCH_COMPONENTS.MODEL_CHAT_HISTORY,
		}),
		{
			id: "workbench.model-chat.new-conversation",
			category: "View",
			label: "New Model Conversation",
			handler: (get) => {
				get().layout.actions.selectPanel(
					WORKBENCH_COMPONENTS.MODEL_CHAT,
				);
				void chatStore.getState().newRoom();
			},
		},
	]);

	return (
		<ModelChatStoreProvider store={chatStore}>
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
		</ModelChatStoreProvider>
	);
};
