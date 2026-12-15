import type { InsightActions } from "@/lib/pixel";
import { importChatMail, MAIL_IMPORTED_EVENT } from "./import-chat-mail";

const mocks = vi.hoisted(() => ({ call: vi.fn(), page: vi.fn() }));
vi.mock("@/lib/pixel", () => ({
	callPixel: mocks.call,
	pixel: (name: string, args: unknown) => ({ name, args }),
}));
vi.mock("@/features/collaboration/live/live-state", () => ({
	readThreadMessagesPage: mocks.page,
}));

const actions = {} as InsightActions;
const message = (id: string, excluded = false) => ({
	id,
	fromId: "person",
	at: `2026-01-0${id}T00:00:00Z`,
	subject: "Project",
	text: "Hello\nFrom: excluded sender\nPrivate text",
	excluded,
});
const page = (messages: ReturnType<typeof message>[], nextCursor?: string) => ({
	source: "email",
	messages,
	hasMore: Boolean(nextCursor),
	nextCursor,
	hiddenCount: 0,
	unavailableCount: 0,
});

beforeEach(() => {
	vi.resetAllMocks();
	mocks.call.mockResolvedValue({ threadId: "thread" });
});

it("reads every page, removes excluded emails and quoted replies, and orders the result", async () => {
	mocks.page.mockResolvedValueOnce(
		page([message("3"), message("2", true)], "next"),
	);
	mocks.page.mockResolvedValueOnce(page([message("1")]));
	const result = await importChatMail(actions, "3");
	expect(mocks.call).toHaveBeenCalledOnce();
	expect(result.messages.map((item) => item.id)).toEqual(["1", "3"]);
	expect(result.messages[0].text).toBe("Hello");
	expect(result.limitations).toHaveLength(1);
	expect(mocks.page).toHaveBeenLastCalledWith(actions, "thread", "next");
});

it("rejects a selected email excluded by current rules", async () => {
	mocks.page.mockResolvedValue(page([message("1", true)]));
	await expect(importChatMail(actions, "1")).rejects.toThrow("not permitted");
});

it("omits messages hidden by never-ingest rules", async () => {
	mocks.page.mockResolvedValue({ ...page([message("1")]), hiddenCount: 1 });
	const result = await importChatMail(actions, "1");
	expect(result.messages).toHaveLength(1);
	expect(result.limitations).toHaveLength(1);
});

it("rejects an incomplete history rather than silently attaching it", async () => {
	mocks.page.mockResolvedValue({
		...page([message("1")]),
		unavailableCount: 1,
	});
	await expect(importChatMail(actions, "1")).rejects.toThrow(
		"could not be read",
	);
});

it("rejects a repeated continuation cursor", async () => {
	mocks.page.mockResolvedValue(page([message("1")], "same"));
	await expect(importChatMail(actions, "1")).rejects.toThrow(
		"could not be continued",
	);
});

it("notifies topic views as soon as the import is persisted, even if reading context fails", async () => {
	const listener = vi.fn();
	window.addEventListener(MAIL_IMPORTED_EVENT, listener);
	try {
		mocks.page.mockImplementation(() => {
			expect(listener).toHaveBeenCalledOnce();
			throw new Error("Context unavailable");
		});
		await expect(importChatMail(actions, "1")).rejects.toThrow(
			"Context unavailable",
		);
		expect(listener).toHaveBeenCalledOnce();
	} finally {
		window.removeEventListener(MAIL_IMPORTED_EVENT, listener);
	}
});

it("does not notify topic views when ingestion is rejected", async () => {
	const listener = vi.fn();
	window.addEventListener(MAIL_IMPORTED_EVENT, listener);
	try {
		mocks.call.mockRejectedValue(new Error("Blocked by never-ingest"));
		await expect(importChatMail(actions, "1")).rejects.toThrow(
			"Blocked by never-ingest",
		);
		expect(listener).not.toHaveBeenCalled();
		expect(mocks.page).not.toHaveBeenCalled();
	} finally {
		window.removeEventListener(MAIL_IMPORTED_EVENT, listener);
	}
});
