import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { MailFolderSelectionList } from "./mail-folder-selection-list";
import type { MailFolders } from "./use-mail-folders";

vi.mock("@semoss/i18n", () => ({
	useTranslation: () => ({
		t: (key: string, options?: { folder?: string; count?: number }) =>
			[key, options?.folder ?? options?.count]
				.filter((part) => part !== undefined)
				.join(" "),
	}),
}));

const folders: MailFolders = {
	status: "ready",
	folders: [
		{
			id: "old",
			name: "Old",
			depth: 1,
			path: "Inbox/Old",
			childFolderCount: 4,
		},
		{ id: "projects", name: "Projects", depth: 1, path: "Inbox/Projects" },
	],
	data: [],
	error: null,
	isRefreshing: false,
	reload: vi.fn(),
};
const onBrowse = vi.fn();
const onToggle = vi.fn();
const onReview = vi.fn();
let container: HTMLElement;
let root: Root;

const render = async (
	props: Partial<Parameters<typeof MailFolderSelectionList>[0]> = {},
) => {
	await act(async () =>
		root.render(
			<MailFolderSelectionList
				folders={folders}
				selected={new Set()}
				onBrowse={onBrowse}
				onToggle={onToggle}
				onReview={onReview}
				isReading={false}
				{...props}
			/>,
		),
	);
};

// the glass Checkbox is a `role="checkbox"` span rather than a `<button>`
const button = (name: string) => {
	const found = Array.from(
		container.querySelectorAll<HTMLButtonElement>(
			'button, [role="checkbox"]',
		),
	).find(
		(element) =>
			(element.getAttribute("aria-label") ?? element.textContent) ===
			name,
	);
	if (!found) throw new Error(`Missing button ${name}`);
	return found;
};

beforeEach(() => {
	vi.clearAllMocks();
	vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
	container = document.createElement("div");
	document.body.append(container);
	root = createRoot(container);
});
afterEach(async () => {
	await act(async () => root.unmount());
	container.remove();
	vi.unstubAllGlobals();
});

it("shows just the supplied subfolders as a flat list and clears the section for a leaf", async () => {
	await render();
	expect(button("mail.subfolders").getAttribute("aria-expanded")).toBe(
		"true",
	);
	expect(container.querySelectorAll("li")).toHaveLength(2);
	expect(container.querySelectorAll("li [aria-expanded]")).toHaveLength(0);
	expect(container.querySelectorAll('[role="checkbox"]')).toHaveLength(2);
	expect(button("Inbox/Projects").textContent).toBe("Projects");
	expect(button("Inbox/Old").textContent).toBe("Old");
	await render({ folders: { ...folders, folders: [] } });
	expect(container.childElementCount).toBe(0);
});

it("browses and checks independently and reviews the selected count even while the list is collapsed", async () => {
	await render();
	await act(async () => button("mail.selectFolder Inbox/Old").click());
	expect(onToggle).toHaveBeenCalledExactlyOnceWith(folders.folders[0]);
	expect(onBrowse).not.toHaveBeenCalled();
	await act(async () => button("Inbox/Projects").click());
	expect(onBrowse).toHaveBeenCalledExactlyOnceWith(folders.folders[1]);
	expect(onToggle).toHaveBeenCalledTimes(1);
	await render({ selected: new Set(["projects", "old"]) });
	expect(
		button("mail.selectFolder Inbox/Old").getAttribute("aria-checked"),
	).toBe("true");
	expect(
		button("mail.selectFolder Inbox/Projects").getAttribute("aria-checked"),
	).toBe("true");
	await act(async () => button("mail.subfolders").click());
	expect(button("mail.subfolders").getAttribute("aria-expanded")).toBe(
		"false",
	);
	expect(button("Inbox/Old").closest("[hidden]")).not.toBeNull();
	await act(async () => button("mail.reviewFolders 2").click());
	expect(onReview).toHaveBeenCalledTimes(1);
});

it("prevents additional review or checkbox actions during a read", async () => {
	await render({
		isReading: true,
		selected: new Set(["old"]),
	});
	expect(
		button("mail.selectFolder Inbox/Old").hasAttribute("data-disabled"),
	).toBe(true);
	expect(button("mail.reviewFolders 1").getAttribute("aria-disabled")).toBe(
		"true",
	);
	await act(async () => button("mail.reviewFolders 1").click());
	expect(onReview).not.toHaveBeenCalled();
	expect(button("mail.reviewFolders 1").getAttribute("aria-busy")).toBe(
		"true",
	);
	await render({ disabled: true, selected: new Set(["old"]) });
	expect(button("mail.reviewFolders 1").disabled).toBe(true);
	expect(
		button("mail.selectFolder Inbox/Old").hasAttribute("data-disabled"),
	).toBe(false);
});

it("offers recovery when folders cannot be read and defers to the mailbox on sign-out", async () => {
	await render({ folders: { ...folders, status: "loading" } });
	expect(container.querySelector("output")?.textContent).toBe(
		"mail.loadingFolders",
	);
	expect(container.querySelector('[role="checkbox"]')).toBeNull();
	await render({
		folders: {
			...folders,
			status: "error",
			error: { kind: "throttled", message: "Retry later" },
		},
	});
	expect(container.querySelector('[role="alert"]')?.textContent).toBeTruthy();
	await act(async () => button("common.retry").click());
	expect(folders.reload).toHaveBeenCalledOnce();
	await render({ folders: { ...folders, status: "signedOut" } });
	expect(container.childElementCount).toBe(0);
});

it("offers the next page after a pagination failure and shows when that page is loading", async () => {
	const load = vi.fn();
	await render({
		folders: {
			...folders,
			more: {
				isLoading: false,
				load,
				error: { kind: "throttled", message: "Retry later" },
			},
		},
	});
	expect(container.textContent).toContain("mail.foldersIncomplete 2");
	expect(container.querySelector('[role="alert"]')?.textContent).toBeTruthy();
	await act(async () => button("mail.showMoreFolders").click());
	expect(load).toHaveBeenCalledOnce();
	await render({
		folders: { ...folders, more: { isLoading: true, load, error: null } },
	});
	expect(button("common.loadingMore").disabled).toBe(true);
	expect(container.querySelector('[role="alert"]')).toBeNull();
});
