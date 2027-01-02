import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
	type AgentRunSnapshot,
	type AgentRunSubscription,
	AgentStore,
} from "@semoss/sdk";
import { runPixel } from "@semoss/sdk/react";
import { DEFAULT_PLATFORM_THEME } from "@semoss/shared";
import { RoomStore } from "../room/room.store";
import { reconnectAgentRun } from "./agent-harness";
import { ResponseMessageStore } from "./response-message.store";

vi.mock("@semoss/sdk/react", () => ({
	console: vi.fn(),
	getPixelAsyncResult: vi.fn(),
	runPixel: vi.fn(),
	runPixelAsync: vi.fn(),
	uploadInsight: vi.fn(),
}));

vi.mock("@/features/connectors/connector-tools", async (importOriginal) => ({
	...(await importOriginal<
		typeof import("@/features/connectors/connector-tools")
	>()),
	readUserConnectorTools: vi.fn().mockResolvedValue(null),
}));

const SPEND_LIMIT =
	"Your project has reached its configured enforced spend limit.";

/** Every room pixel succeeds with one output per statement. */
const pixelsSucceed = (outputs: unknown[]) =>
	vi.mocked(runPixel).mockResolvedValue({
		errors: [],
		insightId: "insight-test",
		pixelReturn: outputs.map((output) => ({
			output,
			isMeta: false,
			operationType: [],
			pixelExpression: "",
			pixelId: "",
			timeToRun: 0,
		})),
	});

/** An agent room with a model, ready to send a message. */
const createAgentRoom = async () => {
	const room = new RoomStore({
		theme: DEFAULT_PLATFORM_THEME.playground,
		roomId: "agent-test",
		insightId: "insight-test",
		panelComponents: {},
	});
	pixelsSucceed([[], {}]);
	await room.initialize({ isNew: true });
	room.setModel({
		engine_id: "model-test",
		engine_name: "Model",
		engine_type: "MODEL",
	});
	room.setMode("agent");
	pixelsSucceed([true]);
	return room;
};

/** Every watched run settles at once with `snapshot`. */
const runsSettleWith = (snapshot: AgentRunSnapshot) =>
	vi
		.spyOn(AgentStore.prototype, "watch")
		.mockImplementation((handlers): AgentRunSubscription => {
			handlers.onReconcile(snapshot);
			return {
				stop: vi.fn(),
				getItems: () => ({ itemsById: {}, itemOrder: [] }),
				pokeNow: vi.fn(),
				done: Promise.resolve(snapshot),
			};
		});

const failedRun = (runId: string): AgentRunSnapshot => ({
	runId,
	roomId: "agent-test",
	status: "FAILED",
	errorMessage: SPEND_LIMIT,
	pendingActions: [],
});

/** A run the user stopped, with the messages the backend saved for its turn. */
const stoppedRun = (runId: string): AgentRunSnapshot => ({
	runId,
	roomId: "agent-test",
	status: "CANCELLED",
	errorMessage: "Agent run cancelled",
	pendingActions: [],
	inputMessageId: "input-saved",
	finalOutputMessageId: "reply-saved",
});

beforeEach(() => {
	vi.clearAllMocks();
});

afterEach(() => {
	vi.restoreAllMocks();
});

test("a failed run keeps its turn and shows its error on the room", async () => {
	const room = await createAgentRoom();
	vi.spyOn(AgentStore, "start").mockResolvedValue(
		new AgentStore("agent-test", "insight-test", "run-1"),
	);
	runsSettleWith(failedRun("run-1"));

	await room.askMessage("Plan my week");

	expect(room.error?.message).toBe(SPEND_LIMIT);
	expect(room.isLoading).toBe(false);
	const reply = room.tail as ResponseMessageStore;
	expect(reply.ornaments.agentRunStatus).toBe("FAILED");
	expect(reply.parent?.type).toBe("INPUT");
});

test("an external agent answers in agent mode, without a model", async () => {
	const room = await createAgentRoom();
	room.setMode("chat");
	room.setOptions({
		...room.options,
		workspace: {
			workspace_id: "agent-1",
			name: "Weather",
			external_agent: true,
		},
	});
	const start = vi
		.spyOn(AgentStore, "start")
		.mockResolvedValue(
			new AgentStore("agent-test", "insight-test", "run-9"),
		);
	runsSettleWith(stoppedRun("run-9"));

	expect(room.mode).toBe("agent");
	expect(room.turnModel).toBeNull();
	await room.askMessage("Will it rain?");

	expect(start).toHaveBeenCalledTimes(1);
	expect(start.mock.calls[0]).not.toContainEqual(
		expect.objectContaining({ engine: "model-test" }),
	);
	const reply = room.tail as ResponseMessageStore;
	expect(reply.ornaments.modelName).toBeFalsy();
	expect(reply.parent?.ornaments.modelName).toBeFalsy();

	// the room's own mode is back once the agent is taken out
	room.setOptions({ ...room.options, workspace: undefined });
	expect(room.mode).toBe("chat");
	expect(room.turnModel?.engine_id).toBe("model-test");
});

test("a stopped run keeps its turn without an error", async () => {
	const room = await createAgentRoom();
	vi.spyOn(AgentStore, "start").mockResolvedValue(
		new AgentStore("agent-test", "insight-test", "run-4"),
	);
	runsSettleWith(stoppedRun("run-4"));

	await room.askMessage("Plan my week");

	expect(room.error).toBeFalsy();
	const reply = room.tail as ResponseMessageStore;
	expect(reply.id).toBe("reply-saved");
	expect(reply.ornaments.agentRunStatus).toBe("CANCELLED");
	expect(reply.ornaments.agentRunPartialText).toBe(false);
	expect(reply.parent?.id).toBe("input-saved");
});

test("Stop cancels the watched run", async () => {
	const room = await createAgentRoom();
	vi.spyOn(AgentStore, "start").mockResolvedValue(
		new AgentStore("agent-test", "insight-test", "run-3"),
	);
	let settle: (snapshot: AgentRunSnapshot) => void = () => undefined;
	vi.spyOn(AgentStore.prototype, "watch").mockImplementation(
		(handlers): AgentRunSubscription => {
			settle = handlers.onReconcile;
			return {
				stop: vi.fn(),
				getItems: () => ({ itemsById: {}, itemOrder: [] }),
				pokeNow: vi.fn(),
				done: new Promise(() => undefined),
			};
		},
	);
	const cancel = vi
		.spyOn(AgentStore.prototype, "cancel")
		.mockImplementation(async () => {
			const snapshot = stoppedRun("run-3");
			settle(snapshot);
			return snapshot;
		});

	const asking = room.askMessage("Plan my week");
	await vi.waitFor(() => expect(room.canCancel).toBe(true));
	await room.cancelActiveJob();
	await asking;

	expect(cancel).toHaveBeenCalledOnce();
	expect(room.canCancel).toBe(false);
	expect(room.isCancelling).toBe(false);
	expect(room.error).toBeFalsy();
	expect((room.tail as ResponseMessageStore).ornaments.agentRunStatus).toBe(
		"CANCELLED",
	);
});

test("a run that cannot start shows its error on the room", async () => {
	const room = await createAgentRoom();
	vi.spyOn(AgentStore, "start").mockRejectedValue(
		new Error("RunAgent failed"),
	);

	await expect(room.askMessage("Plan my week")).rejects.toThrow(
		"RunAgent failed",
	);

	expect(room.error?.message).toBe("RunAgent failed");
});

test("a run that fails after a reload shows its error on the room", async () => {
	const room = await createAgentRoom();
	runsSettleWith(failedRun("run-2"));
	vi.spyOn(console, "error").mockImplementation(() => undefined);
	const response = new ResponseMessageStore(room, {
		io: "OUTPUT",
		messageId: "response-1",
		visible: true,
		platform_generated: true,
		modelId: "model-test",
		modelType: "",
		dateCreated: "",
		parts: [],
		tokens: 0,
		agentRun: { runId: "run-2" },
		ornaments: {},
		pruneToolsAbove: false,
	});

	reconnectAgentRun(response);

	await vi.waitFor(() => expect(room.error?.message).toBe(SPEND_LIMIT));
	expect(room.isLoading).toBe(false);
});
