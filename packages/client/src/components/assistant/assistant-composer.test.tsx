import {
	act,
	cleanup,
	fireEvent,
	render,
	screen,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createWorkbenchStore } from "@semoss/workbench";
import { AssistantStoreProvider } from "@/contexts/assistant.context";
import { createAssistantStore } from "@/stores/assistant/assistant.store";
import { AssistantComposer } from "./assistant-composer";

// The waiting list reads the backend and has its own tests; the usage meter
// reads the room's messages.
vi.mock("@semoss/shared", async (original) => ({
	...(await original<typeof import("@semoss/shared")>()),
	ChatWaitingMessages: () => null,
}));
vi.mock("./assistant-usage", () => ({ AssistantUsage: () => null }));

afterEach(cleanup);

/** Render the composer for an open room, with a stand-in for sending. */
const renderComposer = (working: boolean) => {
	const store = createAssistantStore({
		workbenchId: "test-workbench",
		workbench: createWorkbenchStore({ components: {} }),
	});
	let settle = (_ok: boolean) => {};
	const submit = vi.fn(
		() =>
			new Promise<boolean>((resolve) => {
				settle = resolve;
			}),
	);
	store.setState({
		insightId: "insight-1",
		roomId: "room-1",
		activeRunId: working ? "run-1" : null,
		// until its first pause or end, a watched run keeps this set
		isSending: working,
		isBusy: () => working,
		submit: submit,
	});
	render(
		<AssistantStoreProvider store={store}>
			<AssistantComposer />
		</AssistantStoreProvider>,
	);
	const box = screen.getByRole("textbox", {
		name: "Message the assistant",
	}) as HTMLTextAreaElement;
	return {
		store: store,
		submit: submit,
		box: box,
		/** Type a draft into the box. */
		type: (text: string) =>
			fireEvent.change(box, { target: { value: text } }),
		/** Answer the send in flight. */
		answer: (ok: boolean) => act(async () => settle(ok)),
	};
};

describe("assistant composer", () => {
	it("offers only Send while nothing works", () => {
		const { type } = renderComposer(false);
		type("Build the page");

		expect(
			screen.getByRole("button", { name: "Send message" }),
		).toBeEnabled();
		expect(screen.queryByRole("button", { name: "Send After" })).toBeNull();
		expect(screen.queryByRole("button", { name: "Stop run" })).toBeNull();
	});

	it("keeps Send, Send After and Stop usable while the assistant works", () => {
		const { box, type } = renderComposer(true);
		type("Use the 2026 numbers");

		expect(box).toBeEnabled();
		expect(
			screen.getByRole("button", { name: "Send message" }),
		).toBeEnabled();
		expect(
			screen.getByRole("button", { name: "Send After" }),
		).toBeEnabled();
		expect(screen.getByRole("button", { name: "Stop run" })).toBeEnabled();
	});

	it("steers with Enter and clears the draft only once the backend has it", async () => {
		const { box, submit, type, answer } = renderComposer(true);
		type("Use the 2026 numbers");

		fireEvent.keyDown(box, { key: "Enter" });
		expect(submit).toHaveBeenCalledWith(
			"Use the 2026 numbers",
			[],
			"steer",
		);
		// still in the box, and nothing else can be sent meanwhile
		expect(box.value).toBe("Use the 2026 numbers");
		expect(
			screen.getByRole("button", { name: "Send message" }),
		).toBeDisabled();
		fireEvent.keyDown(box, { key: "Enter" });
		expect(submit).toHaveBeenCalledTimes(1);

		await answer(true);
		expect(box.value).toBe("");
	});

	it("sends after the run with Alt+Enter or the button, and keeps a draft that was not taken", async () => {
		const { box, submit, type, answer } = renderComposer(true);
		type("Then send it");

		fireEvent.keyDown(box, { key: "Enter", altKey: true });
		expect(submit).toHaveBeenLastCalledWith("Then send it", [], "after");
		await answer(false);
		expect(box.value).toBe("Then send it");

		fireEvent.click(screen.getByRole("button", { name: "Send After" }));
		expect(submit).toHaveBeenCalledTimes(2);
		expect(submit).toHaveBeenLastCalledWith("Then send it", [], "after");
		await answer(true);
		expect(box.value).toBe("");
	});

	it("still inserts a line break with Shift+Enter", () => {
		const { box, submit, type } = renderComposer(true);
		type("One");
		fireEvent.keyDown(box, { key: "Enter", shiftKey: true });
		expect(submit).not.toHaveBeenCalled();
	});
});
