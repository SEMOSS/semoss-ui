import type { A2uiActionMetadata, A2uiActionPayload } from "@semoss/a2ui";
import { isRecord } from "@semoss/utility/object";
import type { ToolCallOutcome } from "../../components/tool-view/tool-view.types";

/** What the user has done with an input form in this view. */
export type A2uiDecision = "responded" | null;

/**
 * The outcome a pressed button resolves a `ShowUI` call with: the action, whose `context` holds
 * the values it bound, and the data model in `metadata` only when the surface asked for it.
 */
export function a2uiActionOutcome(
	action: A2uiActionPayload,
	metadata: A2uiActionMetadata | undefined,
): ToolCallOutcome {
	return {
		userAction: "a2ui-action",
		summary: "The user responded to the interactive interface.",
		result: { version: "1.0", action, ...(metadata ? { metadata } : {}) },
	};
}

/**
 * The outcome that tells the agent its interface was invalid so it can repair it. English
 * on purpose: the model reads it, not the user.
 */
export function a2uiInvalidOutcome(error: string): ToolCallOutcome {
	return {
		userAction: "a2ui-invalid",
		summary:
			"The interface is invalid, so the user did not see it and has not answered. Correct the error and call ShowUI again. After two invalid attempts, ask in plain text instead.",
		result: { error: error.slice(0, 2000) },
	};
}

/**
 * The values an answered form sent: the `context` of the action in a saved `ShowUI` result, or
 * undefined when the call has no result or it is not an A2UI action. A harness run saves the
 * whole outcome, so the action sits under its `result`; the bare result is read as well. The
 * form shows the values in its inputs once it is closed.
 */
export function a2uiSubmittedValues(
	result: string | undefined,
): Record<string, unknown> | undefined {
	if (!result) {
		return undefined;
	}
	try {
		const parsed: unknown = JSON.parse(result);
		const body =
			isRecord(parsed) && isRecord(parsed.result)
				? parsed.result
				: parsed;
		const action = isRecord(body) ? body.action : undefined;
		const context = isRecord(action) ? action.context : undefined;
		return isRecord(context) ? context : undefined;
	} catch {
		return undefined;
	}
}
