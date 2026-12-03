import { beforeEach, describe, expect, it, vi } from "vitest";
import { decideAgentToolAction } from "../../room/turn/turn-agent-runner";
import type { ToolCallStore } from "../tool-call.store";
import { createToolViewDecisions } from "./tool-call-view-decisions";

vi.mock("../../room/turn/turn-agent-runner", () => ({
	decideAgentToolAction: vi.fn(),
}));

const OUTCOME = {
	userAction: "savedAsDraft",
	summary: "The user saved this email as a draft instead of sending it.",
	result: { draft: true, id: "d1" },
};

/** A fake chat call that waits to run, with its message and room spies. */
const chatTool = () => {
	const turns = { runMcpToolCall: vi.fn(), saveToolExecution: vi.fn() };
	const message = { room: { chatTurns: turns } };
	const room = { chatTools: { declineChatTool: vi.fn() } };
	const tool = {
		status: "INITIAL",
		parameters: { to: ["ada@example.com"] },
		setParameters(parameters: Record<string, unknown>) {
			this.parameters = parameters;
		},
		pendingAction: null,
		message,
		room,
	} as unknown as ToolCallStore;
	return { tool, message, room, turns };
};

describe("createToolViewDecisions", () => {
	beforeEach(() => {
		vi.mocked(decideAgentToolAction).mockReset();
	});

	it("runs a chat call with the user's edits, and saves what they did instead", async () => {
		const { tool, message, room, turns } = chatTool();
		const decisions = createToolViewDecisions(tool);

		await decisions.onApprove({ to: ["grace@example.com"] });
		expect(tool.parameters).toEqual({ to: ["grace@example.com"] });
		expect(turns.runMcpToolCall).toHaveBeenCalledWith(message, tool);

		await decisions.onRespond(OUTCOME);
		expect(turns.saveToolExecution).toHaveBeenCalledWith(
			message,
			tool,
			JSON.stringify(OUTCOME),
			"success",
			tool.parameters,
		);

		await decisions.onDecline();
		expect(room.chatTools.declineChatTool).toHaveBeenCalledWith(tool);
		expect(decideAgentToolAction).not.toHaveBeenCalled();
	});

	it("leaves a chat call alone once it has run", async () => {
		const { tool, turns } = chatTool();
		(tool as { status: string }).status = "SUCCESS";
		const decisions = createToolViewDecisions(tool);
		await decisions.onApprove({ to: [] });
		await decisions.onRespond(OUTCOME);
		expect(turns.runMcpToolCall).not.toHaveBeenCalled();
		expect(turns.saveToolExecution).not.toHaveBeenCalled();
	});

	it("decides an agent run's pending call", async () => {
		const { tool, turns } = chatTool();
		(tool as { pendingAction: unknown }).pendingAction = { actionId: "a" };
		const decisions = createToolViewDecisions(tool);

		await decisions.onApprove({ to: ["grace@example.com"] });
		await decisions.onDecline();
		await decisions.onRespond(OUTCOME);
		expect(vi.mocked(decideAgentToolAction).mock.calls).toEqual([
			[tool, "submit", { to: ["grace@example.com"] }],
			[tool, "reject"],
			[tool, "respond", OUTCOME],
		]);
		expect(turns.runMcpToolCall).not.toHaveBeenCalled();
	});
});
