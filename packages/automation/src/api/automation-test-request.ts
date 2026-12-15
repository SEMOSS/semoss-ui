import { runPixel } from "@semoss/sdk";
import { encodeTextToBase64 } from "@semoss/utility/encoding";
import {
	type HttpTestResponse,
	isHttpTestResponse,
	requireOutput,
} from "./automation-rest-engine";

/**
 * Sends one API Request node's configuration once through the server, which
 * applies the same checks and credentials as a real run.
 *
 * @param config backend-shaped node configuration
 * @param samples values for any `${...}` references in the configuration
 */
export async function testAutomationRequest(
	project: string,
	config: Record<string, unknown>,
	samples: Record<string, unknown>,
): Promise<HttpTestResponse> {
	const configPayload = encodeTextToBase64(JSON.stringify(config));
	const samplesPayload = encodeTextToBase64(JSON.stringify(samples));
	const output = requireOutput(
		await runPixel(
			`TestAutomationRequest(project=${JSON.stringify([project])}, config=${JSON.stringify([configPayload])}, inputs=${JSON.stringify([samplesPayload])});`,
		),
		"The test request did not complete",
	);
	if (!isHttpTestResponse(output)) {
		throw new Error("SEMOSS returned an unexpected test response.");
	}
	return output;
}
