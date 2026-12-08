import { z } from "zod";
import type {
	TinyBrowserJob,
	TinyBrowserRequest,
	TinyBrowserResponse,
	TinyBrowserResult,
} from "@/features/app-testing/tinybrowser.types";
import { callAppTestPixel, parseAppTestRecording } from "./app-testing";

/** Internal transport; leases are held only for the current worker job. */
const callBrowser = (
	appId: string,
	clientId: string,
	action: string,
	job?: TinyBrowserJob,
	payload?: unknown,
): Promise<unknown> =>
	callAppTestPixel(
		`META | ManageAppTestBrowser(project=${JSON.stringify([appId])}, clientId=${JSON.stringify([clientId])}, action=${JSON.stringify([action])}${job ? `, jobId=${JSON.stringify([job.jobId])}, lease=${JSON.stringify([job.lease])}` : ""}${payload ? `, payload=${JSON.stringify([payload])}` : ""});`,
	);

/** Claim only the signed-in user's queued test for this app. */
export const claimTinyBrowserJob = async (
	appId: string,
	clientId: string,
): Promise<TinyBrowserJob | null> => {
	const response = z
		.object({
			target: z.literal(appId),
			job: z
				.object({
					runId: z.string().uuid(),
					jobId: z.string().uuid(),
					lease: z.string().uuid(),
					root: z.url(),
					timeoutMs: z.number().positive().max(600000),
					recording: z.object({ id: z.string() }).passthrough(),
				})
				.optional(),
		})
		.parse(await callBrowser(appId, clientId, "claim"));
	if (!response.job) return null;
	return {
		...response.job,
		recording: parseAppTestRecording(appId, response.job.recording.id, {
			target: appId,
			recording: response.job.recording,
		}),
	};
};

/** Restrict public shared assets to the backend-approved same-origin path; never carry session credentials. */
export const exchangeTinyBrowserRequest = async (
	appId: string,
	clientId: string,
	job: TinyBrowserJob,
	request: TinyBrowserRequest,
	signal: AbortSignal,
): Promise<TinyBrowserResponse | null> => {
	signal.throwIfAborted();
	const response = z
		.object({
			blocked: z.boolean().optional(),
			staticPath: z.string().optional(),
			maxBytes: z.number().int().positive().max(16777216).optional(),
			status: z.number().int().min(100).max(599).optional(),
			contentType: z.string().optional(),
			body: z.string().max(45000000).optional(),
		})
		.parse(await callBrowser(appId, clientId, "request", job, request));
	signal.throwIfAborted();
	if (response.blocked) return null;
	if (response.staticPath) {
		const path = response.staticPath;
		if (
			!/^\/[A-Za-z0-9_./@~-]+$/.test(path) ||
			path.includes("//") ||
			path
				.split("/")
				.some((part) => [".", "..", "api"].includes(part.toLowerCase()))
		)
			throw new Error("Invalid public TinyBrowser asset path");
		const asset = await fetch(new URL(path, window.location.origin), {
			credentials: "omit",
			redirect: "error",
			referrerPolicy: "no-referrer",
			signal,
		});
		if (!asset.ok)
			throw new Error(
				`TinyBrowser public asset unavailable: HTTP ${asset.status}`,
			);
		const contentType = asset.headers.get("content-type") ?? "";
		const extension = path.split(".").pop()?.toLowerCase();
		if (extension === "js" || extension === "mjs") {
			if (!/javascript|ecmascript/i.test(contentType))
				throw new Error(
					"TinyBrowser SDK asset has an invalid content type",
				);
		} else if (/text\/html/i.test(contentType))
			throw new Error("TinyBrowser static asset returned HTML");
		const reader = asset.body?.getReader();
		if (!reader) throw new Error("TinyBrowser static asset has no body");
		let size = 0;
		const chunks: Uint8Array[] = [];
		try {
			for (;;) {
				const part = await reader.read();
				if (part.done) break;
				size += part.value.length;
				if (size > (response.maxBytes ?? 16777216))
					throw new Error(
						"TinyBrowser public asset exceeds the size limit",
					);
				chunks.push(part.value);
			}
		} finally {
			await reader.cancel();
			reader.releaseLock();
		}
		const body = new Uint8Array(size);
		let offset = 0;
		for (const chunk of chunks) {
			body.set(chunk, offset);
			offset += chunk.length;
		}
		return { status: asset.status, contentType, body };
	}
	if (
		response.status === undefined ||
		response.contentType === undefined ||
		response.body === undefined
	)
		throw new Error("Invalid isolated TinyBrowser response");
	return {
		status: response.status,
		contentType: response.contentType,
		body: Uint8Array.from(atob(response.body), (char) =>
			char.charCodeAt(0),
		),
	};
};

/** Persist explicitly client-reported outcomes through the existing backend run/history owner. */
export const finishTinyBrowserJob = async (
	appId: string,
	clientId: string,
	job: TinyBrowserJob,
	result: TinyBrowserResult,
): Promise<void> => {
	z.object({ target: z.literal(appId), accepted: z.literal(true) }).parse(
		await callBrowser(appId, clientId, "finish", job, result),
	);
};
