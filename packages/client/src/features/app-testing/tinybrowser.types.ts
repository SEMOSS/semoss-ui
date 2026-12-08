import type { AppTestRecording } from "./app-test.types";

/** A private, caller-owned backend job. Never persist or log the lease/root. */
export interface TinyBrowserJob {
	runId: string;
	jobId: string;
	lease: string;
	root: string;
	timeoutMs: number;
	recording: AppTestRecording;
}

export interface TinyBrowserRequest {
	method: string;
	url: string;
	body: string;
}

export interface TinyBrowserResponse {
	status: number;
	contentType: string;
	body: Uint8Array;
}

/** Client-reported evidence; the backend derives identity and assertion counts. */
export interface TinyBrowserResult {
	status: "PASSED" | "FAILED" | "ERROR";
	stepsAttempted: number;
	stepsCompleted: number;
	classification?: string;
	reason?: string;
	cleanup?: {
		status: "PASSED" | "ERROR";
		stepsAttempted: number;
		stepsCompleted: number;
	};
}

export type TinyBrowserWorkerMessage =
	| { type: "request"; id: number; request: TinyBrowserRequest }
	| { type: "progress"; step: number; total: number }
	| { type: "result"; result: TinyBrowserResult };
