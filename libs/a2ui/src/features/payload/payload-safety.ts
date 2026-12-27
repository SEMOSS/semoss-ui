import { isRecord } from "@semoss/utility/object";
import {
	A2UI_ACTION_FUNCTION_NAMES,
	A2UI_FUNCTION_NAMES,
} from "../catalog/catalog-components";
import { A2uiPayloadError } from "./payload-errors";
import { MAX_JSON_DEPTH } from "./payload-limits";

/** Keys that would reach for JavaScript internals. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set([
	"__proto__",
	"prototype",
	"constructor",
]);

const ALLOWED_FUNCTIONS: ReadonlySet<string> = new Set(A2UI_FUNCTION_NAMES);
const ACTION_FUNCTIONS: ReadonlySet<string> = new Set(
	A2UI_ACTION_FUNCTION_NAMES,
);
// What `openUrl` may open: the SDK allows these schemes and resolves a relative URL on this origin.
const OPENABLE_URL = /^(?:https?:|mailto:|tel:|\/(?!\/))/i;

/**
 * Refuses a payload that nests too deeply, uses a forbidden key, calls a function outside
 * {@link A2UI_FUNCTION_NAMES}, or puts a page-acting function anywhere but a button's action.
 * Agent output is untrusted, so this runs before the A2UI SDK sees it.
 *
 * @param parentKey - The key that holds `value`, which is how an `action` is recognized.
 * @param inAction - Whether `value` sits inside a button's `action.functionCall`.
 */
export function assertPayloadSafe(
	value: unknown,
	depth = 0,
	parentKey?: string,
	inAction = false,
): void {
	if (depth > MAX_JSON_DEPTH) {
		throw new A2uiPayloadError("The interface is nested too deeply.");
	}
	if (!value || typeof value !== "object") {
		return;
	}
	for (const [key, entry] of Object.entries(value)) {
		if (FORBIDDEN_KEYS.has(key)) {
			throw new A2uiPayloadError(
				"The interface contains an unsupported operation.",
			);
		}
		if (key === "functionCall") {
			assertActionFunctionCall(parentKey, entry);
		}
		if (key === "@call") {
			assertCallAllowed(String(entry), inAction);
		}
		assertPayloadSafe(
			entry,
			depth + 1,
			key,
			inAction || (key === "functionCall" && parentKey === "action"),
		);
	}
}

function assertCallAllowed(name: string, inAction: boolean): void {
	if (!ALLOWED_FUNCTIONS.has(name)) {
		throw new A2uiPayloadError(
			`The interface calls "${name}", which is not supported. Use only ${A2UI_FUNCTION_NAMES.join(", ")}.`,
		);
	}
	if (ACTION_FUNCTIONS.has(name) && !inAction) {
		throw new A2uiPayloadError(
			`"${name}" can only run from a button, as its action.functionCall.`,
		);
	}
}

/** A button's `functionCall` may only be one of the page-acting functions, on an openable URL. */
function assertActionFunctionCall(
	parentKey: string | undefined,
	call: unknown,
) {
	const name = isRecord(call) ? call["@call"] : undefined;
	if (
		parentKey !== "action" ||
		typeof name !== "string" ||
		!ACTION_FUNCTIONS.has(name)
	) {
		throw new A2uiPayloadError(
			`A button action may only call ${A2UI_ACTION_FUNCTION_NAMES.join(", ")}; use an event to tell the agent something.`,
		);
	}
	const url =
		isRecord(call) && isRecord(call.args) ? call.args.url : undefined;
	if (typeof url === "string" && !OPENABLE_URL.test(url.trim())) {
		throw new A2uiPayloadError(
			"openUrl opens only https, http, mailto and tel links, or a path on this site.",
		);
	}
}

/** Whether a key may never become a data-model key an agent controls. */
export function isForbiddenKey(key: string): boolean {
	return FORBIDDEN_KEYS.has(key);
}
