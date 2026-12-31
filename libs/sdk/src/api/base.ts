import { sleep } from "@semoss/utility/async";
import { Env } from "../env";
import { CSRF, get, post } from "../utility";
/**
 * Get the System's configuration information
 */
export const getSystemConfig = async () => {
	// get the response
	// nulls are left out of backend responses, so a field that may be null is optional
	const response = await get<{
		/**
		 * The session's logins: the account name by provider, keyed by its
		 * upper case label such as `NATIVE` or `MICROSOFT`. Empty when signed
		 * out.
		 */
		logins: { [key: string]: string };
		/** The user id and name of each login, keyed like `logins`. Empty when signed out. */
		loginDetails: {
			[key: string]: {
				id: string;
				name: string;
				san?: Record<string, string>;
			};
		};
		/** The login the session belongs to, in upper case. Only sent when signed in. */
		primaryLogin?: string;
		/**
		 * What each OAuth sign in lets connectors use, by provider and app. Only
		 * sent for a signed in, non anonymous user.
		 */
		connectorAccess?: { [provider: string]: { [app: string]: boolean } };
		/**
		 * List of available providers (logins) that are available
		 */
		availableProviders: {
			/** The provider's lower case key, such as `native` or `ms`. */
			provider: string;
			/** The name shown for it. */
			name: string;
			/** The provider's upper case label, such as `NATIVE` or `MICROSOFT`. */
			label: string;
			isOauth: boolean;
		}[];
		/** Catalog metadata fields for engines */
		databaseMetaKeys: {
			metakey: string;
			display_order: number;
			single_multi: string;
			display_options?: string;
			display_values?: string;
		}[];
		/** Catalog metadata fields for projects */
		projectMetaKeys: {
			metakey: string;
			display_order: number;
			single_multi: string;
			display_options?: string;
			display_values?: string;
		}[];
		/** The active admin theme, or empty when there is none. */
		theme: {
			ID?: string;
			THEME_NAME?: string;
			/** The theme as a JSON string. */
			THEME_MAP?: string;
			IS_ACTIVE?: boolean;
		};
		/** Left out when the server cannot read its version. */
		version?: { version: string; datetime: string };
		/** Whether people may create native accounts. */
		nativeRegistration: boolean;
		/** Whether people searches can look in the organization's Microsoft directory */
		msGraphLookup: boolean;
		/** Whether requests must carry a CSRF token. */
		csrf: boolean;
		/** Whether the server can run R. */
		r: boolean;
		/** Whether the server can run Python. */
		python: boolean;
		/** Whether people who have not signed in may use the server. */
		anonymousUsers: boolean;
		/** Whether in-app notifications are on. */
		notificationEnabled: boolean;
		/** Whether headed app regression playback is permitted on the backend; absent means false. */
		appTestAllowHeaded?: boolean;
		/** Whether only admins see the menu bar. */
		adminOnlyViewMenuBarFlag: boolean;
		/**
		 * Whether only admins may point a project, of any type, at an external
		 * MCP server.
		 */
		adminOnlyProjectExternalMcp: boolean;
		/** Whether the audit log is on. */
		auditLogEnabled: boolean;
		/** How many minutes an idle session lasts. */
		timeout: number;
		/** The password rules for native accounts; left out when they cannot be read. */
		passwordRequirements?: {
			minPassLength: number;
			requireUpperCase: boolean;
			requireLowerCase: boolean;
			requireNumeric: boolean;
			requireSpecial: boolean;
			passwordExpirationDays: number;
			requireAdminResetForExpiration: boolean;
			allowUserChangePassword: boolean;
			passReuseCount: number;
			daysToLock: number;
			daysToLockEmail: number;
		};
		[key: string]: unknown;
	}>(`${Env.MODULE}/api/config`);

	if (response.data?.csrf) {
		// enable csrf; the config does not carry the token, so a token already
		// fetched through /api/config/fetchCsrf is kept rather than cleared
		CSRF.isEnabled = true;
		const token = response.data["X-CSRF-Token"];
		if (typeof token === "string" && token) {
			CSRF.token = token;
		}
	}

	// save the config data
	return response.data;
};

/**
 * Run a pixel string
 *
 * @param pixel - pixel
 * @param insightId - id of the insight to run
 */
export const runPixel = async <O extends unknown[] | []>(
	pixel: string,
	insightId?: string,
) => {
	if (!pixel) {
		throw new Error("Missing Pixel");
	}

	const body: Record<string, unknown> = {
		expression: pixel,
	};

	if (insightId) {
		body.insightId = insightId;
	}

	// try to add the timezone
	try {
		body.tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
	} catch {}

	const response = await post<{
		insightID: string;
		pixelReturn: {
			isMeta: boolean;
			operationType: string[];
			output: O[number];
			pixelExpression: string;
			pixelId: string;
			additionalOutput?: unknown;
			timeToRun: number;
		}[];
	}>(`${Env.MODULE}/api/engine/runPixel`, body, {});

	// collect the errors
	const errors: string[] = [];
	for (const p of response.data.pixelReturn) {
		const { output, operationType } = p;

		if (operationType.indexOf("ERROR") > -1) {
			// output isn't always a string - avoid "[object Object]"
			errors.push(
				typeof output === "string" ? output : JSON.stringify(output),
			);
		}
	}

	return {
		errors: errors,
		insightId: response.data.insightID,
		pixelReturn: response.data.pixelReturn,
	};
};

/**
 * Asyncronously run a pixel string
 *
 * @param pixel - pixel
 * @param insightId - id of the insight to run
 */
export const runPixelAsync = async (pixel: string, insightId?: string) => {
	if (!pixel) {
		throw Error("No Pixel To Execute");
	}

	const body: Record<string, unknown> = {
		expression: pixel,
	};

	if (insightId) {
		body.insightId = insightId;
	}

	// try to add the timezone
	try {
		body.tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
	} catch {}

	const response = await post<{
		jobId: string;
	}>(`${Env.MODULE}/api/engine/runPixelAsync`, body, {});

	return {
		jobId: response.data.jobId,
	};
};

/**
 * @name getPixelAsyncResult
 * @description Gets results for async pixel calls
 */
export const getPixelAsyncResult = async <O extends unknown[] | []>(
	jobId: string,
) => {
	if (!jobId) {
		throw Error("No job id provided to get pixel response");
	}

	const body = {
		jobId: jobId,
	};

	const response = await post<{
		insightID: string;
		pixelReturn: {
			isMeta: boolean;
			operationType: string[];
			output: O[number];
			pixelExpression: string;
			pixelId: string;
			additionalOutput?: unknown;
			timeToRun: number;
		}[];
	}>(`${Env.MODULE}/api/engine/result`, body, {});

	// collect the errors
	const errors: string[] = [];
	for (const p of response.data.pixelReturn) {
		const { output, operationType } = p;

		if (operationType.indexOf("ERROR") > -1) {
			// output isn't always a string - avoid "[object Object]"
			errors.push(
				typeof output === "string" ? output : JSON.stringify(output),
			);
		}
	}

	return {
		errors: errors,
		insightId: response.data.insightID,
		results: response.data.pixelReturn,
	};
};

/**
 * @deprecated use getPixelJobStreaming
 * Get a partial result from the insight
 * @param insightId - id of the insight to run
 */
export const partial = async (insightId: string) => {
	const response = await post<{
		message: {
			new: string;
			total: string;
		};
		status: string;
	}>(`${Env.MODULE}/api/engine/partial`, {
		jobId: insightId,
	});

	return response.data;
};

/**
 * Get the console message from an insight
 * @param insightId - id of the insight to run
 */
export const console = async (insightId: string) => {
	const response = await post<{
		message: string[];
		status: string;
	}>(`${Env.MODULE}/api/engine/console`, {
		jobId: insightId,
	});

	return response.data;
};

/**
 * Job statuses after which a pixel job writes nothing more to its console:
 * it finished, failed or was canceled, or the backend no longer knows it.
 */
const FINISHED_CONSOLE_STATUSES = new Set([
	"ProgressComplete",
	"Complete",
	"Error",
	"Canceled",
	"UnknownJob",
]);

/** Where {@link watchPixelConsole} sends a job's console lines, and how to stop it. */
export interface WatchPixelConsoleOptions {
	/** Called with the lines the job wrote since the last call, oldest first. Never called with none. */
	onLines: (lines: string[]) => void;
	/** Stops watching. The job itself keeps running on the server. */
	signal?: AbortSignal;
	/** Milliseconds between reads of the console. Defaults to 1000. */
	intervalMs?: number;
}

/**
 * Send a pixel job's console lines to `onLines` as the job writes them, then
 * return the job's result once it finishes. The lines are what the job's
 * reactors log at info level through their job logger.
 *
 * @param jobId - The job id returned from {@link runPixelAsync}.
 * @param options - Where the lines go, and how to stop watching.
 * @returns The job's results, with any pixel errors in `errors`.
 * @throws When a request fails, or with the abort reason when `signal` aborts.
 */
export const watchPixelConsole = async <O extends unknown[] | []>(
	jobId: string,
	{ onLines, signal, intervalMs = 1000 }: WatchPixelConsoleOptions,
) => {
	if (!jobId) {
		throw Error("No job id provided to watch");
	}

	// each read returns only the lines written since the read before it
	const readConsole = async () => {
		const { message, status } = await console(jobId);
		if (message.length > 0) {
			onLines(message);
		}
		return status;
	};

	signal?.throwIfAborted();
	let status = await readConsole();
	while (!FINISHED_CONSOLE_STATUSES.has(status)) {
		await sleep(intervalMs);
		signal?.throwIfAborted();
		status = await readConsole();
	}

	// the backend reads the lines before the status, so lines written while
	// the job finished arrive on one more read
	await readConsole();
	signal?.throwIfAborted();

	return getPixelAsyncResult<O>(jobId);
};

/** A content chunk from a streaming pixel job */
export type PixelStreamContentMessage = {
	stream_type: "content";
	data: {
		/** Incremental content chunk from the LLM */
		content?: string;
		/** Stop reason */
		finish_reason?: string;
	};
};

/** A tool-call chunk from a streaming pixel job */
export type PixelStreamToolMessage = {
	stream_type: "tool";
	data: {
		/** Index of the tool call within this turn */
		index?: number;
		/** Tool call id; present on the opening chunk for a given index */
		id?: string;
		/** Tool call type, typically "function" */
		type?: string;
		/** Function delta — name arrives once, arguments arrive as JSON string chunks */
		function?: {
			name?: string;
			arguments?: string;
		};
		/** Stop reason; present on the final tool chunk */
		finish_reason?: string;
	};
};

/** A thinking chunk from a streaming pixel job */
export type PixelStreamThinkingMessage = {
	stream_type: "thinking";
	data: {
		/** Incremental thinking chunk from the LLM */
		thinking?: string;
		/** Stop reason */
		finish_reason?: string;
	};
};

/** A token usage chunk from a streaming pixel job */
export type PixelStreamUsageMessage = {
	stream_type: "usage";
	data: {
		/** Tokens in the prompt */
		input_tokens?: number;
		/** Tokens in the response */
		output_tokens?: number;
	};
};

/** Union of all message chunk types yielded by a streaming pixel job */
export type PixelStreamMessage =
	| PixelStreamContentMessage
	| PixelStreamToolMessage
	| PixelStreamThinkingMessage
	| PixelStreamUsageMessage;

/** Status values returned by the pixelJobStreaming endpoint */
export type PixelJobStreamingStatus =
	| "Created"
	| "Submitted"
	| "Canceled"
	| "InProgress"
	| "ProgressComplete"
	| "Streaming"
	| "Complete"
	| "Paused"
	| "Error"
	| "UnknownJob";

/**
 * Fetch the latest message chunks and status for an async pixel job.
 * Each call returns only the chunks received since the last poll.
 * For a managed polling loop use {@link streamPixelJob} instead.
 *
 * @param jobId - The job ID returned from runPixelAsync
 */
export const getPixelJobStreaming = async (jobId: string) => {
	if (!jobId) {
		throw new Error("No job id provided for streaming");
	}

	const response = await post<{
		message: PixelStreamMessage[];
		status: PixelJobStreamingStatus;
	}>(`${Env.MODULE}/api/engine/pixelJobStreaming`, { jobId });

	return response.data;
};
