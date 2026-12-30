import { renderHook } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { DEFAULT_PLATFORM_THEME } from "@semoss/shared";
import type { SlashCommand } from "@/components/common/lexical/slash-command/types";
import type { MCPOverlayTab } from "@/components/mcp/mcp-overlay";
import type { NewRoomWorkbenchPanels } from "@/features/workbench/use-workbench-panels";
import { RoomStore } from "@/stores/room/room.store";
import { RootStore } from "@/stores/root/root.store";
import { useRoomSlashCommands } from "./use-room-slash-commands";

vi.mock("@semoss/i18n", () => ({
	useTranslation: () => ({ t: (key: string) => key }),
	getI18n: () => ({ t: (key: string) => key }),
}));

/** The commands a draft's composer offers. */
const getCommands = (
	newRoomPanels: NewRoomWorkbenchPanels,
	onOpenMcpOverlay: (tab: MCPOverlayTab) => void = vi.fn(),
): SlashCommand[] => {
	const room = new RoomStore({
		theme: new RootStore(DEFAULT_PLATFORM_THEME.playground).theme,
		roomId: "slash-commands",
		panelComponents: {},
	});
	const { result } = renderHook(() =>
		useRoomSlashCommands({
			room: room,
			newRoomPanels: newRoomPanels,
			onOpenMcpOverlay: onOpenMcpOverlay,
			onAttachFiles: vi.fn(),
			onSwitchToAgent: vi.fn(),
			canChooseAgent: false,
			prompts: [],
			onRunPrompt: vi.fn(),
		}),
	);
	return result.current;
};

/** The commands a draft's composer offers, by id. */
const getCommandIds = (newRoomPanels: NewRoomWorkbenchPanels): string[] =>
	getCommands(newRoomPanels).map((cmd) => cmd.id);

test("a draft's slash menu leaves out panels that wait for its room while it prepares", () => {
	const connectors = new RoomStore({
		theme: new RootStore(DEFAULT_PLATFORM_THEME.playground).theme,
		roomId: "new-room",
		panelComponents: {},
	}).connectors;
	const newRoomPanels = { onOpenPanel: vi.fn(), isBusy: true, connectors };
	const busyIds = getCommandIds(newRoomPanels);
	expect(busyIds).toContain("settings");
	expect(busyIds).not.toContain("files");
	expect(busyIds).not.toContain("activity");
	// skills can be added before the first message, as tools can
	expect(busyIds).toEqual(expect.arrayContaining(["toolbox", "skills"]));
	// outside a room there are no room actions
	expect(busyIds).not.toContain("favorite");

	const readyIds = getCommandIds({ ...newRoomPanels, isBusy: false });
	expect(readyIds).toEqual(expect.arrayContaining(["files", "activity"]));
});

test("the skills command opens the picker on its Skills tab", () => {
	const { connectors } = new RoomStore({
		theme: new RootStore(DEFAULT_PLATFORM_THEME.playground).theme,
		roomId: "new-room",
		panelComponents: {},
	});
	const onOpenMcpOverlay = vi.fn();
	const commands = getCommands(
		{ onOpenPanel: vi.fn(), isBusy: false, connectors },
		onOpenMcpOverlay,
	);
	commands.find(({ id }) => id === "skills")?.onExecute();
	expect(onOpenMcpOverlay).toHaveBeenCalledExactlyOnceWith("SKILLS");
});
