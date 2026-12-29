import "../testing-get-animations";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { parseMailPage } from "./mail.parsers";
import type { MailFolder } from "./mail.types";
import { MailboxView, type MailboxViewProps } from "./mailbox-view";

const mocks = vi.hoisted(() => ({
	insightId: "origin",
	messages: [] as unknown[],
	pageError: null as { kind: string; message: string } | null,
	loadMore: vi.fn(),
	reload: vi.fn(),
	hasMore: false,
	// what the view last asked its pages for
	pageOptions: undefined as unknown,
	// the whole-listing read behind Select All
	readThreads: vi.fn(),
	readWithSubfolders: vi.fn(),
	readCheckedFolders: vi.fn(),
	// where the read of the mailbox's folders stands, why it failed, and its own way to read again
	foldersStatus: "ready",
	inboxChildren: 0 as number | undefined,
	otherFolders: [] as MailFolder[],
	childrenByParent: {} as Record<string, MailFolder[]>,
	foldersError: null as { kind: string; message: string } | null,
	reloadFolders: vi.fn(),
}));
vi.mock("@semoss/sdk/react", () => ({
	useInsight: () => ({ insightId: mocks.insightId }),
}));
vi.mock("@semoss/i18n", () => ({
	useTranslation: () => ({
		t: (key: string, values?: { folder?: string }) => {
			if (key === "mail.selectFolder") return `Select ${values?.folder}`;
			if (key === "mail.backTo") return `Back to ${values?.folder}`;
			return key === "mail.inbox" ? "Inbox" : key;
		},
		i18n: { language: "en", dir: () => "ltr" },
	}),
}));
vi.mock("../core/use-connector-query", () => ({
	useConnectorQuery: (
		pixel: string | null,
		parse: (raw: unknown) => unknown,
	) => {
		const parentId = pixel?.match(/parentId=\["([^"]+)"\]/)?.[1];
		const folders = parentId
			? (mocks.childrenByParent[parentId] ?? [])
			: [
					{
						id: "real-inbox",
						name: "Inbox",
						depth: 0,
						wellKnownName: "inbox",
						childFolderCount: mocks.inboxChildren,
					},
					...mocks.otherFolders,
				];
		return {
			data:
				pixel?.includes("ListMailFolders") &&
				mocks.foldersStatus === "ready"
					? parse({
							parentId,
							folders,
							count: folders.length,
							hasMore: false,
						})
					: null,
			status: pixel ? mocks.foldersStatus : "idle",
			error: mocks.foldersError,
			isRefreshing: false,
			reload: mocks.reloadFolders,
		};
	},
}));
vi.mock("./mail-subfolder-threads", () => ({
	readMailThreadsWithSubfolders: (...args: unknown[]) =>
		mocks.readWithSubfolders(...args),
	readCheckedMailFolders: (...args: unknown[]) =>
		mocks.readCheckedFolders(...args),
}));
vi.mock("./use-mail-pages", () => ({
	readMailThreads: (...args: unknown[]) => mocks.readThreads(...args),
	useMailPages: (options: unknown) => {
		mocks.pageOptions = options;
		return {
			data: mocks.messages,
			status: "ready",
			error: null,
			isRefreshing: false,
			reload: mocks.reload,
			loadMore: mocks.loadMore,
			pageError: mocks.pageError,
			hasMore: mocks.hasMore,
		};
	},
}));
let root: Root;
let container: HTMLDivElement;
const render = async (props: Partial<MailboxViewProps> = {}) => {
	await act(async () =>
		root.render(
			<MailboxView
				provider="microsoft"
				showHeader={false}
				presentation="compact"
				{...props}
			/>,
		),
	);
};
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
	vi.clearAllMocks();
	mocks.insightId = "origin";
	mocks.messages = parseMailPage({
		messages: [{ id: "m1", subject: "A long subject", fromName: "Sender" }],
	}).messages;
	mocks.pageError = null;
	mocks.hasMore = false;
	mocks.foldersStatus = "ready";
	mocks.inboxChildren = 0;
	mocks.otherFolders = [];
	mocks.childrenByParent = {};
	mocks.foldersError = null;
	container = document.createElement("div");
	document.body.append(container);
	root = createRoot(container);
});
afterEach(async () => {
	await act(async () => root.unmount());
	container.remove();
	vi.unstubAllGlobals();
});

it("leads each row with its sender and narrows the list where the host gives it a page", async () => {
	mocks.messages = parseMailPage({
		messages: [
			{
				id: "m1",
				subject: "Budget",
				fromName: "Ava Reed",
				from: "ava@test.com",
			},
		],
	}).messages;
	const attachmentsToggle = () =>
		[...container.querySelectorAll("button")].find(
			(button) => button.textContent === "mail.hasAttachments",
		);
	// elsewhere a row keeps its mail icon and the list its two toggles
	await render({ presentation: "default" });
	expect(container.querySelector('[data-slot="avatar"]')).toBeNull();
	expect(attachmentsToggle()).toBeUndefined();

	await render({ presentation: "page" });
	// who the email is from stands where the mail icon was
	expect(container.querySelector('[data-slot="avatar"]')?.textContent).toBe(
		"AR",
	);
	// with no picture until the host has one to give for the sender's address
	expect(container.querySelector('[data-slot="avatar"] img')).toBeNull();
	await render({
		presentation: "page",
		getPersonPhotoUrl: (person) => `/photo/${person.email}`,
	});
	expect(
		container
			.querySelector('[data-slot="avatar"] img')
			?.getAttribute("src"),
	).toBe("/photo/ava@test.com");
	expect(
		container.querySelector('[placeholder="mail.fromFilter"]'),
	).not.toBeNull();
	expect(
		container.querySelector('[aria-label="mail.received"]'),
	).not.toBeNull();
	expect(mocks.pageOptions).toMatchObject({
		search: "",
		from: "",
		sinceDays: undefined,
	});
	expect(attachmentsToggle()?.getAttribute("aria-pressed")).toBe("false");
	await act(async () => attachmentsToggle()?.click());
	// asked for in Outlook's own search syntax
	expect(mocks.pageOptions).toMatchObject({ search: "hasattachment:true" });
	expect(attachmentsToggle()?.getAttribute("aria-pressed")).toBe("true");
});

it("shows on the folder picker that the mailbox's folders are still being read", async () => {
	const spinner = () =>
		container.querySelector(
			'button[aria-label="mail.folderPicker"] [aria-label="Loading"]',
		);
	await render();
	expect(spinner()).toBeNull();
	// before the read starts and while it runs, the inbox is the only folder known
	for (const status of ["idle", "loading"]) {
		mocks.foldersStatus = status;
		await render();
		expect(spinner()).not.toBeNull();
	}
	// a listing that could not be read is not on its way
	mocks.foldersStatus = "error";
	await render();
	expect(spinner()).toBeNull();
});

it("says in the folder picker why the mailbox's folders could not be read, and reads them again from there", async () => {
	const retry = () =>
		[...document.body.querySelectorAll("button")].find(
			(button) => button.textContent === "common.retry",
		);
	mocks.foldersStatus = "error";
	mocks.foldersError = { kind: "other", message: "Graph is down" };
	await render();
	await act(async () =>
		container
			.querySelector<HTMLButtonElement>(
				'button[aria-label="mail.folderPicker"]',
			)
			?.click(),
	);
	expect(document.body.textContent).toContain("mail.foldersLoadError");
	await act(async () => retry()?.click());
	// the folders are read again, not the mail under them
	expect(mocks.reloadFolders).toHaveBeenCalledOnce();
	expect(mocks.reload).not.toHaveBeenCalled();

	// signed out, the mailbox's own prompt says what to do
	mocks.foldersStatus = "signedOut";
	mocks.foldersError = { kind: "signIn", message: "Sign in" };
	await render();
	expect(document.body.textContent).not.toContain("mail.foldersLoadError");
	expect(retry()).toBeUndefined();
});

it("keeps the browser mounted while handing a provider-bound selection to the host", async () => {
	const onOpenItem = vi.fn();
	const onAddToContext = vi.fn();
	const onControlsChange = vi.fn();
	await render({ onOpenItem, onAddToContext, onControlsChange });
	const row = container.querySelector<HTMLButtonElement>(
		'[data-item-key="message:m1"]',
	);
	await act(async () => row?.click());
	expect(onOpenItem).toHaveBeenCalledWith(
		expect.objectContaining({
			provider: "microsoft",
			kind: "message",
			itemKey: "message:m1",
			message: expect.objectContaining({ id: "m1" }),
		}),
	);
	expect(container.querySelector('[data-item-key="message:m1"]')).toBe(row);
	expect(container.textContent).toContain("mail.filters");
	expect(
		container.querySelector('button[aria-label="common.refresh"]'),
	).toBeNull();
	expect(onControlsChange).toHaveBeenLastCalledWith(
		expect.objectContaining({
			refresh: expect.objectContaining({
				onRefresh: expect.any(Function),
			}),
		}),
	);
	expect(row?.textContent?.indexOf("Sender")).toBeLessThan(
		row?.textContent?.indexOf("A long subject") ?? 0,
	);
});

it("imports the selected Outlook list email before adding it to chat", async () => {
	const importMail = vi.fn().mockResolvedValue(undefined);
	const addFile = vi.fn();
	await render({
		onAddMailToContext: importMail,
		onAddToContext: addFile,
	});
	const action = container.querySelector<HTMLButtonElement>(
		'button[aria-label="actions.named"]',
	);
	expect(action).not.toBeNull();
	await act(async () => action?.click());
	expect(importMail).toHaveBeenCalledExactlyOnceWith("m1");
	expect(addFile).not.toHaveBeenCalled();
});

it("says a thread the host holds is held on each of its rows, in place of offering to save it", async () => {
	mocks.messages = parseMailPage({
		messages: [
			{ id: "m1", subject: "Held", conversationId: "c1" },
			{ id: "m2", subject: "Re: Held", conversationId: "c1" },
			{ id: "m3", subject: "Free" },
		],
	}).messages;
	await render({
		presentation: "default",
		savedItems: {
			isSaved: (itemKey) => itemKey === "conversation:c1",
			label: "In the host",
		},
	});
	const held = () =>
		container.querySelectorAll('[role="img"][title="In the host"]');
	// the translation stand-in answers a key: this one is the save label with the email's subject
	const offered = () =>
		container.querySelectorAll('li button[aria-label="actions.named"]');
	expect(held()).toHaveLength(1);
	expect(offered()).toHaveLength(1);

	// with conversations off each email is a row, and a save still takes its whole thread
	const conversations = Array.from(container.querySelectorAll("button")).find(
		(button) => button.textContent === "mail.conversations",
	);
	await act(async () => conversations?.click());
	expect(held()).toHaveLength(2);
	expect(offered()).toHaveLength(1);
});

it("restores the origin row on return, waits while hidden, and does not refocus unchanged requests", async () => {
	await render({
		isVisible: false,
		focusItem: { itemKey: "message:m1", requestId: 1 },
	});
	const row = container.querySelector<HTMLButtonElement>(
		'[data-item-key="message:m1"]',
	);
	expect(document.activeElement).not.toBe(row);
	await render({
		isVisible: true,
		focusItem: { itemKey: "message:m1", requestId: 1 },
	});
	expect(document.activeElement).toBe(row);
	const search = container.querySelector<HTMLInputElement>("input");
	await act(async () => search?.focus());
	await render({ focusItem: { itemKey: "message:m1", requestId: 1 } });
	expect(document.activeElement).toBe(search);
	await render({ focusItem: { itemKey: "message:m1", requestId: 2 } });
	expect(document.activeElement).toBe(row);
});

it("focuses the browser list when the requested row is gone and other rows remain", async () => {
	await render({
		focusItem: { itemKey: "message:removed", requestId: 1 },
	});
	const list = container.querySelector("ul");
	expect(list?.querySelector('[data-item-key="message:m1"]')).not.toBeNull();
	expect(document.activeElement).toBe(list);
	expect(list?.getAttribute("tabindex")).toBe("-1");
	expect(list?.className).toContain("focus-visible:outline-ring");
});

it("focuses the browser container when no list is available", async () => {
	mocks.messages = [];
	await render({
		focusItem: { itemKey: "message:removed", requestId: 1 },
	});
	expect(container.querySelector("ul")).toBeNull();
	expect(document.activeElement).toBe(container.firstElementChild);
});

it("keeps loaded rows after a failed next page and retries without restarting", async () => {
	mocks.hasMore = true;
	mocks.pageError = { kind: "other", message: "network" };
	await render();
	expect(
		container.querySelector('[data-item-key="message:m1"]'),
	).not.toBeNull();
	const retry = Array.from(container.querySelectorAll("button")).find(
		(button) => button.textContent === "common.retry",
	);
	await act(async () => retry?.click());
	expect(mocks.loadMore).toHaveBeenCalledOnce();
	expect(mocks.reload).not.toHaveBeenCalled();
});

it("allows another page when all previously returned raw rows were malformed", async () => {
	mocks.messages = [];
	mocks.hasMore = true;
	await render();
	const more = Array.from(container.querySelectorAll("button")).find(
		(button) => button.textContent === "common.showMore",
	);
	await act(async () => more?.click());
	expect(mocks.loadMore).toHaveBeenCalledOnce();
});

it("uses the existing sign-in flow when an additional page loses authentication", async () => {
	mocks.hasMore = true;
	mocks.pageError = { kind: "signIn", message: "sign in" };
	const onSignIn = vi.fn(async () => true);
	await render({ onSignIn });
	const signIn = Array.from(container.querySelectorAll("button")).find(
		(button) => button.textContent === "status.signIn",
	);
	await act(async () => signIn?.click());
	expect(onSignIn).toHaveBeenCalledOnce();
	expect(mocks.loadMore).toHaveBeenCalledOnce();
	expect(
		container.querySelector('[data-item-key="message:m1"]'),
	).not.toBeNull();
});

it("keeps Playground's inline refresh and toggle toolbar when optional controls are omitted", async () => {
	await render({ presentation: "default" });
	expect(
		container.querySelector('button[aria-label="common.refresh"]'),
	).not.toBeNull();
	expect(container.textContent).toContain("mail.unreadOnly");
	expect(container.textContent).toContain("mail.conversations");
	expect(container.textContent).not.toContain("mail.filters");
});

it("offers Select All only to a host that takes it, on a page of its own, and hands over the listing as it is narrowed", async () => {
	const selectAll = () =>
		[...container.querySelectorAll("button")].find(
			(button) => button.textContent === "mail.selectAll",
		);
	await render({ presentation: "page" });
	expect(selectAll()).toBeUndefined();
	const onSelectAll = vi.fn();
	await render({ presentation: "default", onSelectAll });
	expect(selectAll()).toBeUndefined();

	const threads = [{ conversationId: "c1", subject: "Budget" }];
	mocks.readThreads.mockResolvedValue({ threads, isCapped: true });
	await render({ presentation: "page", onSelectAll });
	await act(async () => selectAll()?.click());
	// read with what the list itself is read with, whatever its grouping
	const { isGrouped: _isGrouped, ...listing } = mocks.pageOptions as Record<
		string,
		unknown
	>;
	expect(mocks.readThreads).toHaveBeenCalledExactlyOnceWith(
		"origin",
		listing,
	);
	expect(onSelectAll).toHaveBeenCalledExactlyOnceWith({
		threads,
		isCapped: true,
		folderName: "Inbox",
	});

	// a listing that could not be read hands nothing over, and the button comes back
	mocks.readThreads.mockRejectedValue(new Error("Graph is busy"));
	await act(async () => selectAll()?.click());
	expect(onSelectAll).toHaveBeenCalledOnce();
	expect(selectAll()?.disabled).toBe(false);

	// nothing listed, nothing to take
	mocks.messages = [];
	await render({ presentation: "page", onSelectAll });
	expect(selectAll()?.disabled).toBe(true);
});

it("lets an empty Outlook parent offer its filtered subfolders only when requested", async () => {
	const selectAll = () =>
		[...container.querySelectorAll("button")].find(
			(button) => button.textContent === "mail.selectAll",
		);
	mocks.messages = [];
	mocks.inboxChildren = 2;
	const found = { threads: [], isCapped: false };
	mocks.readThreads.mockResolvedValue(found);
	const onSelectAll = vi.fn<NonNullable<MailboxViewProps["onSelectAll"]>>();
	await render({ presentation: "page", onSelectAll });
	expect(selectAll()?.disabled).toBe(false);
	await act(async () => selectAll()?.click());
	expect(mocks.readWithSubfolders).not.toHaveBeenCalled();
	const signal = new AbortController().signal;
	const { isGrouped: _isGrouped, ...listing } = mocks.pageOptions as Record<
		string,
		unknown
	>;
	await onSelectAll.mock.calls[0][0].readWithSubfolders?.(signal);
	expect(mocks.readWithSubfolders).toHaveBeenCalledExactlyOnceWith(
		"origin",
		listing,
		found,
		signal,
	);

	await render({ provider: "google", presentation: "page", onSelectAll });
	expect(selectAll()?.disabled).toBe(true);
});

const buttonWithText = (text: string) =>
	[...container.querySelectorAll("button")].find(
		(button) => button.textContent === text,
	);

const folderCheck = (path: string) =>
	container.querySelector<HTMLButtonElement>(
		`[role="checkbox"][aria-label="Select ${path}"]`,
	);

/** Invoices is known only to the current folder's direct-children endpoint. */
const offerMailboxFolders = () => {
	const child = (
		id: string,
		name: string,
		parentId: string,
		childFolderCount = 0,
	): MailFolder => ({ id, name, parentId, depth: 1, childFolderCount });
	const projects = child("p", "Projects", "inbox", 1);
	const invoices = child("i", "Invoices", "inbox");
	const plans = child("plans", "Plans", "p");
	mocks.inboxChildren = 2;
	mocks.otherFolders = [
		{ ...projects, parentId: "real-inbox", path: "Inbox/Projects" },
		{ ...plans, depth: 2, path: "Inbox/Projects/Plans" },
		{ id: "archive", name: "Archive", depth: 0, childFolderCount: 1 },
	];
	mocks.childrenByParent = {
		inbox: [projects, invoices],
		p: [plans],
		archive: [child("tax", "Tax", "archive")],
	};
};

const chooseInFolderPicker = async (name: string) => {
	await act(async () =>
		container
			.querySelector<HTMLButtonElement>(
				'button[aria-label="mail.folderPicker"]',
			)
			?.click(),
	);
	const button = [
		...document.body.querySelectorAll<HTMLElement>(
			'[role="treeitem"] [role="button"]',
		),
	].find((row) => row.textContent === name);
	expect(button).toBeDefined();
	await act(async () => button?.click());
};

const visibleFolderChecks = () =>
	container.querySelectorAll('[role="checkbox"]');

it("shows the selected folder's direct children and only mail when a child has no subfolders", async () => {
	offerMailboxFolders();
	await render({ presentation: "page", onSelectAll: vi.fn() });
	expect(visibleFolderChecks()).toHaveLength(2);
	expect(folderCheck("Inbox/Projects")).not.toBeNull();
	expect(folderCheck("Inbox/Invoices")).not.toBeNull();
	expect(folderCheck("Inbox/Projects/Plans")).toBeNull();
	expect(folderCheck("Archive")).toBeNull();
	await act(async () => buttonWithText("Projects")?.click());
	expect(mocks.pageOptions).toMatchObject({ folder: "p" });
	expect(visibleFolderChecks()).toHaveLength(1);
	expect(folderCheck("Inbox/Projects/Plans")).not.toBeNull();
	await act(async () => buttonWithText("Plans")?.click());
	expect(mocks.pageOptions).toMatchObject({ folder: "plans" });
	expect(visibleFolderChecks()).toHaveLength(0);
	expect(
		container.querySelector('section[aria-label="mail.subfolders"]'),
	).toBeNull();
	expect(
		container.querySelector('[data-item-key="message:m1"]'),
	).not.toBeNull();

	await chooseInFolderPicker("Archive");
	expect(mocks.pageOptions).toMatchObject({ folder: "archive" });
	expect(visibleFolderChecks()).toHaveLength(1);
	expect(folderCheck("Archive/Tax")).not.toBeNull();
	await act(async () => buttonWithText("Tax")?.click());
	expect(mocks.pageOptions).toMatchObject({ folder: "tax" });
	expect(
		container.querySelector('button[aria-label="mail.folderPicker"]')
			?.textContent,
	).toBe("Archive/Tax");
	const backToArchive = container.querySelector<HTMLButtonElement>(
		'button[aria-label="Back to Archive"]',
	);
	expect(backToArchive).not.toBeNull();
	await act(async () => backToArchive?.click());
	expect(mocks.pageOptions).toMatchObject({ folder: "archive" });
	expect(folderCheck("Archive/Tax")).not.toBeNull();
});

it("reviews checked direct children independently of the current mail filters or message detail", async () => {
	offerMailboxFolders();
	const found = {
		threads: [{ conversationId: "outside-the-current-search" }],
		isCapped: false,
		readWithSubfolders: vi.fn(),
	};
	mocks.readCheckedFolders
		.mockRejectedValueOnce(new Error("Folder temporarily unavailable"))
		.mockResolvedValueOnce(found);
	const onSelectAll = vi.fn<NonNullable<MailboxViewProps["onSelectAll"]>>();
	await render({ presentation: "page", onSelectAll });

	await act(async () => folderCheck("Inbox/Projects")?.click());
	expect(mocks.pageOptions).toMatchObject({ folder: "inbox" });
	await act(async () =>
		container
			.querySelector<HTMLButtonElement>('[data-item-key="message:m1"]')
			?.click(),
	);
	const back = container.querySelector<HTMLButtonElement>(
		'button[aria-label="Back to Inbox"]',
	);
	expect(back).not.toBeNull();
	await act(async () => back?.click());
	expect(folderCheck("Inbox/Projects")?.getAttribute("aria-checked")).toBe(
		"true",
	);
	await act(async () => buttonWithText("mail.hasAttachments")?.click());
	expect(mocks.pageOptions).toMatchObject({
		folder: "inbox",
		search: "hasattachment:true",
	});
	expect(folderCheck("Inbox/Projects")?.getAttribute("aria-checked")).toBe(
		"true",
	);
	expect(folderCheck("Inbox/Invoices")?.getAttribute("aria-checked")).toBe(
		"false",
	);
	await act(async () => folderCheck("Inbox/Invoices")?.click());
	expect(mocks.readCheckedFolders).not.toHaveBeenCalled();
	expect(onSelectAll).not.toHaveBeenCalled();

	await act(async () => buttonWithText("mail.reviewFolders")?.click());
	expect(mocks.readCheckedFolders).toHaveBeenCalledExactlyOnceWith(
		"origin",
		[
			expect.objectContaining({ id: "p" }),
			expect.objectContaining({ id: "i" }),
		],
		expect.any(AbortSignal),
	);
	expect(onSelectAll).not.toHaveBeenCalled();
	await act(async () => buttonWithText("mail.reviewFolders")?.click());
	expect(onSelectAll).toHaveBeenCalledExactlyOnceWith({
		...found,
		folderName: expect.stringMatching(/Inbox\/Projects.*Inbox\/Invoices/),
		wholeFolders: true,
	});
	expect(mocks.readThreads).not.toHaveBeenCalled();
	expect(found.readWithSubfolders).not.toHaveBeenCalled();
});

it.each(["insight change", "sign out", "folder change"])(
	"drops checked folders and discards a pending review on %s",
	async (change) => {
		offerMailboxFolders();
		let finish: () => void;
		mocks.readCheckedFolders.mockImplementationOnce(
			() =>
				new Promise((resolve) => {
					finish = () =>
						resolve({
							threads: [{ conversationId: "old-account" }],
							isCapped: false,
						});
				}),
		);
		const onSelectAll = vi.fn();
		await render({ presentation: "page", onSelectAll });
		await act(async () => folderCheck("Inbox/Projects")?.click());
		await act(async () => buttonWithText("mail.reviewFolders")?.click());
		expect(mocks.readCheckedFolders).toHaveBeenCalledOnce();
		const signal: AbortSignal = mocks.readCheckedFolders.mock.calls[0][2];
		if (change === "sign out") {
			mocks.foldersStatus = "signedOut";
			await render({ presentation: "page", onSelectAll });
			expect(folderCheck("Inbox/Projects")).toBeNull();
			mocks.foldersStatus = "ready";
		} else if (change === "folder change") {
			await chooseInFolderPicker("Archive");
			expect(
				folderCheck("Archive/Tax")?.getAttribute("aria-checked"),
			).toBe("false");
			expect(buttonWithText("mail.reviewFolders")).toBeUndefined();
			expect(signal.aborted).toBe(true);
			await chooseInFolderPicker("Inbox");
		} else {
			mocks.insightId = "new-account";
		}
		await render({ presentation: "page", onSelectAll });
		expect(signal.aborted).toBe(true);
		expect(
			folderCheck("Inbox/Projects")?.getAttribute("aria-checked"),
		).toBe("false");
		await act(async () => finish());
		expect(onSelectAll).not.toHaveBeenCalled();
	},
);
