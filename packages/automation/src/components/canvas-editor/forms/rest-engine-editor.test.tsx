// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { emptyRestEngineDraft } from "../../../api";
import { RestEngineEditor } from "./rest-engine-editor";

// The engine-name field pulls in the Monaco editor, which cannot load in a test.
vi.mock("@semoss/shared", () => ({ NewEngineInput: () => null }));

let root: Root;
let container: HTMLDivElement;
const onChange = vi.fn();

async function renderEditor(engineId?: string) {
	await act(async () =>
		root.render(
			<RestEngineEditor
				draft={{
					...emptyRestEngineDraft(),
					name: "Repo",
					description: "Reads a repository",
					baseUrl: "https://api.example.com",
					path: "/old",
				}}
				onChange={onChange}
				engineId={engineId}
			/>,
		),
	);
}

function button(label: string) {
	return Array.from(document.querySelectorAll("button")).find(
		(element) => element.textContent?.trim() === label,
	);
}

async function importCurl() {
	const box = document.querySelector<HTMLTextAreaElement>(
		"textarea[aria-label='cURL command']",
	);
	const setValue = Object.getOwnPropertyDescriptor(
		HTMLTextAreaElement.prototype,
		"value",
	)?.set;
	await act(async () => {
		setValue?.call(box, "curl https://api.example.com/new");
		box?.dispatchEvent(new Event("input", { bubbles: true }));
	});
	await act(async () => button("Import")?.click());
}

describe("RestEngineEditor cURL import", () => {
	beforeEach(() => {
		vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
		container = document.createElement("div");
		document.body.append(container);
		root = createRoot(container);
		vi.clearAllMocks();
	});

	afterEach(async () => {
		await act(async () => root.unmount());
		container.remove();
		vi.unstubAllGlobals();
	});

	it("fills a new engine straight away", async () => {
		await renderEditor();
		await importCurl();
		expect(onChange).toHaveBeenCalledWith(
			expect.objectContaining({ path: "/new" }),
		);
	});

	it("asks on the page, not in a popup, before replacing a saved engine's call", async () => {
		const confirm = vi.fn(() => true);
		vi.stubGlobal("confirm", confirm);
		await renderEditor("engine-1");
		await importCurl();

		expect(confirm).not.toHaveBeenCalled();
		expect(onChange).not.toHaveBeenCalled();
		expect(document.body.textContent).toContain(
			"Replace this engine's call?",
		);

		await act(async () => button("Replace")?.click());
		expect(onChange).toHaveBeenCalledWith(
			expect.objectContaining({ path: "/new" }),
		);
		expect(document.body.textContent).not.toContain(
			"Replace this engine's call?",
		);
	});

	it("keeps the saved call when the user cancels", async () => {
		await renderEditor("engine-1");
		await importCurl();
		await act(async () => button("Cancel")?.click());
		expect(onChange).not.toHaveBeenCalled();
	});
});
