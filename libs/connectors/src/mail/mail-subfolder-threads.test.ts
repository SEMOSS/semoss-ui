import { beforeEach, expect, it, vi } from "vitest";
import { runConnectorPixel } from "../core/connector-pixel";
import type { MailFolder } from "./mail.types";
import {
	readCheckedMailFolders,
	readMailThreadsWithSubfolders,
} from "./mail-subfolder-threads";

vi.mock("../core/connector-pixel", () => ({ runConnectorPixel: vi.fn() }));
const read = vi.mocked(runConnectorPixel);
const options = {
	provider: "microsoft" as const,
	folder: "inbox",
	search: "terms hasattachment:true",
	from: "ada",
	sinceDays: 7,
	unreadOnly: true,
};
const root = {
	threads: [{ conversationId: "shared", subject: "At root" }],
	isCapped: false,
};
const run = (signal = new AbortController().signal) =>
	readMailThreadsWithSubfolders("origin", options, root, signal);

beforeEach(() => {
	read.mockReset();
});

it("reads every page of immediate children and their descendants with the parent's filters, deduplicating by saved identity", async () => {
	read.mockResolvedValueOnce({
		parentId: "inbox",
		folders: [{ id: "nested", parentId: "inbox", childFolderCount: 1 }],
		hasMore: true,
	})
		.mockResolvedValueOnce({
			parentId: "inbox",
			folders: [
				{ id: "nested", parentId: "inbox", childFolderCount: 1 },
				{ id: "leaf", parentId: "inbox", childFolderCount: 0 },
			],
		})
		.mockResolvedValueOnce({
			messages: [{ id: "1", conversationId: "shared" }, { id: "shared" }],
		})
		.mockResolvedValueOnce({
			messages: [{ id: "2", conversationId: "leaf-only" }],
		})
		.mockResolvedValueOnce({
			parentId: "nested",
			folders: [
				{ id: "grandchild", parentId: "nested", childFolderCount: 0 },
			],
		})
		.mockResolvedValueOnce({
			messages: [{ id: "shared" }, { id: "grandchild-only" }],
			hasMore: true,
		})
		.mockResolvedValueOnce({ messages: [], hasMore: true });
	await expect(run()).resolves.toEqual({
		threads: [
			...root.threads,
			{ messageId: "shared" },
			{ conversationId: "leaf-only" },
			{ messageId: "grandchild-only" },
		],
		isCapped: true,
	});
	const requests = read.mock.calls.map(([pixel]) => pixel);
	expect(
		requests.filter((pixel) => pixel.includes("ListMailFolders")),
	).toEqual([
		'MicrosoftOutlookListMailFolders(limit=[500], parentId=["inbox"]);',
		'MicrosoftOutlookListMailFolders(limit=[500], offset=[1], parentId=["inbox"]);',
		'MicrosoftOutlookListMailFolders(limit=[500], parentId=["nested"]);',
	]);
	for (const request of requests.filter((pixel) =>
		pixel.includes("ListMail("),
	)) {
		expect(request).toContain("terms hasattachment:true");
		expect(request).toContain(
			'from=["<encode>ada</encode>"], sinceDays=[7], unreadOnly=[true]',
		);
		expect(request).not.toContain('folder=["inbox"]');
	}
});

it("keeps archive ids and continues into children even when the parent reached its cap", async () => {
	read.mockResolvedValueOnce({
		parentId: "archive:root",
		folders: [
			{
				id: "archive:folder",
				parentId: "archive:root",
				childFolderCount: 0,
			},
		],
	}).mockResolvedValueOnce({ messages: [{ id: "archive:message" }] });
	const result = await readMailThreadsWithSubfolders(
		"origin",
		{ ...options, folder: "archive:root" },
		{ ...root, isCapped: true },
		new AbortController().signal,
	);
	expect(result).toEqual({
		threads: [...root.threads, { messageId: "archive:message" }],
		isCapped: true,
	});
	expect(read.mock.calls[1][0]).toContain('folder=["archive:folder"]');
});

it.each([
	{ folders: [{ id: "unrelated" }] },
	{ parentId: "inbox", folders: [{ id: "unrelated", parentId: "another" }] },
	{ parentId: "inbox", folders: [], hasMore: true },
	{ parentId: "inbox", folders: [{ name: "Folder without an id" }] },
])(
	"rejects a partial or unscoped folder response before reading its mail",
	async (page) => {
		read.mockResolvedValueOnce(page);
		await expect(run()).rejects.toThrow();
		expect(read).toHaveBeenCalledOnce();
	},
);

it("propagates a descendant failure instead of confirming an incomplete selection", async () => {
	read.mockResolvedValueOnce({
		parentId: "inbox",
		folders: [{ id: "nested", parentId: "inbox" }],
	}).mockRejectedValueOnce(new Error("Graph is busy"));
	await expect(run()).rejects.toThrow("Graph is busy");
});

it("stops paging a subfolder when a selection is cancelled during its mail read", async () => {
	const controller = new AbortController();
	read.mockResolvedValueOnce({
		parentId: "inbox",
		folders: [{ id: "nested", parentId: "inbox" }],
	}).mockImplementationOnce(async () => {
		controller.abort();
		return { messages: [{ id: "first" }], hasMore: true };
	});
	await expect(run(controller.signal)).rejects.toMatchObject({
		name: "AbortError",
	});
	expect(read).toHaveBeenCalledTimes(2);
});

const checkedFolder = (id: string, childFolderCount?: number): MailFolder => ({
	id,
	name: id,
	depth: 0,
	childFolderCount,
});

it("reads each checked folder once without filters, then expands overlapping branches from the captured preview", async () => {
	const signal = new AbortController().signal;
	const parent = checkedFolder("parent", 2);
	const child = checkedFolder("child");
	const archive = checkedFolder("archive:folder", 0);
	read.mockResolvedValueOnce({
		messages: [
			{ id: "m1", conversationId: "shared", subject: "First subject" },
		],
	})
		.mockResolvedValueOnce({
			messages: [
				{
					id: "m2",
					conversationId: "shared",
					subject: "Other subject",
				},
				{ id: "m3", conversationId: "archive:message" },
			],
		})
		.mockResolvedValueOnce({ messages: [{ id: "archive:message" }] });

	const direct = await readCheckedMailFolders(
		"origin",
		[parent, child, archive, parent],
		signal,
	);
	expect(read.mock.calls).toEqual(
		[parent, child, archive].map(({ id }) => [
			`MicrosoftOutlookListMail(folder=["${id}"], limit=[100], offset=[0], includeBody=[false]);`,
			"origin",
		]),
	);
	expect(direct.threads).toEqual([
		{ conversationId: "shared", subject: "First subject" },
		{ conversationId: "archive:message" },
		{ messageId: "archive:message" },
	]);
	expect(direct.isCapped).toBe(false);

	read.mockResolvedValueOnce({
		parentId: "parent",
		folders: [
			{ id: "child", parentId: "parent", childFolderCount: 1 },
			{ id: "sibling", parentId: "parent", childFolderCount: 0 },
		],
	})
		.mockResolvedValueOnce({
			messages: [{ id: "m4", conversationId: "new-thread" }],
		})
		.mockResolvedValueOnce({
			parentId: "child",
			folders: [{ id: "leaf", parentId: "child", childFolderCount: 0 }],
		})
		.mockResolvedValueOnce({
			messages: [
				{ id: "m5", conversationId: "new-thread" },
				{ id: "leaf-mail" },
			],
			hasMore: true,
		})
		.mockResolvedValueOnce({ messages: [], hasMore: true });
	await expect(direct.readWithSubfolders?.(signal)).resolves.toEqual({
		threads: [
			...direct.threads,
			{ conversationId: "new-thread" },
			{ messageId: "leaf-mail" },
		],
		isCapped: true,
	});
	expect(read).toHaveBeenCalledTimes(8);
});

it("deduplicates archive emails across checked folders and offers no expansion for known leaves", async () => {
	read.mockResolvedValueOnce({
		messages: [{ id: "archive:1" }],
		hasMore: true,
	})
		.mockResolvedValueOnce({ messages: [], hasMore: true })
		.mockResolvedValueOnce({
			messages: [{ id: "archive:1" }, { id: "archive:2" }],
		});
	await expect(
		readCheckedMailFolders(
			"origin",
			[
				checkedFolder("archive:first", 0),
				checkedFolder("archive:second", 0),
			],
			new AbortController().signal,
		),
	).resolves.toEqual({
		threads: [{ messageId: "archive:1" }, { messageId: "archive:2" }],
		isCapped: true,
	});
});

it("rejects a checked-folder preview if a later folder cannot be read", async () => {
	read.mockResolvedValueOnce({
		messages: [{ id: "first" }],
	}).mockRejectedValueOnce(new Error("Graph is busy"));
	await expect(
		readCheckedMailFolders(
			"origin",
			[checkedFolder("one"), checkedFolder("two")],
			new AbortController().signal,
		),
	).rejects.toThrow("Graph is busy");
});

it("stops reading checked folders when cancelled", async () => {
	const controller = new AbortController();
	read.mockImplementationOnce(async () => {
		controller.abort();
		return { messages: [{ id: "first" }] };
	});
	await expect(
		readCheckedMailFolders(
			"origin",
			[checkedFolder("one"), checkedFolder("two")],
			controller.signal,
		),
	).rejects.toMatchObject({ name: "AbortError" });
	expect(read).toHaveBeenCalledOnce();
});
