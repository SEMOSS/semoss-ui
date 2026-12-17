import { act, render, screen, waitFor } from "@testing-library/react";
import { useEffect } from "react";
import { expect, test, vi } from "vitest";
import type {
	BrowserSurfaceHost,
	BrowserSurfaceTabs,
} from "@semoss/browser-automation";
import {
	createWorkbenchStore,
	useWorkbench,
	WorkbenchProvider,
} from "@semoss/workbench";
import { ROOM_BROWSER_PANEL } from "@/components/room/panels/room-browser-panel";
import { RoomProvider } from "@/contexts/room.context";
import type { RoomStore } from "@/stores/room/room.store";
import { ROOM_PANEL_TYPES } from "@/stores/room/room-sidebar";
import { BrowserWorkspace } from "./browser-workspace";
import {
	getBrowserPanels,
	removeBrowserPanels,
} from "./browser-workspace-route";

const mock = vi.hoisted(() => ({
	host: null as BrowserSurfaceHost | null,
	mount: vi.fn(),
	unmount: vi.fn(),
	decide: vi.fn(),
}));

vi.mock("@semoss/browser-automation", () => ({
	BrowserSurface: ({ host }: { host: BrowserSurfaceHost }) => {
		mock.host = host;
		useEffect(() => {
			mock.mount();
			return () => {
				mock.unmount();
			};
		}, []);
		return <div>Shared browser surface</div>;
	},
}));

vi.mock("@/stores/message/agent-harness", () => ({
	decideAgentToolAction: mock.decide,
}));

vi.mock("@semoss/panels", () => ({
	FILE_PANEL_TYPES: { FILE_EXPLORER: "files" },
}));
vi.mock("@/utility/mcp-utils", () => ({ getToolAppId: () => "" }));

const pageA = {
	tabId: "tab-1",
	title: "Projects",
	url: "https://example.com/projects",
};
const pageB = {
	tabId: "tab-2",
	title: "Reports",
	url: "https://example.com/reports",
};

function SelectedPanel() {
	const panel = useWorkbench((state) => {
		const id = state.layout.selection.panel;
		return id ? state.layout.panels[id] : undefined;
	});
	if (panel?.type !== ROOM_PANEL_TYPES.BROWSER) return <div>Room files</div>;
	const Content = ROOM_BROWSER_PANEL.content;
	return typeof Content === "function" ? (
		<Content key={panel.id} id={panel.id} />
	) : null;
}

test("one native surface follows site selection, preserves Files focus, and reconciles remote closes", async () => {
	const workbench = createWorkbenchStore({
		components: {
			files: { name: "Files", content: () => null },
			[ROOM_PANEL_TYPES.BROWSER]: ROOM_BROWSER_PANEL,
		},
	});
	const { actions } = workbench.getState().layout;
	actions.loadSnapshot({
		tree: {
			type: "tabset",
			id: "main",
			size: 1,
			panelIds: [],
			activeId: null,
			enableDeleteWhenEmpty: false,
		},
		panels: {},
	});
	const files = actions.spawnPanel("files");
	const starter = actions.spawnPanel(ROOM_PANEL_TYPES.BROWSER, {
		config: { toolId: "" },
	});
	const room = {
		workbench,
		roomId: "room-test",
		insightId: "insight-test",
	} as RoomStore;
	render(
		<RoomProvider room={room}>
			<WorkbenchProvider store={workbench}>
				<BrowserWorkspace>
					<SelectedPanel />
				</BrowserWorkspace>
			</WorkbenchProvider>
		</RoomProvider>,
	);
	const surface = await screen.findByText("Shared browser surface");
	const switchTab = vi.fn(async (_id: string) => true);
	const closeTab = vi.fn(async (_id: string) => false);
	const pushTabs = (
		tabs: BrowserSurfaceTabs["tabs"],
		activeTabId: string,
		isRecording = false,
	) => {
		act(() =>
			mock.host?.onTabsChange({
				tabs,
				activeTabId,
				isRecording,
				switchTab,
				closeTab,
			}),
		);
	};
	const read = () => workbench.getState();
	pushTabs([pageA], pageA.tabId);
	expect(read().layout.panels[starter].name).toBe("Projects");

	act(() => actions.navigatePanel(files));
	pushTabs([pageA, pageB], pageB.tabId);
	expect(read().layout.selection.panel).toBe(files);
	expect(switchTab).not.toHaveBeenCalled();
	const reports = getBrowserPanels(read()).find(
		(panel) => panel.config.tabId === pageB.tabId,
	);
	if (!reports) throw new Error("Reports tab was not created");
	act(() => actions.navigatePanel(starter));
	await waitFor(() => expect(switchTab).toHaveBeenCalledWith(pageA.tabId));
	expect(screen.getByText("Shared browser surface")).toBe(surface);
	expect(mock.mount).toHaveBeenCalledTimes(1);

	pushTabs([pageA, pageB], pageA.tabId, true);
	expect(actions.canClose(reports.id)).toBe(false);
	pushTabs([pageA, pageB], pageA.tabId);
	await act(async () => {
		actions.closePanel(reports.id);
	});
	expect(closeTab).toHaveBeenCalledWith(pageB.tabId);
	const recovered = getBrowserPanels(read()).find(
		(panel) => panel.config.tabId === pageB.tabId,
	);
	if (!recovered)
		throw new Error("Rejected close did not restore the browser tab");
	pushTabs([pageA], pageA.tabId);
	expect(read().layout.panels[recovered.id]).toBeUndefined();
	expect(closeTab).toHaveBeenCalledTimes(1);
	expect(mock.unmount).not.toHaveBeenCalled();
});

test("the Browser tool returns the saved outcome and closes only its own panels", async () => {
	const workbench = createWorkbenchStore({
		components: {
			files: { name: "Files", content: () => null },
			[ROOM_PANEL_TYPES.BROWSER]: ROOM_BROWSER_PANEL,
		},
	});
	const { actions } = workbench.getState().layout;
	actions.loadSnapshot({
		tree: {
			type: "tabset",
			id: "main",
			size: 1,
			panelIds: [],
			activeId: null,
			enableDeleteWhenEmpty: false,
		},
		panels: {},
	});
	const files = actions.spawnPanel("files");
	actions.spawnPanel(ROOM_PANEL_TYPES.BROWSER, {
		config: { toolId: "record-tool" },
	});
	const tool = {
		id: "record-tool",
		json: { name: "record_browser_session" },
		parameters: { start_url: pageA.url },
		status: "INITIAL",
		message: {
			id: "request",
			saveToolExecution: vi.fn(async () => {
				tool.status = "SUCCESS";
			}),
		},
		closeTool: vi.fn(() =>
			removeBrowserPanels(workbench.getState(), tool.id),
		),
		setIsOpen: vi.fn(),
	};
	const room = {
		workbench,
		roomId: "room-test",
		insightId: "insight-test",
		getTool: () => tool,
	} as unknown as RoomStore;
	render(
		<RoomProvider room={room}>
			<WorkbenchProvider store={workbench}>
				<BrowserWorkspace>
					<SelectedPanel />
				</BrowserWorkspace>
			</WorkbenchProvider>
		</RoomProvider>,
	);
	await screen.findByText("Shared browser surface");
	expect(mock.host?.context.parameters.start_url).toBe(pageA.url);
	const result = {
		saved: true,
		returnToPlayground: true,
		recordingPath: "/playwright/project.json",
	};
	await act(async () =>
		mock.host?.onComplete(result, "success", tool.parameters),
	);
	expect(tool.message.saveToolExecution).toHaveBeenCalledWith(
		tool,
		JSON.stringify(result),
		"success",
		tool.parameters,
	);
	expect(getBrowserPanels(workbench.getState())).toHaveLength(0);
	expect(workbench.getState().layout.panels[files]).toBeDefined();
});
