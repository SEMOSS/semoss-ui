import { describe, expect, it } from "vitest";
import {
	a2uiActionOutcome,
	a2uiInvalidOutcome,
	a2uiSubmittedValues,
} from "./a2ui-tool-outcome";

describe("a2ui outcomes", () => {
	it("carries the action, and the data model only when the surface asked for it", () => {
		const action = {
			name: "prepare",
			surfaceId: "s",
			sourceComponentId: "go",
			timestamp: "now",
			context: {},
		};
		const metadata = {
			a2uiRendererDataModel: {
				version: "1.0" as const,
				surfaces: { s: { notes: "x" } },
			},
		};
		expect(a2uiActionOutcome(action, metadata)).toEqual({
			userAction: "a2ui-action",
			summary: "The user responded to the interactive interface.",
			result: { version: "1.0", action, metadata },
		});
		expect(a2uiActionOutcome(action, undefined).result).not.toHaveProperty(
			"metadata",
		);
	});

	it("caps the error it reports to the agent", () => {
		const outcome = a2uiInvalidOutcome("x".repeat(5000));
		expect(outcome.userAction).toBe("a2ui-invalid");
		expect((outcome.result as { error: string }).error).toHaveLength(2000);
	});

	it("reads the values an answered form sent", () => {
		const context = { name: "Test User", agree: true };
		const saved = JSON.stringify({
			version: "1.0",
			action: { name: "submit", context },
		});
		expect(a2uiSubmittedValues(saved)).toEqual(context);
		// a harness run saves the whole outcome
		expect(
			a2uiSubmittedValues(
				JSON.stringify({
					userAction: "a2ui-action",
					summary: "The user responded.",
					result: JSON.parse(saved),
				}),
			),
		).toEqual(context);
		expect(a2uiSubmittedValues(JSON.stringify({ error: "x" }))).toBe(
			undefined,
		);
		expect(a2uiSubmittedValues("not json")).toBe(undefined);
		expect(a2uiSubmittedValues(undefined)).toBe(undefined);
	});
});
