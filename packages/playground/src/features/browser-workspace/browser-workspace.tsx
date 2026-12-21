import { observer } from "mobx-react-lite";
import {
	lazy,
	type ReactNode,
	Suspense,
	useCallback,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { createPortal } from "react-dom";
import type {
	BrowserSurfaceHost,
	BrowserSurfaceTabs,
	McpToolContext,
} from "@semoss/browser-automation";
import { Skeleton, toast } from "@semoss/ui/next";
import { useWorkbench } from "@semoss/workbench";
import { useRoom } from "@/contexts/room.context";
import { isBuiltInBrowserCall } from "@/features/chat-tools/tools/browser-tools";
import { decideAgentToolAction } from "@/stores/message/agent-harness";
import { ROOM_PANEL_TYPES } from "@/stores/room/room-sidebar";
import { getToolAppId } from "@/utility/mcp-utils";
import { BrowserWorkspaceContext } from "./browser-workspace-context";
import {
	getBrowserPanels,
	isBrowserPanel,
	removeBrowserPanels,
} from "./browser-workspace-route";

const BrowserSurface = lazy(() =>
	import("@semoss/browser-automation").then(({ BrowserSurface }) => ({
		default: BrowserSurface,
	})),
);

function pageName(tab: BrowserSurfaceTabs["tabs"][number]) {
	return (
		tab.title.trim() ||
		(tab.url === "about:blank" ? "New tab" : tab.url) ||
		"Browser"
	);
}

/** Mounts one browser controller and places its live surface in the selected page tab. */
export const BrowserWorkspace = observer(
	({ children }: { children: ReactNode }) => {
		const room = useRoom();
		const workspace = room.workbench;
		const ownerId = useWorkbench(
			(state) => getBrowserPanels(state)[0]?.config.toolId,
		);
		const tool = ownerId ? room.getTool(ownerId) : null;
		const [surface] = useState(() => {
			const node = document.createElement("div");
			node.className = "size-full min-h-0 min-w-0";
			return node;
		});
		const slots = useRef(new Map<string, HTMLDivElement>());
		const latest = useRef<BrowserSurfaceTabs>(null);
		const reconciling = useRef(false);
		const closing = useRef(new Set<string>());
		const closed = useRef(new Set<string>());
		const selectionVersion = useRef(0);
		const sessionEpoch = useRef(0);
		const switching = useRef(false);
		const commands = useRef(Promise.resolve());

		const positionSurface = useCallback(() => {
			const state = workspace.getState();
			const selectedId = state.layout.selection.panel;
			const target = selectedId
				? slots.current.get(selectedId)
				: undefined;
			if (target && surface.parentNode !== target)
				target.appendChild(surface);
		}, [surface, workspace]);

		const attach = useCallback(
			(id: string, node: HTMLDivElement | null) => {
				if (node) slots.current.set(id, node);
				else slots.current.delete(id);
				positionSurface();
			},
			[positionSurface],
		);

		const onTabsChange = useCallback(
			(snapshot: BrowserSurfaceTabs) => {
				const previousActive = latest.current?.activeTabId;
				latest.current = snapshot;
				if (ownerId === undefined) return;

				const state = workspace.getState();
				const records = getBrowserPanels(state);
				if (!records.length || records[0].config.toolId !== ownerId)
					return;

				const { actions } = state.layout;
				const selectedId = state.layout.selection.panel;
				const browserSelected = records.some(
					(record) => record.id === selectedId,
				);
				const byTab = new Map(
					records.map((record) => [record.config.tabId, record]),
				);
				for (const tabId of closed.current) {
					if (!snapshot.tabs.some((tab) => tab.tabId === tabId))
						closed.current.delete(tabId);
				}
				const tabs = snapshot.tabs.filter(
					(tab) =>
						!closing.current.has(tab.tabId) &&
						!closed.current.has(tab.tabId),
				);
				const liveIds = new Set(tabs.map((tab) => tab.tabId));
				const nextIds = new Map<string, string>();
				reconciling.current = true;
				try {
					if (snapshot.tabs.length === 0) {
						const first =
							records.find(
								(record) => record.id === selectedId,
							) ?? records[0];
						if (first.config.tabId) {
							actions.updatePanel(first.id, {
								config: { toolId: ownerId, tabId: undefined },
								name: "Browser",
								canClose: true,
							});
						}
						for (const record of records) {
							if (record.id !== first.id) {
								actions.updatePanel(record.id, {
									canClose: true,
								});
								actions.closePanel(record.id);
							}
						}
						return;
					}

					const initial = byTab.get(undefined);
					const initialPage =
						tabs.find(
							(tab) => tab.tabId === snapshot.activeTabId,
						) ?? tabs[0];
					const canClose = !snapshot.isRecording;
					for (const tab of tabs) {
						const record =
							byTab.get(tab.tabId) ??
							(tab === initialPage ? initial : undefined);
						const name = pageName(tab);
						if (record) {
							nextIds.set(tab.tabId, record.id);
							if (
								record.name !== name ||
								record.canClose !== canClose ||
								record.config.tabId !== tab.tabId
							) {
								actions.updatePanel(record.id, {
									name,
									canClose,
									config: {
										toolId: ownerId,
										tabId: tab.tabId,
									},
								});
							}
						} else {
							nextIds.set(
								tab.tabId,
								actions.spawnPanel(ROOM_PANEL_TYPES.BROWSER, {
									name,
									canClose,
									config: {
										toolId: ownerId,
										tabId: tab.tabId,
									},
								}),
							);
						}
					}
					for (const record of records) {
						if (
							(!record.config.tabId ||
								!liveIds.has(record.config.tabId)) &&
							!Array.from(nextIds.values()).includes(record.id)
						) {
							actions.updatePanel(record.id, { canClose: true });
							actions.closePanel(record.id);
						}
					}
					const activeId = nextIds.get(snapshot.activeTabId);
					const followRemote =
						browserSelected &&
						!switching.current &&
						(previousActive !== snapshot.activeTabId ||
							!selectedId ||
							!workspace.getState().layout.panels[selectedId]);
					const nextSelection = followRemote ? activeId : selectedId;
					if (
						nextSelection &&
						workspace.getState().layout.panels[nextSelection] &&
						workspace.getState().layout.selection.panel !==
							nextSelection
					) {
						actions.navigatePanel(nextSelection);
					}
				} finally {
					reconciling.current = false;
					positionSurface();
				}
			},
			[ownerId, positionSurface, workspace],
		);

		useLayoutEffect(() => {
			positionSurface();
			return workspace.subscribe((state, previous) => {
				if (reconciling.current) return;
				positionSurface();

				const last = getBrowserPanels(previous);
				const current = getBrowserPanels(state);
				if (last.length && !current.length) {
					selectionVersion.current += 1;
					sessionEpoch.current += 1;
					const formerTool = last[0].config.toolId;
					if (formerTool) {
						const closingTool = room.getTool(formerTool);
						closingTool?.setIsOpen(false);
						if (
							closingTool?.status === "LOADING" &&
							isBuiltInBrowserCall(closingTool.json)
						) {
							void closingTool.message
								?.saveToolExecution(
									closingTool,
									"The user closed the browser before the action finished.",
									"cancelled",
									closingTool.parameters,
								)
								.catch(() => {
									toast.error(
										"Could not finish the closed browser action.",
									);
								});
						}
					}
					latest.current = null;
					closing.current.clear();
					closed.current.clear();
					return;
				}

				for (const panel of last) {
					const tabId = panel.config.tabId;
					if (
						!tabId ||
						state.layout.panels[panel.id] ||
						closing.current.has(tabId)
					)
						continue;
					closing.current.add(tabId);
					const browser = latest.current;
					const epoch = sessionEpoch.current;
					commands.current = commands.current
						.then(async () => {
							if (epoch !== sessionEpoch.current) return;
							try {
								const anchor = getBrowserPanels(
									workspace.getState(),
								)[0];
								if (
									browser &&
									!latest.current?.isRecording &&
									anchor?.config.toolId ===
										panel.config.toolId
								) {
									const didClose =
										await browser.closeTab(tabId);
									if (
										didClose &&
										epoch === sessionEpoch.current
									)
										closed.current.add(tabId);
								}
							} finally {
								if (epoch === sessionEpoch.current) {
									closing.current.delete(tabId);
									if (latest.current)
										onTabsChange(latest.current);
								}
							}
						})
						.catch(() => {
							toast.error("Could not close the browser tab.");
						});
				}

				const selectedId = state.layout.selection.panel;
				const oldSelectedId = previous.layout.selection.panel;
				if (
					oldSelectedId &&
					isBrowserPanel(previous.layout.panels[oldSelectedId]) &&
					!state.layout.panels[oldSelectedId] &&
					current.length &&
					(!selectedId ||
						!isBrowserPanel(state.layout.panels[selectedId]))
				) {
					queueMicrotask(() => {
						const next = workspace.getState();
						if (next.layout.selection.panel !== selectedId) return;
						const remaining = getBrowserPanels(next);
						const active =
							remaining.find(
								(panel) =>
									panel.config.tabId ===
									latest.current?.activeTabId,
							) ?? remaining[0];
						if (active)
							next.layout.actions.navigatePanel(active.id);
					});
				}
				if (selectedId === oldSelectedId) return;
				const version = ++selectionVersion.current;
				const selected = selectedId
					? state.layout.panels[selectedId]
					: undefined;
				if (!isBrowserPanel(selected) || !selected.config.tabId) return;
				const tabId = selected.config.tabId;
				commands.current = commands.current
					.then(async () => {
						const browser = latest.current;
						if (
							version !== selectionVersion.current ||
							!browser ||
							tabId === browser.activeTabId
						)
							return;
						switching.current = true;
						try {
							if (
								(await browser.switchTab(tabId)) ||
								version !== selectionVersion.current
							)
								return;
							const latestState = workspace.getState();
							const activeId = latest.current?.activeTabId;
							const active = getBrowserPanels(latestState).find(
								(panel) => panel.config.tabId === activeId,
							);
							if (active)
								latestState.layout.actions.navigatePanel(
									active.id,
								);
						} finally {
							switching.current = false;
						}
					})
					.catch(() => {
						toast.error("Could not switch browser tabs.");
					});
			});
		}, [onTabsChange, positionSurface, room, workspace]);

		const toolId = tool?.id;
		const onComplete = useCallback<BrowserSurfaceHost["onComplete"]>(
			async (result, status, parameters = {}) => {
				const liveTool = toolId ? room.getTool(toolId) : null;
				if (toolId && !liveTool)
					throw new Error("Browser tool is no longer available");
				if (liveTool?.pendingAction) {
					await decideAgentToolAction(
						liveTool,
						status === "success" ? "respond" : "reject",
						result,
					);
				} else if (liveTool?.message) {
					if (!["LOADING", "INITIAL"].includes(liveTool.status))
						return;
					await liveTool.message.saveToolExecution(
						liveTool,
						JSON.stringify(result).replace(/</g, "\\u003c"),
						status === "paused" ? "cancelled" : status,
						parameters,
					);
					if (status === "success" && liveTool.status !== "SUCCESS")
						throw new Error("Could not complete the browser tool");
				}
				if (
					status === "success" &&
					result.returnToPlayground === true
				) {
					if (liveTool) liveTool.closeTool();
					else removeBrowserPanels(room.workbench.getState(), "");
				}
			},
			[room, toolId],
		);

		// Snapshot the arguments for each instruction. Tool results
		// update the chat store, but must not restart the live browser.
		const context = useMemo<McpToolContext>(() => {
			const current = ownerId ? room.getTool(ownerId) : null;
			const json = current?.json;
			return {
				type: "MCP",
				id: ownerId ?? "",
				message: current?.message?.id ?? "",
				name: json?.name ?? "",
				originalName: json?.original_name ?? "",
				roomId: room.roomId,
				projectId: getToolAppId(json?._meta),
				parameters: { ...current?.parameters },
			};
		}, [ownerId, room]);

		return (
			<BrowserWorkspaceContext.Provider value={attach}>
				{children}
				{ownerId !== undefined &&
					room.insightId &&
					createPortal(
						<Suspense fallback={<Skeleton className="size-full" />}>
							<BrowserSurface
								key={room.roomId}
								host={{
									context,
									insightId: room.insightId,
									cancelled: tool?.status === "CANCELLED",
									engineId: room.model?.engine_id,
									onTabsChange,
									onComplete,
								}}
							/>
						</Suspense>,
						surface,
					)}
			</BrowserWorkspaceContext.Provider>
		);
	},
);
