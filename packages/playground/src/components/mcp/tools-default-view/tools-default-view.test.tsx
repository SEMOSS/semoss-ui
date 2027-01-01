import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { observable, runInAction } from "mobx";
import { beforeEach, expect, test, vi } from "vitest";
import type { RoomStore } from "@/stores/room/room.store";
import type { ToolStore } from "@/stores/tool/tool.store";
import { ToolsDefaultView } from "./tools-default-view";

const mocks = vi.hoisted(() => ({
	ResponseMessage: class {},
	runMcpTool: vi.fn(),
}));

vi.mock("@semoss/i18n", () => ({
	useTranslation: () => ({
		t: (key: string) => key,
		i18n: { dir: () => "ltr" },
	}),
}));
vi.mock("@/stores/message/agent-harness", () => ({
	decideAgentToolAction: vi.fn(),
}));
vi.mock("@/stores/message/response-message.store", () => ({
	ResponseMessageStore: mocks.ResponseMessage,
}));
vi.mock("@semoss/sdk/react", () => ({
	runMcpTool: mocks.runMcpTool,
	usePixel: () => ({
		status: "SUCCESS",
		data: {
			tools: [
				{
					name: "example_tool",
					inputSchema: {
						properties: { subject: { type: "string" } },
						required: ["subject"],
					},
				},
			],
		},
	}),
}));

beforeEach(() => {
	vi.clearAllMocks();
});

test("a result that arrives after its tool was closed still reaches the chat", async () => {
	let finish: (output: string) => void = () => {};
	mocks.runMcpTool.mockReturnValue(
		new Promise<string>((resolve) => {
			finish = resolve;
		}),
	);
	const tool = observable({
		id: "call-1",
		displayName: "Example tool",
		status: "INITIAL",
		isOpen: true,
		parameters: { subject: "Weekly report" },
		response: "",
		json: {
			name: "example_tool",
			original_name: "example_tool",
			_meta: { SMSS_MCP_EXECUTION: "ask" },
		},
	}) as unknown as ToolStore;
	const message = Object.assign(new mocks.ResponseMessage(), {
		id: "message-1",
	});
	const processTool = vi.fn();
	const room = {
		roomId: "room-1",
		insightId: "insight-1",
		getMessage: () => message,
		processTool,
	} as unknown as RoomStore;
	const { unmount } = render(
		<ToolsDefaultView
			tool={tool}
			room={room}
			app="example-app"
			message="message-1"
		/>,
	);

	fireEvent.click(screen.getByRole("button", { name: "form.execute" }));
	expect(mocks.runMcpTool).toHaveBeenCalledOnce();
	runInAction(() => {
		tool.isOpen = false;
	});
	unmount();
	finish("Sent");

	await waitFor(() =>
		expect(processTool).toHaveBeenCalledWith(
			"message-1",
			"call-1",
			"Sent",
			"success",
			{ subject: "Weekly report" },
		),
	);
});
