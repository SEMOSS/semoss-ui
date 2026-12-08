import { useEffect, useMemo, useRef, useState } from "react";
import { useSessionPixel } from "@semoss/sdk/react";
import {
	deleteAppTestRecording,
	deleteInvalidAppTestFile,
	getAppTestDatabase,
	getAppTestRun,
	parseAppTestDiscovery,
	parseAppTestUpload,
	runAllAppTests,
	runAppTests,
	saveAppTestRecording,
} from "@/api/app-testing";
import type {
	AppTestBrowserOptions,
	AppTestInvalidFile,
	AppTestRecording,
	AppTestRecordingSummary,
	AppTestRun,
	AppTestStep,
} from "./app-test.types";
import type { IframeRecorder } from "./iframe-recorder";
import {
	appendRecordedStep,
	attachIframeRecorder,
	isStableSelector,
} from "./iframe-recorder";
import { useTinyBrowserWorker } from "./use-tinybrowser-worker";

interface AppTestingState {
	steps: AppTestStep[];
	/** Steps whose target has no unique data-testid; a recording with any cannot be saved. */
	weakSteps: number;
	isRecording: boolean;
	isPickingCheck: boolean;
	isSaving: boolean;
	isRunning: boolean;
	isAccessible: boolean;
	selectedId: string;
	setSelectedId: (id: string) => void;
	run: AppTestRun | null;
	notice: string;
	error: string;
	recordings: AppTestRecordingSummary[];
	invalidFiles: AppTestInvalidFile[];
	/** Configured replay provider; absent when older backends omit it. */
	browserEngine?: "CHROMIUM" | "TINYBROWSER" | "TINYBROWSER_WASM";
	browserStatus: string;
	deleteInvalidFile: (fileName: string) => Promise<void>;
	isLoading: boolean;
	refreshRecordings: () => void;
	/** Changes after successful test-file mutations, invalidating history summaries. */
	testsRevision: number;
	startRecording: () => Promise<void>;
	stopRecording: () => void;
	addCheck: () => void;
	save: (name: string, description: string) => Promise<void>;
	updateRecording: (recording: AppTestRecording) => Promise<void>;
	deleteRecording: (id: string) => Promise<void>;
	startRun: (
		recordingId: string,
		options?: AppTestBrowserOptions,
	) => Promise<void>;
	runAll: (options?: AppTestBrowserOptions) => Promise<void>;
	uploadTest: (file: File) => Promise<void>;
	refreshRun: () => Promise<void>;
	discard: () => void;
}

/** Own recording listeners, draft lifetime, saves and bounded result polling. */
export const useAppTesting = (
	appId: string,
	frame: HTMLIFrameElement | null,
): AppTestingState => {
	const query = useSessionPixel<unknown>(
		`META | ListAppTestRecordings(project=${JSON.stringify([appId])});`,
	);
	const parsed = useMemo(() => {
		if (query.status !== "SUCCESS")
			return {
				recordings: [],
				invalid: [],
				testDatabaseEnabled: false,
				browserEngine: undefined,
				error: "",
			};
		try {
			return {
				...parseAppTestDiscovery(appId, query.data),
				error: "",
			};
		} catch {
			return {
				recordings: [],
				invalid: [],
				testDatabaseEnabled: false,
				browserEngine: undefined,
				error: "The saved tests could not be read.",
			};
		}
	}, [appId, query.data, query.status]);
	const [previousDiscovery, setPreviousDiscovery] = useState<{
		appId: string;
		data: typeof parsed;
	} | null>(null);
	useEffect(() => {
		if (query.status === "SUCCESS" && !parsed.error) {
			setPreviousDiscovery({ appId, data: parsed });
		}
	}, [appId, parsed, query.status]);
	const discovery =
		(query.status === "INITIAL" || query.status === "LOADING") &&
		previousDiscovery?.appId === appId
			? previousDiscovery.data
			: parsed;
	const [testsRevision, setTestsRevision] = useState(0);
	const refreshAfterMutation = (): void => {
		query.refresh();
		setTestsRevision((revision) => revision + 1);
	};
	const [steps, setSteps] = useState<AppTestStep[]>([]);
	const [startPath, setStartPath] = useState("");
	const [isRecording, setIsRecording] = useState(false);
	const [isPickingCheck, setIsPickingCheck] = useState(false);
	const [isSaving, setIsSaving] = useState(false);
	const [isPreparingRecording, setIsPreparingRecording] = useState(false);
	const [isStartingRun, setIsStartingRun] = useState(false);
	const [isAccessible, setIsAccessible] = useState(false);
	const [selectedId, setSelectedId] = useState("__platform_smoke__");
	const [error, setError] = useState("");
	const [notice, setNotice] = useState("");
	const [run, setRun] = useState<AppTestRun | null>(null);
	const recorder = useRef<IframeRecorder | null>(null);
	const lifetime = useRef<AbortController | null>(null);
	const runStartedAt = useRef(0);
	const browserWorker = useTinyBrowserWorker(
		appId,
		discovery.browserEngine === "TINYBROWSER_WASM",
	);
	useEffect(() => {
		if (!browserWorker.runId) return;
		runStartedAt.current = Date.now();
		setRun({
			runId: browserWorker.runId,
			target: appId,
			status: "RUNNING",
			browserEngine: "TINYBROWSER_WASM",
		});
	}, [appId, browserWorker.runId]);
	const weakSteps = steps.filter(
		(step) =>
			(step.selector && !isStableSelector(step.selector)) ||
			(step.targetSelector && !isStableSelector(step.targetSelector)),
	).length;

	useEffect(() => {
		const controller = new AbortController();
		lifetime.current = controller;
		return () => controller.abort();
	}, []);

	useEffect(() => {
		const checkAccess = (): void => {
			try {
				const url = frame?.contentDocument?.URL;
				const expected = frame
					? new URL(frame.src, window.location.href)
					: null;
				const actual =
					url && url !== "about:blank" ? new URL(url) : null;
				setIsAccessible(
					Boolean(
						actual &&
							expected &&
							actual.origin === expected.origin &&
							actual.pathname.startsWith(expected.pathname),
					),
				);
			} catch {
				setIsAccessible(false);
			}
		};
		frame?.addEventListener("load", checkAccess);
		checkAccess();
		return () => {
			frame?.removeEventListener("load", checkAccess);
			if (recorder.current) {
				recorder.current.stop();
				recorder.current = null;
				setIsRecording(false);
				setIsPickingCheck(false);
				setNotice(
					"Recording stopped because the app preview reloaded. Save or discard the captured steps.",
				);
			}
			setIsAccessible(false);
		};
	}, [frame]);

	const isRunning =
		isStartingRun ||
		run?.status === "RUNNING" ||
		run?.status === "QUEUED" ||
		run?.browserOpen === true;
	useEffect(() => {
		if (
			!run ||
			(!["RUNNING", "QUEUED"].includes(run.status) && !run.browserOpen)
		)
			return;
		let isCancelled = false;
		const timer = window.setTimeout(async () => {
			try {
				if (
					Date.now() - runStartedAt.current >
					180_000 + (run.keepOpen ? 60_000 : 0)
				) {
					throw new Error(
						"The run is taking longer than expected. Refresh its result to check again.",
					);
				}
				const result = await getAppTestRun(appId, run.runId);
				if (!isCancelled) setRun(result);
			} catch (failure: unknown) {
				if (!isCancelled) {
					setError(
						failure instanceof Error
							? failure.message
							: "Could not read the run result",
					);
					setRun({ ...run, status: "UNKNOWN", browserOpen: false });
				}
			}
		}, 1_000);
		return () => {
			isCancelled = true;
			window.clearTimeout(timer);
		};
	}, [appId, run]);

	const stopRecording = (): void => {
		recorder.current?.stop();
		recorder.current = null;
		setIsRecording(false);
		setIsPickingCheck(false);
	};

	const startRecording = async (): Promise<void> => {
		if (
			!frame ||
			!isAccessible ||
			isPreparingRecording ||
			isSaving ||
			isRunning
		)
			return;
		const signal = lifetime.current?.signal;
		const originalUrl = frame.src;
		setIsPreparingRecording(true);
		try {
			const configuration = await getAppTestDatabase(appId);
			if (signal?.aborted) return;
			if (frame.src !== originalUrl)
				throw new Error(
					"The app preview changed. Try recording again.",
				);
			if (
				configuration.enabled &&
				!new URL(frame.src, window.location.href).pathname.includes(
					"/app-test-preview/",
				)
			)
				throw new Error(
					"Open Test Preview in Test Database before recording. The normal app still uses its usual database.",
				);
		} catch (failure: unknown) {
			if (!signal?.aborted)
				setError(
					failure instanceof Error
						? failure.message
						: "Could not check the test database mode",
				);
			return;
		} finally {
			if (!signal?.aborted) setIsPreparingRecording(false);
		}

		try {
			const actual = new URL(frame.contentDocument?.URL ?? "");
			const base = new URL(frame.src, window.location.href);
			setStartPath(
				actual.pathname.slice(base.pathname.length) +
					actual.search +
					actual.hash,
			);
		} catch {
			setError(
				"The app document cannot be recorded. Reload it and try again.",
			);
			return;
		}
		setError("");
		setNotice("");
		setSteps([]);
		setRun(null);
		setIsRecording(true);
		recorder.current = attachIframeRecorder(
			frame,
			(step) => {
				setSteps((current) => {
					if (current.length >= 300) return current;
					return appendRecordedStep(current, step);
				});
			},
			setNotice,
			setIsPickingCheck,
		);
	};

	// Stop rather than silently dropping actions after the supported recording size.
	useEffect(() => {
		if (steps.length < 300 || !isRecording) return;
		recorder.current?.stop();
		recorder.current = null;
		setIsRecording(false);
		setIsPickingCheck(false);
		setNotice(
			"Recording stopped at 300 steps. Save this recording before starting another.",
		);
	}, [isRecording, steps.length]);

	const addCheck = (): void => {
		recorder.current?.addCheck();
	};

	const save = async (name: string, description: string): Promise<void> => {
		if (weakSteps > 0) {
			throw new Error(
				`${weakSteps} step${weakSteps === 1 ? " has" : "s have"} no unique data-testid. Ask the assistant to add test ids to those elements, then record again.`,
			);
		}
		const signal = lifetime.current?.signal;
		setIsSaving(true);
		setError("");
		try {
			const result = await saveAppTestRecording(appId, {
				name,
				description,
				startPath,
				steps,
			});
			if (signal?.aborted) return;
			setSelectedId(result.id);
			setSteps([]);
			refreshAfterMutation();
		} catch (failure: unknown) {
			if (!signal?.aborted)
				setError(
					failure instanceof Error
						? failure.message
						: "Could not save the recording",
				);
			throw failure;
		} finally {
			if (!signal?.aborted) setIsSaving(false);
		}
	};

	const updateRecording = async (
		recording: AppTestRecording,
	): Promise<void> => {
		const signal = lifetime.current?.signal;
		setIsSaving(true);
		try {
			await saveAppTestRecording(appId, recording);
			if (!signal?.aborted) refreshAfterMutation();
		} finally {
			if (!signal?.aborted) setIsSaving(false);
		}
	};

	const deleteRecording = async (id: string): Promise<void> => {
		const signal = lifetime.current?.signal;
		setIsSaving(true);
		try {
			await deleteAppTestRecording(appId, id);
			if (!signal?.aborted) {
				if (selectedId === id) setSelectedId("__platform_smoke__");
				refreshAfterMutation();
			}
		} finally {
			if (!signal?.aborted) setIsSaving(false);
		}
	};

	const startRun = async (
		recordingId: string | null,
		options?: AppTestBrowserOptions,
	): Promise<void> => {
		if (isRunning || isSaving || isRecording) return;
		const signal = lifetime.current?.signal;
		setIsStartingRun(true);
		setError("");
		setRun(null);
		setSelectedId(recordingId ?? "");
		runStartedAt.current = Date.now();
		try {
			const result =
				recordingId === null
					? await runAllAppTests(appId, options)
					: await runAppTests(appId, recordingId, 1, options);
			if (!signal?.aborted) setRun(result);
		} catch (failure: unknown) {
			if (!signal?.aborted)
				setError(
					failure instanceof Error
						? failure.message
						: "Could not start the test run",
				);
		} finally {
			if (!signal?.aborted) setIsStartingRun(false);
		}
	};

	const uploadTest = async (file: File): Promise<void> => {
		if (isSaving || isRunning || isRecording || steps.length > 0) return;
		const signal = lifetime.current?.signal;
		setIsSaving(true);
		setError("");
		setNotice("");
		setRun(null);
		try {
			if (file.size === 0 || file.size > 256000)
				throw new Error(
					"Choose a non-empty test JSON file up to 256 KB.",
				);
			const draft = parseAppTestUpload(await file.text());
			if (signal?.aborted) return;
			const saved = await saveAppTestRecording(appId, draft);
			if (!signal?.aborted) {
				setSelectedId(saved.id);
				setNotice(`Imported ${saved.name}.`);
				refreshAfterMutation();
			}
		} catch (failure: unknown) {
			if (!signal?.aborted)
				setError(
					failure instanceof Error
						? failure.message
						: "Could not import this test",
				);
		} finally {
			if (!signal?.aborted) setIsSaving(false);
		}
	};

	const refreshRun = async (): Promise<void> => {
		if (!run) return;
		const signal = lifetime.current?.signal;
		try {
			const result = await getAppTestRun(appId, run.runId);
			if (!signal?.aborted) {
				setError("");
				setRun(result);
			}
		} catch (failure: unknown) {
			if (!signal?.aborted)
				setError(
					failure instanceof Error
						? failure.message
						: "Could not refresh the result",
				);
		}
	};

	return {
		steps,
		weakSteps,
		isRecording,
		isPickingCheck,
		isSaving: isSaving || isPreparingRecording,
		isRunning,
		isAccessible,
		selectedId,
		setSelectedId,
		run,
		notice,
		error: error || discovery.error || query.error?.message || "",
		recordings: discovery.recordings,
		invalidFiles: discovery.invalid,
		browserEngine: discovery.browserEngine,
		browserStatus: browserWorker.status,
		deleteInvalidFile: async (fileName: string): Promise<void> => {
			await deleteInvalidAppTestFile(appId, fileName);
			refreshAfterMutation();
		},
		isLoading: query.status === "INITIAL" || query.status === "LOADING",
		refreshRecordings: query.refresh,
		testsRevision,
		startRecording,
		stopRecording,
		addCheck,
		save,
		updateRecording,
		deleteRecording,
		startRun,
		runAll: (options) => startRun(null, options),
		uploadTest,
		refreshRun,
		discard: () => {
			setSteps([]);
			setNotice("");
		},
	};
};
