import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { runConnectorPixel } from "../core/connector-pixel";
import { type MailFolders, useMailFolders } from "./use-mail-folders";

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
let snapshot: MailFolders | undefined;
let root: Root;
let container: HTMLDivElement;
const Harness = ({ parentId }: { parentId?: string }) => {
	snapshot = useMailFolders("microsoft", parentId);
	return null;
};
const current = (): MailFolders => {
	if (!snapshot) throw new Error("Hook has not rendered");
	return snapshot;
};
const render = async (parentId?: string) => {
	await act(async () => root.render(<Harness parentId={parentId} />));
};
/** A batch of top level folders as the server lists it, named by their ids. */
const batch = (ids: string[], hasMore: boolean, count = ids.length) => ({
	count,
	hasMore,
	folders: ids.map((id) => ({ id, name: id })),
});
/** The ids of the folders read, in the listing's order. */
const ids = () => current().data?.map(({ id }) => id);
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
	insight.insightId = "origin";
	vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
	read.mockReset();
	snapshot = undefined;
	container = document.createElement("div");
	document.body.append(container);
	root = createRoot(container);
});
afterEach(async () => {
	await act(async () => root.unmount());
	container.remove();
	vi.unstubAllGlobals();
});

it("reads the first batch at once and offers no more when the mailbox holds none", async () => {
	read.mockResolvedValueOnce(batch(["a", "b"], false));
	await render();
	expect(read).toHaveBeenCalledTimes(1);
	expect(read).toHaveBeenLastCalledWith(
		"MicrosoftOutlookListMailFolders(limit=[500]);",
		"origin",
	);
	expect(current().status).toBe("ready");
	expect(ids()).toEqual(["a", "b"]);
	expect(current().more).toBeUndefined();
});

it("reads the next batch past what the server counted and adds its folders, once each", async () => {
	read.mockResolvedValueOnce({
		count: 3,
		hasMore: true,
		// an entry that cannot be read still counts toward where the next batch starts
		folders: [{ id: "a", name: "a" }, {}, { id: "b", name: "b" }],
	});
	// a mailbox that changed between the two reads lists a folder again
	read.mockResolvedValueOnce(batch(["b", "c"], false));
	await render();
	expect(current().more).toMatchObject({ isLoading: false, error: null });

	await act(async () => current().more?.load());
	expect(read).toHaveBeenLastCalledWith(
		"MicrosoftOutlookListMailFolders(limit=[500], offset=[3]);",
		"origin",
	);
	expect(ids()).toEqual(["a", "b", "c"]);
	// the ordered folders the picker shows carry the new ones too
	expect(current().folders.map(({ id }) => id)).toEqual([
		"inbox",
		"a",
		"b",
		"c",
	]);
	expect(current().more).toBeUndefined();
});

it("reads one batch at a time, keeps the folders when a batch fails, and asks for it again", async () => {
	const pending = deferred();
	read.mockResolvedValueOnce(batch(["a"], true))
		.mockReturnValueOnce(pending.promise)
		.mockResolvedValueOnce(batch(["b"], false));
	await render();
	// two presses before the screen has caught up with the first
	await act(async () => {
		current().more?.load();
		current().more?.load();
	});
	expect(current().more?.isLoading).toBe(true);
	await act(async () => current().more?.load());
	expect(read).toHaveBeenCalledTimes(2);

	await act(async () => pending.reject(new Error("network")));
	expect(ids()).toEqual(["a"]);
	expect(current().status).toBe("ready");
	expect(current().more).toMatchObject({
		isLoading: false,
		error: { kind: "other", message: "network" },
	});

	await act(async () => current().more?.load());
	expect(read.mock.calls[2]?.[0]).toContain("offset=[1]");
	expect(ids()).toEqual(["a", "b"]);
	expect(current().more).toBeUndefined();
});

it("drops a batch that comes back after the mailbox was read again", async () => {
	const stale = deferred();
	const fresh = deferred();
	read.mockResolvedValueOnce(batch(["a"], true))
		.mockReturnValueOnce(stale.promise)
		.mockResolvedValueOnce(batch(["x"], true))
		.mockReturnValueOnce(fresh.promise);
	await render();
	await act(async () => current().more?.load());
	await act(async () => current().reload());
	expect(ids()).toEqual(["x"]);
	// the mailbox read again offers its own folders, not held up by the read it replaced
	expect(current().more).toMatchObject({ isLoading: false, error: null });

	await act(async () => current().more?.load());
	await act(async () => stale.resolve(batch(["b"], false)));
	expect(ids()).toEqual(["x"]);
	expect(current().more?.isLoading).toBe(true);

	await act(async () => fresh.resolve(batch(["y"], false)));
	expect(ids()).toEqual(["x", "y"]);
	expect(current().more).toBeUndefined();
});

it("ends the listing at a batch that holds nothing though more is said to follow", async () => {
	read.mockResolvedValueOnce(batch(["a"], true)).mockResolvedValueOnce(
		batch([], true),
	);
	await render();
	await act(async () => current().more?.load());
	expect(ids()).toEqual(["a"]);
	expect(current().more).toBeUndefined();
});

const children = (parentId: string, ids: string[], hasMore = false) => ({
	parentId,
	hasMore,
	folders: ids.map((id) => ({
		id,
		name: id,
		depth: 1,
		parentId,
		childFolderCount: 0,
	})),
});

it("pages the current folder's immediate children, keeping their metadata and excluding the synthetic Inbox", async () => {
	const parent = "archive:projects";
	const first = children(parent, ["archive:planning"], true);
	const next = children(parent, ["archive:planning", "archive:travel"]);
	read.mockResolvedValueOnce(first).mockResolvedValueOnce(next);
	await render(parent);
	expect(current().folders).toMatchObject(first.folders);
	await act(async () => current().more?.load());
	expect(read.mock.calls).toEqual([
		[
			'MicrosoftOutlookListMailFolders(limit=[500], parentId=["archive:projects"]);',
			"origin",
		],
		[
			'MicrosoftOutlookListMailFolders(limit=[500], offset=[1], parentId=["archive:projects"]);',
			"origin",
		],
	]);
	expect(current().folders).toMatchObject(next.folders);
	expect(current().more).toBeUndefined();
});

it("rejects an older server's unscoped first page", async () => {
	read.mockResolvedValueOnce(batch(["unrelated"], false));
	await render("projects");
	expect(current().status).toBe("error");
	expect(current().folders).toEqual([]);
	expect(current().more).toBeUndefined();
});

it("rejects an unscoped continuation, keeping the valid children available for retry", async () => {
	read.mockResolvedValueOnce(children("parent", ["one"], true))
		.mockResolvedValueOnce(batch(["unrelated"], false))
		.mockResolvedValueOnce(children("parent", ["two"]));
	await render("parent");
	await act(async () => current().more?.load());
	expect(ids()).toEqual(["one"]);
	expect(current().more?.error?.kind).toBe("other");
	await act(async () => current().more?.load());
	expect(ids()).toEqual(["one", "two"]);
});

it.each(["parent", "insight"])(
	"keeps a late continuation isolated after switching %s",
	async (change) => {
		const stale = deferred();
		const fresh = deferred();
		const parent = change === "parent" ? "new-parent" : "original";
		read.mockResolvedValueOnce(children("original", ["old"], true))
			.mockReturnValueOnce(stale.promise)
			.mockReturnValueOnce(fresh.promise)
			.mockResolvedValueOnce(children(parent, ["second"]));
		await render("original");
		await act(async () => current().more?.load());
		if (change === "insight") insight.insightId = "new-insight";
		await render(parent);
		expect(current().status).toBe("loading");
		expect(current().folders).toEqual([]);
		await act(async () => fresh.resolve(children(parent, ["first"], true)));
		await act(async () => current().more?.load());
		await act(async () => stale.resolve(children("original", ["stale"])));
		expect(read).toHaveBeenLastCalledWith(
			`MicrosoftOutlookListMailFolders(limit=[500], offset=[1], parentId=["${parent}"]);`,
			insight.insightId,
		);
		expect(ids()).toEqual(["first", "second"]);
		expect(current().more).toBeUndefined();
	},
);
