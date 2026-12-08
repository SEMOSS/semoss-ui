import {
	createTinyBrowser,
	type FetchOutcome,
	type FetchRequest,
} from "@tinybrowser/wasm";
import { createBrowserWasi } from "@tinybrowser/wasm/browser";
import coreUrl from "@tinybrowser/wasm/core.wasm?url";
import core2Url from "@tinybrowser/wasm/core2.wasm?url";
import core3Url from "@tinybrowser/wasm/core3.wasm?url";
import { instantiate } from "@tinybrowser/wasm/instantiate";
import { createPlaywright } from "@tinybrowser/wasm/playwright";
import type {
	TinyBrowserJob,
	TinyBrowserResponse,
	TinyBrowserWorkerMessage,
} from "./tinybrowser.types";
import { replayTinyBrowser } from "./tinybrowser-playback";

const pending = new Map<
	number,
	(response: TinyBrowserResponse | null) => void
>();
let sequence = 0;
const send = (message: TinyBrowserWorkerMessage): void => postMessage(message);

/** All simulated app traffic is supplied by the parent bridge; never use a default network transport. */
const exchange = async (
	request: FetchRequest,
	signal: AbortSignal,
): Promise<FetchOutcome> => {
	if (signal.aborted || (request.body?.length ?? 0) > 262144)
		return { tag: "err", val: "limit" };
	const id = ++sequence;
	const response = await new Promise<TinyBrowserResponse | null>(
		(resolve) => {
			const abort = (): void => {
				pending.delete(id);
				resolve(null);
			};
			signal.addEventListener("abort", abort, { once: true });
			pending.set(id, (value) => {
				signal.removeEventListener("abort", abort);
				resolve(value);
			});
			send({
				type: "request",
				id,
				request: {
					method: request.method,
					url: request.url,
					body: new TextDecoder().decode(request.body),
				},
			});
		},
	);
	return response
		? {
				tag: "ok",
				val: {
					status: response.status,
					http2: false,
					headers: [
						{ name: "content-type", value: response.contentType },
					],
					body: response.body,
				},
			}
		: { tag: "err", val: "connect" };
};

const run = async (job: TinyBrowserJob): Promise<void> => {
	const signal = AbortSignal.timeout(Math.min(job.timeoutMs, 120000));
	const urls: Record<string, string> = {
		"tinybrowser.core.wasm": coreUrl,
		"tinybrowser.core2.wasm": core2Url,
		"tinybrowser.core3.wasm": core3Url,
	};
	try {
		const browser = await createTinyBrowser({
			instantiate,
			wasi: createBrowserWasi(),
			transport: { exchange },
			module: async (name) => {
				const url = urls[name];
				if (!url) throw new Error("Unknown bundled TinyBrowser module");
				const response = await fetch(new URL(url, import.meta.url), {
					credentials: "omit",
					redirect: "error",
					signal,
				});
				if (!response.ok)
					throw new Error(
						`Bundled WASM load failed: HTTP ${response.status}`,
					);
				return WebAssembly.compile(await response.arrayBuffer());
			},
		});
		try {
			const adapter = createPlaywright(browser, {
				defaultTimeoutMs: 5000,
			});
			const context = await adapter.newContext({
				timezoneId: "UTC",
				viewport: { width: 1280, height: 900 },
			});
			const page = await context.newPage();
			const result = await replayTinyBrowser(
				page,
				job.root,
				job.recording,
				signal,
				(step, total) => send({ type: "progress", step, total }),
			);
			send({ type: "result", result });
		} finally {
			browser.dispose();
		}
	} catch (failure) {
		send({
			type: "result",
			result: {
				status: "ERROR",
				stepsAttempted: 0,
				stepsCompleted: 0,
				classification: "TEST_BROWSER_WASM_FAILED",
				reason: `TinyBrowser WASM initialization/execution failed: ${failure instanceof Error ? failure.message.slice(0, 800) : "unknown error"}`,
				...(job.recording.cleanupSteps?.length
					? {
							cleanup: {
								status: "ERROR",
								stepsAttempted: 0,
								stepsCompleted: 0,
							},
						}
					: {}),
			},
		});
	}
};

self.onmessage = (
	event: MessageEvent<
		| { type: "start"; job: TinyBrowserJob }
		| { type: "response"; id: number; response: TinyBrowserResponse | null }
	>,
): void => {
	if (event.data.type === "start") void run(event.data.job);
	else {
		const callback = pending.get(event.data.id);
		pending.delete(event.data.id);
		callback?.(event.data.response);
	}
};
