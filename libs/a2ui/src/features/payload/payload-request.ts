import { isRecord } from "@semoss/utility/object";
import { A2uiPayloadError } from "./payload-errors";
import { MAX_COMPONENTS, MAX_PAYLOAD_BYTES } from "./payload-limits";
import { assertPayloadSafe } from "./payload-safety";
import { type A2uiRequest, requestSchema } from "./payload-schema";

/**
 * Turns the serialized tool arguments into a checked request: within the size cap,
 * valid JSON (`messages` may itself arrive as a JSON string), safe, and
 * matching the request schema. Throws {@link A2uiPayloadError} with repair advice.
 */
export function parseA2uiRequest(serialized: string): A2uiRequest {
	if (new TextEncoder().encode(serialized).length > MAX_PAYLOAD_BYTES) {
		throw new A2uiPayloadError(
			`The interface exceeds the ${MAX_PAYLOAD_BYTES / 1024} KiB limit.`,
		);
	}
	const input = parseJson(serialized);
	if (isRecord(input) && typeof input.messages === "string") {
		input.messages = parseMessagesText(input.messages);
	}
	if (isRecord(input) && Array.isArray(input.messages)) {
		assertPayloadSafe(input.messages);
	}
	const parsed = requestSchema.safeParse(input);
	if (!parsed.success) {
		throw new A2uiPayloadError(
			parsed.error.issues
				.map(
					(issue) =>
						`${issue.path.join(".") || "arguments"}: ${issue.message}`,
				)
				.join("; "),
		);
	}
	if (countComponents(parsed.data) > MAX_COMPONENTS) {
		throw new A2uiPayloadError("The interface has too many components.");
	}
	return parsed.data;
}

function countComponents(request: A2uiRequest): number {
	let count = 0;
	for (const message of request.messages) {
		count +=
			(message.createSurface?.components?.length ?? 0) +
			(message.updateComponents?.components.length ?? 0);
	}
	return count;
}

/** Parses a `messages` string, pointing at where the JSON broke so the agent can fix it. */
function parseMessagesText(text: string): unknown {
	try {
		return JSON.parse(text) as unknown;
	} catch (error) {
		const reason =
			error instanceof Error ? error.message : "it could not be parsed";
		const end = Number(/position (\d+)/.exec(reason)?.[1]);
		const nearby = end
			? `, right after ${text.slice(Math.max(0, end - 60), end)}`
			: "";
		throw new A2uiPayloadError(
			`messages is not valid JSON: ${reason}${nearby}`,
		);
	}
}

function parseJson(serialized: string): unknown {
	try {
		return JSON.parse(serialized);
	} catch (error) {
		throw new A2uiPayloadError(
			`The arguments are not valid JSON: ${error instanceof Error ? error.message : "parse error"}`,
		);
	}
}
