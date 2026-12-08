import { useEffect, useState } from "react";
import {
	claimTinyBrowserJob,
	exchangeTinyBrowserRequest,
	finishTinyBrowserJob,
} from "@/api/app-test-browser";
import type {
	TinyBrowserJob,
	TinyBrowserResult,
	TinyBrowserWorkerMessage,
} from "./tinybrowser.types";

/** Own one tab's worker and claim loop, including jobs initiated by app-chat tools. */
export const useTinyBrowserWorker = (
	appId: string,
	isEnabled: boolean,
): { status: string; runId: string } => {
	const [state, setState] = useState({ status: "", runId: "" });
	useEffect(() => {
		if (!isEnabled) {
			setState({ status: "", runId: "" });
			return;
		}
		const controller = new AbortController();
		const clientId = crypto.randomUUID();
		let worker: Worker | null = null;
		let timer: ReturnType<typeof setTimeout> | undefined;
		let current: TinyBrowserJob | null = null;
		const errorResult = (
			job: TinyBrowserJob,
			reason: string,
		): TinyBrowserResult => ({
			status: "ERROR",
			stepsAttempted: 0,
			stepsCompleted: 0,
			classification: "TEST_BROWSER_CLIENT_UNAVAILABLE",
			reason: reason.slice(0, 1000),
			...(job.recording.cleanupSteps?.length
				? {
						cleanup: {
							status: "ERROR",
							stepsAttempted: 0,
							stepsCompleted: 0,
						},
					}
				: {}),
		});
		const execute = (job: TinyBrowserJob): Promise<TinyBrowserResult> =>
			new Promise((resolve) => {
				worker = new Worker(
					new URL("./tinybrowser.worker.ts", import.meta.url),
					{ type: "module" },
				);
				const active = worker;
				let settled = false;
				const finish = (result: TinyBrowserResult): void => {
					if (settled) return;
					settled = true;
					clearTimeout(timeout);
					controller.signal.removeEventListener("abort", abort);
					active.terminate();
					resolve(result);
				};
				const timeout = setTimeout(
					() =>
						finish(
							errorResult(
								job,
								"TinyBrowser worker exceeded its time limit",
							),
						),
					Math.min(job.timeoutMs, 120000),
				);
				const abort = (): void =>
					finish(
						errorResult(
							job,
							"The Testing tab was closed during replay",
						),
					);
				controller.signal.addEventListener("abort", abort, {
					once: true,
				});
				active.onerror = () =>
					finish(
						errorResult(
							job,
							"TinyBrowser worker could not load or crashed; check the browser console/network for bundled WASM assets",
						),
					);
				active.onmessage = (
					event: MessageEvent<TinyBrowserWorkerMessage>,
				): void => {
					if (controller.signal.aborted || settled) return;
					const message = event.data;
					if (message.type === "progress")
						setState({
							status: `TinyBrowser: step ${message.step} of ${message.total}`,
							runId: job.runId,
						});
					else if (message.type === "result") finish(message.result);
					else if (message.type === "request") {
						void exchangeTinyBrowserRequest(
							appId,
							clientId,
							job,
							message.request,
							controller.signal,
						)
							.then((response) => {
								if (!settled && !controller.signal.aborted)
									active.postMessage({
										type: "response",
										id: message.id,
										response,
									});
							})
							.catch((failure: unknown) =>
								finish(
									errorResult(
										job,
										`TinyBrowser isolated transport failed: ${failure instanceof Error ? failure.message : "unknown error"}`,
									),
								),
							);
					}
				};
				active.postMessage({ type: "start", job });
			});
		const poll = async (): Promise<void> => {
			try {
				const job = await claimTinyBrowserJob(appId, clientId);
				if (controller.signal.aborted) {
					if (job)
						await finishTinyBrowserJob(
							appId,
							clientId,
							job,
							errorResult(
								job,
								"The Testing tab was closed before replay",
							),
						);
					return;
				}
				if (job) {
					current = job;
					setState({
						status: "Loading TinyBrowser WASM…",
						runId: job.runId,
					});
					const result = await execute(job);
					if (!controller.signal.aborted) {
						await finishTinyBrowserJob(
							appId,
							clientId,
							job,
							result,
						);
						setState({
							status: "TinyBrowser ready · keep this tab open",
							runId: job.runId,
						});
					}
					current = null;
				} else
					setState((previous) => ({
						...previous,
						status: "TinyBrowser ready · keep this tab open",
					}));
			} catch (failure: unknown) {
				if (!controller.signal.aborted)
					setState((previous) => ({
						...previous,
						status: `TinyBrowser worker: ${failure instanceof Error ? failure.message : "connection failed"}`,
					}));
			} finally {
				if (!controller.signal.aborted)
					timer = setTimeout(() => void poll(), 1000);
			}
		};
		void poll();
		return () => {
			controller.abort();
			clearTimeout(timer);
			worker?.terminate();
			if (current)
				void finishTinyBrowserJob(
					appId,
					clientId,
					current,
					errorResult(
						current,
						"The Testing tab was closed during replay",
					),
				).catch(() => {
					/* The backend deadline still expires the job and fixture. */
				});
		};
	}, [appId, isEnabled]);
	return state;
};
