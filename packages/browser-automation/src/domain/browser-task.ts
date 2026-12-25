import { isRecord } from "@semoss/utility/object";
import { runPixel } from "../semoss/pixel";

export type AutomationHistoryEntry = {
	iteration: number;
	type: "click" | "fill" | "select" | "scroll";
	label: string;
	value?: string;
	pageUrl: string;
	reason: string;
};

interface BrowserTask {
	goal: string;
	engine: string;
	roomId: string;
	sessionId: string;
	insightId: string;
	maxActions?: number;
	visual?: boolean;
	saveFinalScreenshot?: boolean;
	signal: AbortSignal;
	progress: (step: number) => void;
	perform: (
		plan: Record<string, unknown>,
		step: number,
	) => Promise<AutomationHistoryEntry>;
}

const HISTORY_WINDOW = 25;

function repeatingScroll(views: string[], directions: number[]) {
	const [a, b, c, d] = views.slice(-4);
	if (views.length >= 3 && new Set(views.slice(-3)).size === 1) return true;
	if (views.length >= 4 && a === c && b === d) return true;
	const last = directions.slice(-6);
	return (
		last.length === 6 &&
		last.every((v, i) => v !== 0 && (i === 0 || v === -last[i - 1]))
	);
}

// A dispatched socket action can still take effect after we stop waiting.
function waitForAction(
	action: Promise<AutomationHistoryEntry>,
	signal: AbortSignal,
) {
	return new Promise<AutomationHistoryEntry>((resolve, reject) => {
		const stop = () => reject(signal.reason);
		signal.addEventListener("abort", stop, { once: true });
		action
			.then(resolve, reject)
			.finally(() => signal.removeEventListener("abort", stop));
		if (signal.aborted) stop();
	});
}

async function finalScreenshot(
	task: BrowserTask,
	page: { url: unknown; tabId: unknown },
) {
	if (typeof page.tabId !== "string" || typeof page.url !== "string")
		return { screenshotUnavailable: true };
	const args = {
		sessionId: task.sessionId,
		roomId: task.roomId,
		tabId: page.tabId,
		expectedUrl: page.url,
		saveScreenshot: true,
	};
	try {
		const pixel = Object.entries(args)
			.map(([key, value]) => `${key}=${JSON.stringify(value)}`)
			.join(", ");
		const response = await runPixel<Record<string, unknown>>(
			`InspectPlaywrightBrowser(${pixel});`,
			task.insightId,
			AbortSignal.any([task.signal, AbortSignal.timeout(6000)]),
		);
		const output = response.pixelReturn?.[0]?.output;
		if (
			isRecord(output) &&
			output.status === "observed" &&
			output.tabId === page.tabId &&
			output.url === page.url &&
			isRecord(output.screenshot)
		) {
			return { screenshot: output.screenshot };
		}
	} catch {
		// A missing preview must not change the outcome of a completed task.
	}
	return { screenshotUnavailable: true };
}

/** Observe after the last action and retain verified findings if the user stops early. */
export async function runBrowserTask(task: BrowserTask) {
	const history: AutomationHistoryEntry[] = [];
	let steps = 0;
	let visionUnavailable = false;
	let usedVision = false;
	const limit =
		task.maxActions === undefined
			? undefined
			: Math.max(1, task.maxActions);
	const findings: string[] = [];
	const views: string[] = [];
	const directions: number[] = [];
	let page: { url: unknown; title: unknown; tabId: unknown } | undefined;
	let observedAt = 0;
	let pending: { type: unknown; label: string } | undefined;
	const timeout = AbortSignal.timeout(10 * 60_000);
	const signal = AbortSignal.any([task.signal, timeout]);
	async function screenshot() {
		return usedVision && task.saveFinalScreenshot && page && !signal.aborted
			? finalScreenshot(task, page)
			: {};
	}
	function partial(status: string, summary: string) {
		return {
			status,
			summary,
			steps,
			page,
			observedAfterSteps: observedAt,
			findings,
			recentActions: history.slice(-5).map(({ type, label }) => ({
				type,
				label: label.slice(0, 120),
			})),
			...(pending ? { unconfirmedAction: pending } : {}),
			...(pending || observedAt < steps
				? {
						warning:
							"The last action may have taken effect. Its outcome has not been verified. Do not repeat it.",
					}
				: {}),
		};
	}
	try {
		for (;;) {
			signal.throwIfAborted();
			const step = steps + 1;
			task.progress(steps);
			const args = {
				engine: task.engine,
				roomId: task.roomId,
				sessionId: task.sessionId,
				goal: task.goal,
				visual:
					!visionUnavailable &&
					(task.visual === true || directions.length === 2),
				history: JSON.stringify(history),
				iteration: limit === undefined ? step : Math.min(step, limit),
				...(limit === undefined ? {} : { maxIterations: limit }),
				limit: 20,
			};
			const pixel = Object.entries(args)
				.map(([key, value]) => `${key}=${JSON.stringify(value)}`)
				.join(", ");
			const response = await runPixel<Record<string, unknown>>(
				`PlanNextPlaywrightAction(${pixel});`,
				task.insightId,
				signal,
			);
			signal.throwIfAborted();
			const plan = response.pixelReturn?.[0]?.output;
			if (!isRecord(plan) || plan.success !== true) {
				throw new Error(
					isRecord(plan) && typeof plan.error === "string"
						? plan.error
						: "Browser planning failed.",
				);
			}
			if (plan.visionUsed === true) usedVision = true;
			if (plan.visionUnavailable === true) visionUnavailable = true;
			const reason = typeof plan.reason === "string" ? plan.reason : "";
			if (page?.url !== plan.pageUrl || page?.tabId !== plan.tabId) {
				views.length = 0;
				directions.length = 0;
			}
			page = {
				url: plan.pageUrl,
				title: plan.pageTitle,
				tabId: plan.tabId,
			};
			observedAt = steps;
			const evidence =
				typeof plan.evidence === "string" ? plan.evidence.trim() : "";
			if (evidence && !findings.includes(evidence)) {
				findings.push(evidence);
				if (findings.length > 8) findings.shift();
			}
			if (plan.goalReached === true) {
				if (!evidence)
					return {
						...partial(
							"uncertain",
							"The planner could not confirm the outcome from visible page text. Check the page before repeating any action.",
						),
						plannerReport: reason,
					};
				return {
					page,
					steps,
					...(await screenshot()),
					status: "completed",
					summary: reason || "The browser reached the goal.",
					evidence,
				};
			}
			if (!isRecord(plan.action))
				return partial(
					"blocked",
					reason || "No safe next action is available.",
				);
			if (limit !== undefined && steps >= limit)
				return partial(
					"limit_reached",
					"The browser reached the selected step limit before completion could be confirmed.",
				);
			const action = plan.action;
			if (action.isPassword === true)
				return partial("blocked", "Take over the browser to sign in.");
			if (action.type === "scroll") {
				if (typeof plan.scrollTop === "number")
					views.push(
						JSON.stringify([
							Math.round(plan.scrollTop),
							plan.viewportKey,
						]),
					);
				directions.push(Math.sign(Number(action.deltaY)));
				if (views.length > 4) views.shift();
				if (directions.length > 6) directions.shift();
				if (repeatingScroll(views, directions))
					return {
						...partial(
							"blocked",
							"Scrolling is repeating without progress.",
						),
						...(await screenshot()),
					};
			} else {
				views.length = 0;
				directions.length = 0;
				if (
					history.length >= 2 &&
					history
						.slice(-2)
						.every(
							(entry) =>
								entry.pageUrl === plan.pageUrl &&
								entry.type === action.type &&
								entry.label === action.label &&
								entry.value === action.value,
						)
				) {
					return {
						...partial(
							"blocked",
							"The same action was repeated without progress.",
						),
						...(await screenshot()),
					};
				}
			}
			pending = {
				type: action.type,
				label:
					typeof action.label === "string"
						? action.label.slice(0, 120)
						: "",
			};
			history.push(await waitForAction(task.perform(plan, step), signal));
			steps++;
			if (history.length > HISTORY_WINDOW) history.shift();
			pending = undefined;
		}
	} catch (error) {
		if (signal.aborted && signal.reason === "user-stop")
			return partial("stopped", "Task stopped by the user.");
		if (timeout.aborted && signal.reason === timeout.reason)
			return partial(
				"timed_out",
				"The task timed out before completion could be confirmed.",
			);
		throw error;
	}
}
