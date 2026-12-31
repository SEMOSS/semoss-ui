import { isRecord } from "@semoss/utility/object";
import { isForbiddenKey } from "./payload-safety";
import type { A2uiRequest } from "./payload-schema";

/** One `@path` binding a button copies into its action `context`. */
interface ContextBinding {
	surfaceId: string;
	key: string;
	pointer: string;
}

/**
 * Returns the request with a button's answered values written back into the data model, so an
 * answered form shows what was sent. A button names the values it sends as `context` entries
 * bound to absolute paths; each one found in `submitted` becomes a trailing `updateDataModel`,
 * which wins over any initial value. Entries the form does not bind are ignored.
 */
export function prefillSubmittedValues(
	request: A2uiRequest,
	submitted: Readonly<Record<string, unknown>>,
): A2uiRequest {
	const bindings: ContextBinding[] = [];
	for (const message of request.messages) {
		const body = message.createSurface ?? message.updateComponents;
		for (const component of body?.components ?? []) {
			bindings.push(...contextBindings(body?.surfaceId, component));
		}
	}
	const updates: A2uiRequest["messages"] = bindings
		.filter(({ key }) => Object.hasOwn(submitted, key))
		.map(({ surfaceId, key, pointer }) => ({
			version: "1.0",
			updateDataModel: {
				surfaceId,
				path: pointer,
				value: submitted[key],
			},
		}));
	return updates.length === 0
		? request
		: { ...request, messages: [...request.messages, ...updates] };
}

function contextBindings(
	surfaceId: string | undefined,
	component: Record<string, unknown>,
): ContextBinding[] {
	const action = component.action;
	const event = isRecord(action) ? action.event : undefined;
	const context = isRecord(event) ? event.context : undefined;
	if (
		surfaceId === undefined ||
		component.component !== "Button" ||
		!isRecord(context)
	) {
		return [];
	}
	const found: ContextBinding[] = [];
	for (const [key, binding] of Object.entries(context)) {
		const pointer = isRecord(binding) ? binding["@path"] : undefined;
		// absolute paths only, nested ones included (`/contact/email`); a row-relative path means
		// nothing outside its list
		if (
			typeof pointer === "string" &&
			/^(?:\/[^/]+)+$/.test(pointer) &&
			!pointer.split("/").some(isForbiddenKey)
		) {
			found.push({ surfaceId, key, pointer });
		}
	}
	return found;
}
