import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { FILE_PANEL_EVENTS, type FilePanelMode } from "@semoss/panels";
import { createWorkbenchStore, WorkbenchProvider } from "@semoss/workbench";
import { useSmssJsonSaved } from "./use-smss-json-saved";

const PROJECT: FilePanelMode = { type: "APP", app: "project-1" };
const ENGINE: FilePanelMode = { type: "ENGINE", engine: "engine-1" };

/** A workbench with the hook mounted in it, and a way to save a file there. */
const setup = (mode: FilePanelMode) => {
	const workbench = createWorkbenchStore({ components: {} });
	const refresh = vi.fn();
	renderHook(() => useSmssJsonSaved(mode, refresh), {
		wrapper: ({ children }: { children: ReactNode }) => (
			<WorkbenchProvider store={workbench}>{children}</WorkbenchProvider>
		),
	});

	return {
		refresh,
		saved: (scope: string, path: string) =>
			workbench
				.getState()
				.events.actions.emit(FILE_PANEL_EVENTS.FILE_SAVED, {
					scope,
					path,
				}),
	};
};

describe("useSmssJsonSaved", () => {
	it("reads the project again when its smss.json is saved", () => {
		const { refresh, saved } = setup(PROJECT);

		saved("APP:project-1", "smss.json");

		expect(refresh).toHaveBeenCalledOnce();
	});

	it("takes the path with a leading slash too, as a panel opened by path has it", () => {
		const { refresh, saved } = setup(ENGINE);

		saved("ENGINE:engine-1", "/smss.json");

		expect(refresh).toHaveBeenCalledOnce();
	});

	it("ignores other files, and an smss.json that is not at the root", () => {
		const { refresh, saved } = setup(PROJECT);

		saved("APP:project-1", "client/src/App.tsx");
		saved("APP:project-1", "portals/smss.json");

		expect(refresh).not.toHaveBeenCalled();
	});

	it("ignores another resource's smss.json", () => {
		// one dock can show files of several scopes
		const { refresh, saved } = setup(PROJECT);

		saved("APP:project-2", "smss.json");
		saved("ENGINE:engine-1", "smss.json");

		expect(refresh).not.toHaveBeenCalled();
	});
});
