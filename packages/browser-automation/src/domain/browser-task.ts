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
	maxActions: number;
	signal: AbortSignal;
	progress: (step: number) => void;
	perform: (
		plan: Record<string, unknown>,
		step: number,
	) => Promise<AutomationHistoryEntry>;
}

/** Reserve a final observation after the last allowed action. */
export async function runBrowserTask(task: BrowserTask) {
	const history: AutomationHistoryEntry[] = [];
	const limit = Math.min(25, Math.max(1, task.maxActions));
	for (;;) {
		task.signal.throwIfAborted();
		const step = history.length + 1;
		task.progress(Math.min(step, limit));
		const args = {
			engine: task.engine,
			roomId: task.roomId,
			sessionId: task.sessionId,
			goal: task.goal,
			history: JSON.stringify(history),
			iteration: Math.min(step, limit),
			maxIterations: limit,
			limit: 20,
		};
		const pixel = Object.entries(args)
			.map(([key, value]) => `${key}=${JSON.stringify(value)}`)
			.join(", ");
		const response = await runPixel<Record<string, unknown>>(
			`PlanNextPlaywrightAction(${pixel});`,
			task.insightId,
			task.signal,
		);
		task.signal.throwIfAborted();
		const plan = response.pixelReturn?.[0]?.output;
		if (!isRecord(plan) || plan.success !== true) {
			throw new Error(
				isRecord(plan) && typeof plan.error === "string"
					? plan.error
					: "Browser planning failed.",
			);
		}
		const reason = typeof plan.reason === "string" ? plan.reason : "";
		const page = {
			url: plan.pageUrl,
			title: plan.pageTitle,
			tabId: plan.tabId,
		};
		const result = { page, steps: history.length };
		if (plan.goalReached === true) {
			if (typeof plan.evidence !== "string" || !plan.evidence.trim()) {
				return {
					...result,
					status: "uncertain",
					summary:
						"The planner could not confirm the outcome from visible page text. Check the page before repeating any action.",
					plannerReport: reason,
				};
			}
			return {
				...result,
				status: "completed",
				summary: reason || "The browser reached the goal.",
				evidence: plan.evidence,
			};
		}
		if (!isRecord(plan.action)) {
			return {
				...result,
				status: "blocked",
				summary: reason || "No safe next action is available.",
			};
		}
		if (history.length >= limit) {
			return {
				...result,
				status: "limit_reached",
				summary:
					"The action limit was reached before completion could be confirmed.",
			};
		}
		const action = plan.action;
		if (action.isPassword === true)
			return {
				...result,
				status: "blocked",
				summary: "Take over the browser to sign in.",
			};
		if (
			action.type !== "scroll" &&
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
				...result,
				status: "blocked",
				summary: "The same action was repeated without progress.",
			};
		}
		history.push(await task.perform(plan, step));
	}
}
