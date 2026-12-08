import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { runConnectorPixel } from "../core/connector-pixel";
import {
	MAIL_THREAD_LIMIT,
	type MailPageOptions,
	type MailPages,
	readMailThreads,
	useMailPages,
} from "./use-mail-pages";

const insight = vi.hoisted(() => ({ insightId: "origin" }));
vi.mock("@semoss/sdk/react", () => ({ useInsight: () => insight }));
vi.mock("@semoss/i18n", () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("../core/connector-pixel", async (importOriginal) => ({
	...(await importOriginal<typeof import("../core/connector-pixel")>()),
	runConnectorPixel: vi.fn(),
}));
const read = vi.mocked(runConnectorPixel);
const defaults: MailPageOptions = {
	provider: "microsoft",
	folder: "inbox",
	search: "",
	unreadOnly: false,
	isGrouped: true,
};
let snapshot: MailPages | undefined;
let root: Root;
let container: HTMLDivElement;
const Harness = ({ options }: { options: MailPageOptions }) => {
	snapshot = useMailPages(options);
	return null;
};
const current = (): MailPages => {
	if (!snapshot) throw new Error("Hook has not rendered");
	return snapshot;
};
const render = async (options = defaults) => {
	await act(async () => root.render(<Harness options={options} />));
};
const page = (start: number, count = 25, hasMore = true) => ({
	count,
	hasMore,
	messages: Array.from({ length: count }, (_, index) => ({
		id: String(start + index),
	})),
});
const deferred = () => {
	let resolve: (value: unknown) => void = () => undefined;
	let reject: (reason: unknown) => void = () => undefined;
	const promise = new Promise<unknown>((onResolve, onReject) => {
		resolve = onResolve;
		reject = onReject;
	});
	return { promise, resolve, reject };
};
beforeEach(() => {
	vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
	read.mockReset();
	insight.insightId = "origin";
	container = document.createElement("div");
	document.body.append(container);
	root = createRoot(container);
});
afterEach(async () => {
	await act(async () => root.unmount());
	container.remove();
	vi.unstubAllGlobals();
});

it("reads with the sender and the cutoff it is narrowed to, and starts over when one changes", async () => {
	read.mockResolvedValue(page(0));
	await render({ ...defaults, from: "ada", sinceDays: 30 });
	expect(read).toHaveBeenLastCalledWith(
		expect.stringContaining(
			'from=["<encode>ada</encode>"], sinceDays=[30]',
		),
		"origin",
	);
	await act(async () => current().loadMore());
	expect(read.mock.lastCall?.[0]).toContain("offset=[25]");

	await render({ ...defaults, from: "ada", sinceDays: 7 });
	expect(read.mock.lastCall?.[0]).toContain("offset=[0]");
	expect(read.mock.lastCall?.[0]).toContain("sinceDays=[7]");
});

it("loads more than 100 messages through successive fixed 25-message pages", async () => {
	for (let offset = 0; offset < 125; offset += 25)
		read.mockResolvedValueOnce(page(offset, 25, offset < 100));
	await render();
	for (let index = 0; index < 4; index++)
		await act(async () => current().loadMore());
	expect(current().data).toHaveLength(125);
	expect(current().hasMore).toBe(false);
	expect(
		read.mock.calls.map(([pixel]) => pixel.match(/offset=\[(\d+)\]/)?.[1]),
	).toEqual(["0", "25", "50", "75", "100"]);
	expect(
		read.mock.calls.every(([pixel]) => pixel.includes("limit=[25]")),
	).toBe(true);
});

it("advances by raw count while dropping malformed entries and deduplicating IDs", async () => {
	read.mockResolvedValueOnce({
		count: 3,
		hasMore: true,
		messages: [
			{ id: "a", subject: "original" },
			{},
			{ id: "a", subject: "duplicate" },
		],
	});
	read.mockResolvedValueOnce({
		count: 2,
		hasMore: false,
		messages: [{ id: "a", subject: "new" }, { id: "b" }],
	});
	await render();
	const original = current().data?.[0];
	await act(async () => current().loadMore());
	expect(read.mock.calls[1]?.[0]).toContain("offset=[3]");
	expect(current().data?.map(({ id }) => id)).toEqual(["a", "b"]);
	expect(current().data?.[0]).toBe(original);
	expect(current().data?.[0]?.subject).toBe("original");
});

it("blocks concurrent pages and retains results for retry at the failed offset", async () => {
	const pending = deferred();
	read.mockResolvedValueOnce(page(0))
		.mockReturnValueOnce(pending.promise)
		.mockResolvedValueOnce(page(25, 25, false));
	await render();
	await act(async () => {
		current().loadMore();
		current().loadMore();
	});
	expect(read).toHaveBeenCalledTimes(2);
	await act(async () => pending.reject(new Error("network")));
	expect(current().data).toHaveLength(25);
	expect(current().status).toBe("ready");
	expect(current().pageError?.message).toBe("network");
	await act(async () => current().loadMore());
	expect(read.mock.calls[2]?.[0]).toContain("offset=[25]");
	expect(current().data).toHaveLength(50);
});

it.each([
	{ folder: "sent" },
	{ search: "from:ada hello" },
	{ unreadOnly: true },
	{ isGrouped: false },
	{ provider: "google" as const },
])(
	"restarts pagination and discards stale responses after %j",
	async (changed) => {
		const pending = deferred();
		read.mockResolvedValueOnce(page(0))
			.mockReturnValueOnce(pending.promise)
			.mockResolvedValueOnce(page(200, 1, false));
		await render();
		await act(async () => current().loadMore());
		await render({ ...defaults, ...changed });
		await act(async () => pending.resolve(page(25)));
		expect(current().data?.map(({ id }) => id)).toEqual(["200"]);
		expect(read.mock.calls[2]?.[0]).toContain("offset=[0]");
	},
);

it("refresh and insight changes discard outstanding pages and reset the cursor", async () => {
	const pending = deferred();
	read.mockResolvedValueOnce(page(0))
		.mockReturnValueOnce(pending.promise)
		.mockResolvedValueOnce(page(200, 1, false))
		.mockResolvedValueOnce(page(300, 1, false));
	await render();
	await act(async () => current().loadMore());
	await act(async () => current().reload());
	await act(async () => pending.resolve(page(25)));
	expect(current().data?.[0]?.id).toBe("200");
	insight.insightId = "other";
	await render();
	expect(read.mock.calls[3]).toEqual([
		expect.stringContaining("offset=[0]"),
		"other",
	]);
	expect(current().data?.[0]?.id).toBe("300");
});

it("does not loop or claim completion when a server page is empty but hasMore", async () => {
	read.mockResolvedValueOnce(page(0))
		.mockResolvedValueOnce(page(25, 0, true))
		.mockResolvedValueOnce(page(25, 0, false));
	await render();
	await act(async () => current().loadMore());
	expect(current().data).toHaveLength(25);
	expect(current().hasMore).toBe(true);
	expect(current().pageError).not.toBeNull();
	expect(read).toHaveBeenCalledTimes(2);
	await act(async () => current().loadMore());
	expect(read.mock.calls[2]?.[0]).toContain("offset=[25]");
	expect(current().hasMore).toBe(false);
});

/** A page of a listing whose emails belong to the conversations named, one email each. */
const threadPage = (
	conversations: (string | undefined)[],
	hasMore: boolean,
	count = conversations.length,
) => ({
	count,
	hasMore,
	messages: conversations.map((conversationId, index) => ({
		id: `${conversationId ?? "alone"}-${index}`,
		conversationId,
		subject: `Subject ${conversationId ?? "alone"} ${index}`,
	})),
});
const listing = { ...defaults, from: "ada", sinceDays: 30, search: "budget" };

it("reads a whole listing page after page as one entry a thread, with the filters it is given", async () => {
	read.mockResolvedValueOnce(threadPage(["a", "a", "b"], true));
	// an email that belongs to no conversation cannot be read as a thread: it is taken by itself
	read.mockResolvedValueOnce(threadPage(["b", undefined, "c"], false));
	await expect(readMailThreads("origin", listing)).resolves.toEqual({
		// the first email a listing gives of a thread is its newest
		threads: [
			{ conversationId: "a", subject: "Subject a 0" },
			{ conversationId: "b", subject: "Subject b 2" },
			{ messageId: "alone-1" },
			{ conversationId: "c", subject: "Subject c 2" },
		],
		isCapped: false,
	});
	expect(read).toHaveBeenCalledTimes(2);
	for (const [pixel, insightId] of read.mock.calls) {
		expect(pixel).toContain("limit=[100]");
		expect(pixel).toContain(
			'from=["<encode>ada</encode>"], sinceDays=[30]',
		);
		expect(pixel).toContain("budget");
		expect(insightId).toBe("origin");
	}
	// by what the server counted, not by what could be read
	expect(read.mock.calls[1]?.[0]).toContain("offset=[3]");
});

it("takes every email of a listing that holds no conversations, as an Online Archive folder does, once each", async () => {
	// the archive's emails come without a conversation, under ids of their own
	const archived = (ids: string[], hasMore: boolean) => ({
		count: ids.length,
		hasMore,
		messages: ids.map((id) => ({ id, subject: `Subject ${id}` })),
	});
	read.mockResolvedValueOnce(archived(["archive:1", "archive:2"], true));
	// a mailbox that changed between two pages lists an email again
	read.mockResolvedValueOnce(archived(["archive:2", "archive:3"], false));
	await expect(
		readMailThreads("origin", { ...defaults, folder: "archive:f-1" }),
	).resolves.toEqual({
		threads: [
			{ messageId: "archive:1" },
			{ messageId: "archive:2" },
			{ messageId: "archive:3" },
		],
		isCapped: false,
	});
});

it("stops at its thread limit and says whether more may follow", async () => {
	const pageOf = (start: number, hasMore: boolean) =>
		threadPage(
			Array.from({ length: 100 }, (_, index) => `t${start + index}`),
			hasMore,
		);
	for (let start = 0; start < 600; start += 100)
		read.mockResolvedValueOnce(pageOf(start, true));
	const capped = await readMailThreads("origin", defaults);
	expect(capped.threads).toHaveLength(MAIL_THREAD_LIMIT);
	expect(capped.isCapped).toBe(true);
	// the sixth page is never asked for
	expect(read).toHaveBeenCalledTimes(5);

	read.mockReset();
	for (let start = 0; start < 500; start += 100)
		read.mockResolvedValueOnce(pageOf(start, start < 400));
	// exactly as many as the limit, and the listing ends there: nothing was left out
	await expect(readMailThreads("origin", defaults)).resolves.toMatchObject({
		isCapped: false,
	});
});

it("ends at a page that holds nothing though more is said to follow, and at its page limit", async () => {
	read.mockResolvedValueOnce(threadPage(["a"], true));
	// a searched listing past what its reactor reads: asking again would never end
	read.mockResolvedValueOnce(threadPage([], true));
	await expect(readMailThreads("origin", defaults)).resolves.toEqual({
		threads: [{ conversationId: "a", subject: "Subject a 0" }],
		isCapped: true,
	});
	expect(read).toHaveBeenCalledTimes(2);

	read.mockReset();
	let asked = 0;
	// one long thread: every page holds only more of its emails
	read.mockImplementation(async () => {
		asked += 1;
		return threadPage(["a"], true);
	});
	await expect(readMailThreads("origin", defaults)).resolves.toMatchObject({
		threads: [{ conversationId: "a" }],
		isCapped: true,
	});
	expect(asked).toBe(20);
});

it("fails with the page that could not be read", async () => {
	read.mockResolvedValueOnce(threadPage(["a"], true));
	read.mockRejectedValueOnce(new Error("Graph is busy"));
	await expect(readMailThreads("origin", defaults)).rejects.toThrow(
		"Graph is busy",
	);
});
