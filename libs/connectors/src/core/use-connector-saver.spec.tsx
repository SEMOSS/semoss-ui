import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type {
	ConnectorSavedItemsProps,
	ConnectorViewerProps,
} from "./connector.types";
import { saveToInsight } from "./connector-files";
import {
	type ConnectorSaveRequest,
	type ConnectorSaver,
	useConnectorSaver,
} from "./use-connector-saver";

const mocks = vi.hoisted(() => ({
	insightId: "origin",
	error: vi.fn(),
	success: vi.fn(),
}));
vi.mock("@semoss/sdk/react", () => ({
	useInsight: () => ({ insightId: mocks.insightId }),
}));
vi.mock("@semoss/i18n", () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@semoss/ui/toast", () => ({
	toast: {
		add: (options: { type: string }) =>
			(options.type === "error" ? mocks.error : mocks.success)(options),
	},
}));
vi.mock("./connector-files", () => ({ saveToInsight: vi.fn() }));
const save = vi.mocked(saveToInsight);
const file = {
	path: "mail.md",
	name: "mail.md",
	service: "outlook-mail" as const,
};
const request: ConnectorSaveRequest = {
	key: "mail",
	name: "Mail",
	source: { kind: "text", fileName: "mail.md", getContent: () => "text" },
};
let saver: ConnectorSaver | undefined;
let root: Root;
let container: HTMLDivElement;
let isUnmounted: boolean;
type Host = ConnectorViewerProps & ConnectorSavedItemsProps;
const Harness = ({ host }: { host: Host }) => {
	saver = useConnectorSaver("outlook-mail", host);
	return null;
};
const current = (): ConnectorSaver => {
	if (!saver) throw new Error("Hook has not rendered");
	return saver;
};
const render = async (host: Host) => {
	await act(async () => root.render(<Harness host={host} />));
};
const deferred = <T,>() => {
	let resolve: (value: T) => void = () => undefined;
	const promise = new Promise<T>((onResolve) => {
		resolve = onResolve;
	});
	return { promise, resolve };
};
beforeEach(() => {
	vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
	vi.clearAllMocks();
	save.mockReset().mockResolvedValue(file);
	mocks.insightId = "origin";
	container = document.createElement("div");
	root = createRoot(container);
	isUnmounted = false;
});
afterEach(async () => {
	if (!isUnmounted) await act(async () => root.unmount());
	vi.unstubAllGlobals();
});

it("prepares once before saving and releases after the originating callback", async () => {
	const preparing = deferred<() => void>();
	const order: string[] = [];
	const release = vi.fn(() => {
		order.push("release");
	});
	const prepareSave = vi.fn(() => preparing.promise);
	const onSaved = vi.fn(() => {
		order.push("saved");
	});
	await render({ prepareSave, onSaved });
	await act(async () => {
		current().save(request);
		current().save(request);
	});
	expect(prepareSave).toHaveBeenCalledOnce();
	expect(save).not.toHaveBeenCalled();
	expect(current().isBusy("mail")).toBe(true);
	await act(async () => preparing.resolve(release));
	expect(save).toHaveBeenCalledWith("origin", "outlook-mail", request.source);
	// the saved file names the item it came from, so the host can mark it
	expect(onSaved).toHaveBeenCalledWith({ ...file, itemKey: "mail" });
	expect(order).toEqual(["saved", "release"]);
	expect(current().isBusy("mail")).toBe(false);
});

it("names the drive a drive file was saved from, when the request knows it", async () => {
	const onSaved = vi.fn();
	await render({ onSaved });
	await act(async () => {
		current().save({ ...request, driveId: "b!drive" });
	});
	expect(onSaved).toHaveBeenCalledWith({
		...file,
		itemKey: "mail",
		driveId: "b!drive",
	});
});

it("routes a mailbox email through the host before saving any raw content", async () => {
	const addMail = vi.fn().mockResolvedValue(undefined);
	const addFile = vi.fn();
	const release = vi.fn();
	await render({
		onAddMailToContext: addMail,
		onAddToContext: addFile,
		prepareSave: async () => release,
	});
	await act(async () =>
		current().addToContext?.({ ...request, mailMessageId: "graph-id" }),
	);
	expect(addMail).toHaveBeenCalledExactlyOnceWith("graph-id");
	expect(save).not.toHaveBeenCalled();
	expect(addFile).not.toHaveBeenCalled();
	expect(release).toHaveBeenCalledOnce();
});

it("reports an import failure without saving or queuing raw email", async () => {
	const addFile = vi.fn();
	await render({
		onAddMailToContext: vi
			.fn()
			.mockRejectedValue(new Error("Blocked by rule")),
		onAddToContext: addFile,
	});
	await act(async () =>
		current().addToContext?.({ ...request, mailMessageId: "graph-id" }),
	);
	expect(save).not.toHaveBeenCalled();
	expect(addFile).not.toHaveBeenCalled();
	expect(mocks.error).toHaveBeenCalledOnce();
});

it.each(["save", "callback"])(
	"releases when %s fails and allows retry",
	async (failure) => {
		const release = vi.fn();
		const onSaved = vi.fn(() => {
			if (failure === "callback") throw new Error("callback failed");
		});
		if (failure === "save")
			save.mockRejectedValueOnce(new Error("save failed"));
		await render({ prepareSave: async () => release, onSaved });
		await act(async () => current().save(request));
		expect(release).toHaveBeenCalledOnce();
		expect(mocks.error).toHaveBeenCalledOnce();
		expect(current().isBusy("mail")).toBe(false);
		await act(async () => current().save(request));
		expect(release).toHaveBeenCalledTimes(2);
	},
);

it("does not save after preparation fails", async () => {
	await render({
		prepareSave: async () => {
			throw new Error("cannot prepare");
		},
	});
	await act(async () => current().save(request));
	expect(save).not.toHaveBeenCalled();
	expect(mocks.error).toHaveBeenCalledOnce();
	expect(current().isBusy("mail")).toBe(false);
});

it.each(["context", "open"] as const)(
	"finishes %s against the origin after navigation and unmount",
	async (intent) => {
		const preparing = deferred<() => void>();
		const release = vi.fn();
		const onAddToContext = vi.fn();
		const nextCallback = vi.fn();
		const callback = intent === "open" ? "onOpenFile" : "onAddToContext";
		await render({
			prepareSave: () => preparing.promise,
			[callback]: onAddToContext,
		});
		await act(async () => {
			if (intent === "open") current().open?.(request);
			else current().addToContext?.(request);
		});
		mocks.insightId = "next";
		await render({ [callback]: nextCallback });
		await act(async () => root.unmount());
		isUnmounted = true;
		await act(async () => preparing.resolve(release));
		expect(save).toHaveBeenCalledWith(
			"origin",
			"outlook-mail",
			request.source,
		);
		expect(onAddToContext).toHaveBeenCalledWith(file);
		expect(nextCallback).not.toHaveBeenCalled();
		expect(release).toHaveBeenCalledOnce();
	},
);

it("reports failed preview downloads and allows retry without adding context", async () => {
	const onOpenFile = vi.fn();
	const onAddToContext = vi.fn();
	const release = vi.fn();
	save.mockRejectedValueOnce(new Error("Download failed"));
	await render({
		onOpenFile,
		onAddToContext,
		prepareSave: async () => release,
	});
	await act(async () => current().open?.(request));
	expect(onOpenFile).not.toHaveBeenCalled();
	expect(mocks.error).toHaveBeenCalledOnce();
	expect(release).toHaveBeenCalledOnce();
	expect(current().isBusy(request.key)).toBe(false);
	await act(async () => current().open?.(request));
	expect(onOpenFile).toHaveBeenCalledExactlyOnceWith(file);
	expect(onAddToContext).not.toHaveBeenCalled();
	expect(release).toHaveBeenCalledTimes(2);
});

it("says an item is held only when the host holds it", async () => {
	await render({});
	expect(current().savedLabel("mail")).toBeUndefined();
	await render({
		savedItems: {
			isSaved: (itemKey) => itemKey === "mail",
			label: "In the host",
		},
	});
	expect(current().savedLabel("mail")).toBe("In the host");
	expect(current().savedLabel("other")).toBeUndefined();
});

it("preserves saves when preparation is omitted or returns void", async () => {
	await render({ prepareSave: async () => undefined });
	await act(async () => current().save(request));
	await render({});
	expect(current().open).toBeUndefined();
	await act(async () => current().save(request));
	expect(save).toHaveBeenCalledTimes(2);
});
