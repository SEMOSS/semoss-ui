import { expect, test } from "vitest";
import { getAgentLabel } from "./agent-label";

test("names the saved agent by its name, else its id", () => {
	expect(
		getAgentLabel({
			workspace: { workspace_id: "a1", name: "Sales" },
			isAgentMode: true,
			defaultAgentLabel: "Default Agent",
		}),
	).toBe("Sales");
	expect(
		getAgentLabel({
			workspace: { workspace_id: "a1" },
			isAgentMode: true,
			defaultAgentLabel: "Default Agent",
		}),
	).toBe("a1");
});

test("names Default Agent only for an agent-mode room with no saved agent", () => {
	expect(
		getAgentLabel({
			isAgentMode: true,
			defaultAgentLabel: "Default Agent",
		}),
	).toBe("Default Agent");
	expect(
		getAgentLabel({
			workspace: null,
			isAgentMode: false,
			defaultAgentLabel: "Default Agent",
		}),
	).toBe("");
	expect(getAgentLabel({})).toBe("");
});
