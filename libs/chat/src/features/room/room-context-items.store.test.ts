import { describe, expect, test, vi } from "vitest";
import { ContextItemsStore } from "./room-context-items.store";

describe("ContextItemsStore", () => {
	test("queues a saved file for the next message once", () => {
		const contextItems = new ContextItemsStore();
		const file = {
			path: "/Email - Budget.md",
			name: "Email - Budget.md",
			service: "outlook-mail" as const,
		};
		contextItems.add(file);
		contextItems.add(file);
		expect(contextItems.items).toEqual([
			{
				id: "/Email - Budget.md",
				name: "Email - Budget.md",
				path: "/Email - Budget.md",
				service: "outlook-mail",
			},
		]);

		contextItems.remove("/Email - Budget.md");
		expect(contextItems.items).toEqual([]);
	});

	test("puts taken files back ahead of newer ones when a send fails", () => {
		const contextItems = new ContextItemsStore();
		contextItems.add({
			path: "q3.xlsx",
			name: "q3.xlsx",
			service: "onedrive",
		});
		const taken = contextItems.take();
		expect(contextItems.items).toEqual([]);

		contextItems.add({
			path: "deck.pptx",
			name: "deck.pptx",
			service: "teams-files",
		});
		contextItems.restore(taken);
		expect(contextItems.items.map((item) => item.path)).toEqual([
			"q3.xlsx",
			"deck.pptx",
		]);
	});

	test("a new room takes over the files its draft queued", () => {
		const draft = new ContextItemsStore();
		draft.add({ path: "notes.md", name: "notes.md" });
		const room = new ContextItemsStore();

		room.adopt(draft);

		expect(room.items.map((item) => item.path)).toEqual(["notes.md"]);
		expect(draft.items).toEqual([]);
	});

	test("keeps its snapshot when nothing changes and tells listeners once per change", () => {
		const contextItems = new ContextItemsStore();
		const listener = vi.fn();
		const stop = contextItems.subscribe(listener);
		const empty = contextItems.getSnapshot();

		contextItems.remove("missing");
		contextItems.restore([]);
		expect(contextItems.take()).toEqual([]);
		expect(contextItems.getSnapshot()).toBe(empty);
		expect(listener).not.toHaveBeenCalled();

		contextItems.add({ path: "a.md", name: "a.md" });
		const withA = contextItems.getSnapshot();
		contextItems.add({ path: "a.md", name: "a.md" });
		expect(contextItems.getSnapshot()).toBe(withA);
		expect(listener).toHaveBeenCalledTimes(1);
		expect(empty.items).toEqual([]);

		stop();
		contextItems.add({ path: "b.md", name: "b.md" });
		expect(listener).toHaveBeenCalledTimes(1);
	});
});
