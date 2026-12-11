import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { MailFolder } from "./mail.types";
import { MailFolderPicker } from "./mail-folder-picker";

vi.mock("@semoss/i18n", () => ({
	useTranslation: () => ({
		t: (key: string, options?: { count?: number; folder?: string }) =>
			options?.count !== undefined
				? `${key}:${options.count}`
				: options?.folder !== undefined
					? `${key}:${options.folder}`
					: key,
	}),
}));

const FOLDERS: MailFolder[] = [
	{ id: "inbox", name: "Inbox", depth: 0, unreadCount: 4 },
	{ id: "irs", name: "IRS", depth: 1, path: "Inbox/IRS" },
	{ id: "zoho", name: "Zoho", depth: 1, path: "Inbox/Zoho" },
	{ id: "receipts", name: "Receipts", depth: 2, path: "Inbox/Zoho/Receipts" },
	{ id: "archive", name: "Archive", depth: 0 },
];
let root: Root;
let container: HTMLDivElement;
const choose = vi.fn<(folderId: string) => void>();

const render = async (
	props: Partial<Parameters<typeof MailFolderPicker>[0]> = {},
) => {
	await act(async () =>
		root.render(
			<MailFolderPicker
				folders={FOLDERS}
				value="inbox"
				label="Inbox"
				onValueChange={choose}
				{...props}
			/>,
		),
	);
};
const open = async () => {
	const trigger = container.querySelector<HTMLButtonElement>(
		'button[aria-label="mail.folderPicker:Inbox"]',
	);
	expect(trigger).not.toBeNull();
	await act(async () => trigger?.click());
};
const tree = () => document.body.querySelector('[role="tree"]');
/** The tree's row for a folder, by the name it shows. */
const row = (name: string) =>
	Array.from(document.body.querySelectorAll('[role="treeitem"]')).find(
		(item) =>
			item.querySelector('[role="button"]')?.firstElementChild
				?.firstElementChild?.textContent === name,
	);
const names = () =>
	Array.from(document.body.querySelectorAll('[role="treeitem"]')).map(
		(item) =>
			item.querySelector('[role="button"]')?.firstElementChild
				?.firstElementChild?.textContent,
	);
/** The button under the tree that reads the folders not read yet. */
const moreButton = () =>
	Array.from(document.body.querySelectorAll("button")).find((button) =>
		["mail.showMoreFolders", "common.loadingMore"].includes(
			button.textContent ?? "",
		),
	);

beforeEach(() => {
	vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
	vi.stubGlobal(
		"ResizeObserver",
		class {
			observe() {}
			unobserve() {}
			disconnect() {}
		},
	);
	choose.mockReset();
	container = document.createElement("div");
	document.body.append(container);
	root = createRoot(container);
});
afterEach(async () => {
	await act(async () => root.unmount());
	container.remove();
	document.body.replaceChildren();
	vi.unstubAllGlobals();
});

it("opens on the inbox and its folders, the deeper ones closed", async () => {
	await render();
	expect(tree()).toBeNull();
	await open();
	expect(tree()).not.toBeNull();
	expect(names()).toEqual(["Inbox", "IRS", "Zoho", "Archive"]);
	expect(row("Inbox")?.getAttribute("aria-expanded")).toBe("true");
	expect(row("Zoho")?.getAttribute("aria-expanded")).toBe("false");
	expect(row("Archive")?.hasAttribute("aria-expanded")).toBe(false);
	expect(row("Inbox")?.getAttribute("aria-selected")).toBe("true");
});

it("opens and closes a folder that holds others with its chevron", async () => {
	await render();
	await open();
	const expand = row("Zoho")?.querySelector<HTMLButtonElement>(
		'button[aria-label="Expand"]',
	);
	await act(async () => expand?.click());
	expect(names()).toContain("Receipts");
	expect(row("Zoho")?.getAttribute("aria-expanded")).toBe("true");
	expect(choose).not.toHaveBeenCalled();

	const collapse = row("Zoho")?.querySelector<HTMLButtonElement>(
		'button[aria-label="Collapse"]',
	);
	await act(async () => collapse?.click());
	expect(names()).not.toContain("Receipts");
});

it("reads a nested folder picked and closes the tree", async () => {
	await render();
	await open();
	await act(async () =>
		row("Zoho")
			?.querySelector<HTMLButtonElement>('button[aria-label="Expand"]')
			?.click(),
	);
	await act(async () =>
		row("Receipts")?.querySelector<HTMLElement>('[role="button"]')?.click(),
	);
	expect(choose).toHaveBeenCalledWith("receipts");
	expect(tree()).toBeNull();
});

it("shows how many of a folder's emails nobody has opened", async () => {
	await render();
	await open();
	const inbox = row("Inbox");
	expect(inbox?.textContent).toContain("4");
	expect(inbox?.querySelector(".sr-only")?.textContent).toBe(
		"mail.unreadCount:4",
	);
	expect(row("IRS")?.querySelector(".sr-only")).toBeNull();
});

it("says the folders are still being read, on its button and under the tree, until they are in", async () => {
	const trigger = () =>
		container.querySelector('button[aria-label="mail.folderPicker:Inbox"]');
	const spinner = () => trigger()?.querySelector('[aria-label="Loading"]');
	await render({ isLoading: true });
	// on the closed picker, where it shows before anything is opened
	expect(spinner()).not.toBeNull();
	expect(trigger()?.getAttribute("aria-busy")).toBe("true");
	await open();
	expect(document.body.querySelector("output")?.textContent).toBe(
		"mail.loadingFolders",
	);

	await render();
	expect(spinner()).toBeNull();
	expect(trigger()?.hasAttribute("aria-busy")).toBe(false);
	expect(document.body.querySelector("output")).toBeNull();
	// the tree stays open for the folders that just came in
	expect(tree()).not.toBeNull();
});

it("says why the folders could not be read under the tree, and reads them again when asked", async () => {
	const onRetry = vi.fn();
	await render({
		error: { kind: "throttled", message: "Too many requests" },
		onRetry,
	});
	await open();
	expect(document.body.textContent).toContain("mail.foldersLoadError");
	expect(document.body.querySelector('[role="alert"]')?.textContent).toBe(
		"errors.throttled",
	);
	const retry = Array.from(document.body.querySelectorAll("button")).find(
		(button) => button.textContent === "common.retry",
	);
	await act(async () => retry?.click());
	expect(onRetry).toHaveBeenCalledTimes(1);
	// the tree stays open for the folders about to arrive
	expect(tree()).not.toBeNull();
	expect(choose).not.toHaveBeenCalled();

	// read after all: nothing is said of a failure any more
	await render();
	expect(document.body.textContent).not.toContain("mail.foldersLoadError");
	expect(document.body.querySelector('[role="alert"]')).toBeNull();
});

it("says nothing of more folders when the mailbox's were all read", async () => {
	await render();
	await open();
	expect(document.body.textContent).not.toContain("mail.foldersIncomplete");
	expect(moreButton()).toBeUndefined();
});

it("says folders are missing under the tree and reads more of them when asked", async () => {
	const load = vi.fn();
	await render({ more: { isLoading: false, error: null, load } });
	await open();
	// how many folders are shown so far, which is what changes when the new ones sit in a closed folder
	expect(document.body.textContent).toContain("mail.foldersIncomplete:5");
	expect(moreButton()?.textContent).toBe("mail.showMoreFolders");
	await act(async () => moreButton()?.click());
	expect(load).toHaveBeenCalledTimes(1);
	// the tree stays open for the folders about to arrive
	expect(tree()).not.toBeNull();
	expect(choose).not.toHaveBeenCalled();
});

it("holds the button while more folders are read, and says why they could not be", async () => {
	const load = vi.fn();
	await render({ more: { isLoading: true, error: null, load } });
	await open();
	expect(moreButton()?.textContent).toBe("common.loadingMore");
	expect(moreButton()?.disabled).toBe(true);
	expect(document.body.querySelector('[role="alert"]')).toBeNull();

	await render({
		more: {
			isLoading: false,
			error: { kind: "throttled", message: "Too many requests" },
			load,
		},
	});
	expect(document.body.querySelector('[role="alert"]')?.textContent).toBe(
		"errors.throttled",
	);
	// the folders already read stay, and the rest can be asked for again
	expect(names()).toEqual(["Inbox", "IRS", "Zoho", "Archive"]);
	expect(moreButton()?.disabled).toBe(false);
});
