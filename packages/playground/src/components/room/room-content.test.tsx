import { act, render } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { AgentQueueStore } from "@semoss/sdk";
import type { RoomStore } from "@/stores/room/room.store";
import { RoomContent } from "./room-content";

const mocks = vi.hoisted(() => {
	class MockResponseMessageStore {
		isThinking = true;
		visible = false;
		parts: [] = [];
		hasUnfinishedTools = false;
	}

	return {
		MockResponseMessageStore,
		scrollTo: vi.fn(),
	};
});

vi.mock("@semoss/i18n", () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock("@/components/message/input-message", () => ({
	InputMessage: () => null,
}));
vi.mock("@/components/message/response-message", () => ({
	ResponseMessage: () => null,
}));
vi.mock("@/components/room/room-input", () => ({ RoomInput: () => null }));
vi.mock("@/contexts/file-drag-context", () => ({
	useFileDrag: () => ({ isDragging: false }),
}));
vi.mock("@/hooks/use-chat", () => ({
	useChat: () => ({ chat: { setSelectedModel: vi.fn() } }),
}));
vi.mock("@/hooks/use-graceful-errors", () => ({
	useGracefulErrors: () => ({
		getGracefulErrorMessage: (error: unknown) => String(error),
	}),
}));
vi.mock("@/stores/message/response-message.store", () => ({
	ResponseMessageStore: mocks.MockResponseMessageStore,
}));

vi.mock("@semoss/shared", async (original) => ({
	...(await original<typeof import("@semoss/shared")>()),
	ChatGeneratingIndicator: () => null,
}));

vi.mock("./room-suggestions", () => ({
	RoomSuggestions: () => null,
}));

let resizeObserverCallback: ResizeObserverCallback | null = null;
let nextAnimationFrameId = 0;
const animationFrames = new Map<number, FrameRequestCallback>();

const flushAnimationFrames = () => {
	const callbacks = [...animationFrames.values()];
	animationFrames.clear();
	callbacks.forEach((callback) => {
		callback(0);
	});
};

beforeEach(() => {
	resizeObserverCallback = null;
	nextAnimationFrameId = 0;
	animationFrames.clear();
	mocks.scrollTo.mockReset();
	// jsdom has no layout: give the scroll viewport a size and a scrollTo spy
	for (const name of ["clientHeight", "scrollHeight"]) {
		Object.defineProperty(HTMLElement.prototype, name, {
			configurable: true,
			value: 480,
		});
	}
	HTMLElement.prototype.scrollTo = mocks.scrollTo;

	vi.stubGlobal(
		"requestAnimationFrame",
		vi.fn((callback: FrameRequestCallback) => {
			nextAnimationFrameId += 1;
			animationFrames.set(nextAnimationFrameId, callback);
			return nextAnimationFrameId;
		}),
	);
	vi.stubGlobal(
		"cancelAnimationFrame",
		vi.fn((frameId: number) => {
			animationFrames.delete(frameId);
		}),
	);
	vi.stubGlobal(
		"ResizeObserver",
		class {
			constructor(callback: ResizeObserverCallback) {
				resizeObserverCallback = callback;
			}

			observe() {}
			unobserve() {}
			disconnect() {}
		},
	);
});

/** The parts of a room the conversation reads, with these messages. */
const createRoom = (
	history: unknown[],
	latestResponseMessage = new mocks.MockResponseMessageStore(),
) =>
	({
		history: history,
		latestResponseMessage: latestResponseMessage,
		agentGreeting: null,
		error: null,
		theme: {
			featureFlags: {},
			html: {},
			chat: { agentMode: "off" },
			knowledge: { defaultEmbedderId: "" },
		},
		options: { predefinedPrompts: [], mcp: [] },
		model: null,
		mode: "ask",
		sidebar: { isOpen: false },
		agentQueue: new AgentQueueStore(),
		hasActiveAgentRun: false,
		isLoading: false,
		isCancelling: false,
		canCancel: false,
		getTool: vi.fn(() => undefined),
		openSidebarPanel: vi.fn(),
		setModel: vi.fn(),
		setOptions: vi.fn(),
		updateRoomOptions: vi.fn(),
		syncRoomOptions: vi.fn(),
		askMessage: vi.fn(),
		compactMessages: vi.fn(),
		cancelActiveJob: vi.fn(),
		processTool: vi.fn(),
	}) as unknown as RoomStore;

test("finishes the stream scroll before a later grouped-tool resize", () => {
	const response = new mocks.MockResponseMessageStore();
	const room = createRoom([response], response);

	const { container, rerender } = render(<RoomContent room={room} />);
	act(flushAnimationFrames);
	mocks.scrollTo.mockClear();

	response.isThinking = false;
	const settledRoom = { ...room } as RoomStore;
	rerender(<RoomContent room={settledRoom} />);
	act(flushAnimationFrames);

	expect(mocks.scrollTo).toHaveBeenCalledTimes(1);
	expect(mocks.scrollTo).toHaveBeenLastCalledWith({
		top: 480,
		behavior: "smooth",
	});

	const content = container.querySelector(
		'[data-slot="room-scroll-viewport"]',
	)?.firstElementChild as HTMLDivElement;
	Object.defineProperty(content, "clientHeight", {
		configurable: true,
		value: 640,
	});
	act(() => {
		resizeObserverCallback?.([], {} as ResizeObserver);
	});
	act(flushAnimationFrames);

	expect(mocks.scrollTo).toHaveBeenCalledTimes(1);
});

test("shows a message the agent read mid-run, though its tool results stay hidden", () => {
	const settled = new mocks.MockResponseMessageStore();
	settled.isThinking = false;
	const room = createRoom(
		[
			{
				type: "INPUT",
				key: "results-1",
				visible: false,
				ornaments: {},
				steers: [{ runId: "steer-1", text: "Use the 2026 numbers" }],
			},
		],
		settled,
	);

	const { getByText } = render(<RoomContent room={room} />);

	expect(getByText("Use the 2026 numbers")).toBeVisible();
	// said under it: it was sent while the agent worked
	expect(getByText("queue.readCaption")).toBeVisible();
});
