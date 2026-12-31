import { act, renderHook } from "@testing-library/react";
import { runInAction } from "mobx";
import { beforeEach, expect, test, vi } from "vitest";
import { DEFAULT_PLATFORM_THEME } from "@semoss/shared";
import { toast } from "@semoss/ui/toast";
import { RoomStore } from "@/stores/room/room.store";
import { ROOM_PANEL_TYPES } from "@/stores/room/room-sidebar";
import { RootStore } from "@/stores/root/root.store";
import { useNewRoom } from "./use-new-room";

const chat = vi.hoisted(() => ({
	createEmptyRoom: vi.fn(),
	closeRoom: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("@/hooks/use-chat", () => ({ useChat: () => ({ chat }) }));
let draft: RoomStore;
let prepared: RoomStore;
beforeEach(() => {
	vi.clearAllMocks();
	const theme = new RootStore(DEFAULT_PLATFORM_THEME.playground).theme;
	draft = new RoomStore({ theme, roomId: "temp", panelComponents: {} });
	draft.setOptions({ instructions: "Draft", mcp: [], predefinedPrompts: [] });
	prepared = new RoomStore({
		theme,
		roomId: "prepared",
		panelComponents: {},
	});
});

test("prepares only on demand, shares concurrent requests, and disposes an abandoned draft", async () => {
	let resolve: (room: RoomStore) => void = () => {};
	chat.createEmptyRoom.mockReturnValue(
		new Promise<RoomStore>((done) => {
			resolve = done;
		}),
	);
	const submitted = { current: false };
	const { result, unmount } = renderHook(() =>
		useNewRoom(draft, "agent", submitted),
	);
	expect(chat.createEmptyRoom).not.toHaveBeenCalled();
	let first: Promise<RoomStore | null> | undefined;
	act(() => {
		first = result.current.prepare();
		expect(result.current.prepare()).toBe(first);
	});
	expect(chat.createEmptyRoom).toHaveBeenCalledTimes(1);
	expect(chat.createEmptyRoom).toHaveBeenCalledWith(
		"agent",
		"",
		expect.objectContaining({
			instructions: "Draft",
			harnessType: "semoss",
		}),
		undefined,
	);
	await act(async () => {
		draft.openSidebarPanel(ROOM_PANEL_TYPES.CONFIGURATION, {}, "Settings");
		resolve(prepared);
		await first;
	});
	expect(result.current.room).toBe(prepared);
	expect(prepared.workbench.getState().layout.actions.getSnapshot()).toEqual(
		draft.workbench.getState().layout.actions.getSnapshot(),
	);
	await act(async () => {
		expect(await result.current.prepare()).toBe(prepared);
	});
	unmount();
	expect(chat.closeRoom).toHaveBeenCalledWith("prepared");
});

test("the prepared room's files follow the skills an agent chat has attached", async () => {
	const updateRoomOptions = vi
		.fn<RoomStore["updateRoomOptions"]>()
		.mockResolvedValue();
	const refreshFiles = vi.fn();
	runInAction(() => {
		prepared.updateRoomOptions = updateRoomOptions;
		prepared.refreshSidebarFileExplorer = refreshFiles;
	});
	chat.createEmptyRoom.mockResolvedValue(prepared);
	const decks = { skill_id: "decks", name: "Decks" };
	draft.setOptions({ skills: [decks] });
	const { result, rerender } = renderHook(
		({ mode }: { mode: "chat" | "agent" }) =>
			useNewRoom(draft, mode, { current: false }),
		{ initialProps: { mode: "agent" } },
	);
	await act(async () => {
		await result.current.prepare();
	});
	// it was prepared with these skills
	expect(updateRoomOptions).not.toHaveBeenCalled();

	draft.setOptions({ skills: [] });
	await act(async () => rerender({ mode: "agent" }));
	expect(updateRoomOptions).toHaveBeenLastCalledWith(
		expect.objectContaining({ skills: [], harnessType: "semoss" }),
	);
	expect(refreshFiles).toHaveBeenCalledTimes(1);

	// a chat without an agent keeps no skill files, so nothing is saved for it
	draft.setOptions({ skills: [decks] });
	await act(async () => rerender({ mode: "chat" }));
	expect(updateRoomOptions).toHaveBeenCalledTimes(1);

	await act(async () => rerender({ mode: "agent" }));
	expect(updateRoomOptions).toHaveBeenLastCalledWith(
		expect.objectContaining({ skills: [decks], harnessType: "semoss" }),
	);
	expect(refreshFiles).toHaveBeenCalledTimes(2);
});

test("failed preparation is retryable and submitted rooms survive unmount", async () => {
	chat.createEmptyRoom
		.mockRejectedValueOnce(new Error("Offline"))
		.mockResolvedValueOnce(prepared);
	const submitted = { current: false };
	const { result, unmount } = renderHook(() =>
		useNewRoom(draft, "chat", submitted),
	);
	await act(async () => {
		await result.current.prepare();
	});
	expect(result.current.hasError).toBe(true);
	await act(async () => {
		await result.current.prepare();
	});
	expect(result.current.hasError).toBe(false);
	submitted.current = true;
	unmount();
	expect(chat.closeRoom).not.toHaveBeenCalled();
});

test("a late preparation result is disposed after navigating away", async () => {
	let resolve: (room: RoomStore) => void = () => {};
	chat.createEmptyRoom.mockReturnValue(
		new Promise<RoomStore>((done) => {
			resolve = done;
		}),
	);
	const submitted = { current: false };
	const { result, unmount } = renderHook(() =>
		useNewRoom(draft, "chat", submitted),
	);
	let pending: Promise<RoomStore | null> | undefined;
	act(() => {
		pending = result.current.prepare();
	});
	unmount();
	await act(async () => {
		resolve(prepared);
		await pending;
	});
	expect(chat.closeRoom).toHaveBeenCalledWith("prepared");
});

test("a skills save that fails after the new chat was left is not reported", async () => {
	const notify = vi.spyOn(toast, "add").mockImplementation(() => "toast");
	const log = vi.spyOn(console, "error").mockImplementation(() => {});
	let failSave: (reason: Error) => void = () => {};
	runInAction(() => {
		prepared.updateRoomOptions = vi
			.fn<RoomStore["updateRoomOptions"]>()
			.mockRejectedValueOnce(new Error("Offline"))
			.mockImplementationOnce(
				() =>
					new Promise((_, reject) => {
						failSave = reject;
					}),
			);
	});
	chat.createEmptyRoom.mockResolvedValue(prepared);
	const { result, rerender, unmount } = renderHook(() =>
		useNewRoom(draft, "agent", { current: false }),
	);
	await act(async () => {
		await result.current.prepare();
	});
	draft.setOptions({ skills: [{ skill_id: "decks", name: "Decks" }] });
	await act(async () => rerender());
	expect(notify).toHaveBeenCalledTimes(1);

	draft.setOptions({ skills: [{ skill_id: "reports", name: "Reports" }] });
	await act(async () => rerender());
	unmount();
	await act(async () => failSave(new Error("Room closed")));
	expect(notify).toHaveBeenCalledTimes(1);
	notify.mockRestore();
	log.mockRestore();
});
