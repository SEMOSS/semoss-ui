import {
	act,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ContextType } from "react";
import { RoomEmailContext } from "@/features/room-email/room-email.context";
import { RoomEmailStore } from "@/features/room-email/room-email-store";
import type { ConversationMessage, ConversationTool } from "../types/message";
import { ownedMessageParts } from "../utils/message-presentation";
import { MessageToolActivity } from "./message-tool-activity";

const workbench = vi.hoisted(() => ({
	tools: {} as Record<string, ConversationTool>,
	pendingApprovals: [],
	isOpen: false,
	activeToolId: null,
	getToolDisplayMode: vi.fn(() => "hidden"),
	isToolInline: vi.fn(() => false),
	openWorkbench: vi.fn(),
	openInline: vi.fn(),
	closeTool: vi.fn(),
}));
vi.mock("@/features/tools/tool-workbench.context", () => ({
	useToolWorkbench: () => workbench,
}));
vi.mock("@/features/tools/components/tool-inline", () => ({
	ToolInline: () => <div>Open tool contents</div>,
}));

function tools(...statuses: ConversationTool["status"][]) {
	const message: ConversationMessage = {
		id: "source",
		role: "assistant",
		createdAt: "2026-09-24T16:00:00Z",
		parts: statuses.map((status, index) => ({
			type: "tool",
			tool: {
				id: `tool-${index}`,
				parentMessageId: "source",
				name: `Tool ${index}`,
				title: `Tool ${index}`,
				arguments: {},
				status,
			},
		})),
	};
	return ownedMessageParts(message);
}

beforeEach(() => {
	vi.stubGlobal(
		"matchMedia",
		vi.fn((query: string) => ({
			// a max-width query follows the test's window width, as the browser's would
			get matches() {
				const max = /max-width:\s*(\d+)px/.exec(query)?.[1];
				return max ? window.innerWidth <= Number(max) : false;
			},
			addEventListener: vi.fn(),
			removeEventListener: vi.fn(),
		})),
	);
	workbench.tools = {};
	workbench.getToolDisplayMode.mockReset().mockReturnValue("hidden");
	workbench.isToolInline.mockReset().mockReturnValue(false);
	workbench.openWorkbench.mockClear();
	workbench.openInline.mockClear();
	workbench.closeTool.mockClear();
});

afterEach(() => vi.unstubAllGlobals());

/** Base UI's tooltip popup carries no `role="tooltip"`, so find it by its slot. */
async function findTooltip(): Promise<HTMLElement> {
	return waitFor(() => {
		const tooltip = document.querySelector<HTMLElement>(
			'[data-slot="tooltip-content"]',
		);
		expect(tooltip).not.toBeNull();
		return tooltip as HTMLElement;
	});
}

it("keeps original source timestamps only in contextual tool menus", async () => {
	const items = tools("COMPLETED", "RUNNING");
	items[1].message = {
		...items[1].message,
		id: "later",
		createdAt: "2026-09-24T16:05:00Z",
	};
	const user = userEvent.setup();
	const { container } = render(<MessageToolActivity items={items} />);
	expect(container.querySelector("time")).toBeNull();
	await user.click(
		screen.getAllByRole("button", { name: "Tool display options" })[1],
	);
	const menu = await screen.findByRole("menu");
	expect(menu.querySelector("time")).toHaveAttribute(
		"datetime",
		items[1].message.createdAt,
	);
});

it("keeps tool nodes mounted while collapsing successful steps out of the accessible tree", () => {
	const items = tools("RUNNING", "RUNNING");
	const { rerender, container } = render(
		<MessageToolActivity items={items} />,
	);
	const original = screen.getByRole("button", {
		name: "Tool 0 details in workbench",
	});
	rerender(<MessageToolActivity items={tools("COMPLETED", "COMPLETED")} />);
	expect(original.isConnected).toBe(true);
	expect(
		screen.queryByRole("button", { name: "Tool 0 details in workbench" }),
	).toBeNull();
	expect(container.querySelectorAll("[inert]")).toHaveLength(2);
	const summary = screen.getByTestId("message-tool-summary-toggle");
	expect(summary).toHaveRole("button");
	expect(summary).toHaveAccessibleName(
		/2 tool calls\s*2 completed\s*View steps/,
	);
	expect(summary).toHaveAttribute("aria-expanded", "false");
	fireEvent.click(summary);
	expect(
		screen.getByRole("button", { name: "Tool 0 details in workbench" }),
	).toBe(original);
	fireEvent.click(original);
	expect(workbench.openWorkbench).toHaveBeenCalledWith("tool-0");
});

it("preserves manually expanded groups when new completed tools arrive", () => {
	const { rerender } = render(
		<MessageToolActivity items={tools("COMPLETED", "COMPLETED")} />,
	);
	fireEvent.click(screen.getByTestId("message-tool-summary-toggle"));
	rerender(
		<MessageToolActivity
			items={tools("COMPLETED", "COMPLETED", "COMPLETED")}
		/>,
	);
	expect(screen.getByTestId("message-tool-summary-toggle")).toHaveAttribute(
		"aria-expanded",
		"true",
	);
	expect(
		screen.getByTestId("message-tool-summary-toggle"),
	).toHaveAccessibleName(/3 tool calls\s*3 completed\s*Hide steps/);
});

it("defers folding a focused tool until focus leaves and preserves the button identity", () => {
	const { rerender } = render(
		<MessageToolActivity items={tools("RUNNING", "RUNNING")} />,
	);
	const button = screen.getByRole("button", {
		name: "Tool 0 details in workbench",
	});
	act(() => button.focus());
	rerender(<MessageToolActivity items={tools("COMPLETED", "COMPLETED")} />);
	expect(button).toHaveFocus();
	expect(screen.queryByTestId("message-tool-summary-toggle")).toBeNull();
	act(() => button.blur());
	expect(
		screen.getByTestId("message-tool-summary-toggle"),
	).toBeInTheDocument();
	expect(button.isConnected).toBe(true);
});

it("keeps inspected tools visible while grouping neighboring successes and failures", () => {
	workbench.getToolDisplayMode.mockImplementation((id?: string) =>
		id === "tool-0" ? "inline" : "hidden",
	);
	workbench.isToolInline.mockImplementation((id?: string) => id === "tool-0");
	render(
		<MessageToolActivity
			items={tools("COMPLETED", "COMPLETED", "COMPLETED", "FAILED")}
		/>,
	);
	expect(screen.getByText("Open tool contents")).toBeVisible();
	expect(
		screen.getByTestId("message-tool-summary-toggle"),
	).toHaveAccessibleName(
		/3 tool calls\s*2 completed · 1 unsuccessful\s*View steps/,
	);
	expect(
		screen.queryByRole("button", {
			name: "Tool 3 details in workbench - failed",
		}),
	).toBeNull();
});

it("keeps the summary neutral and reveals the specific errors on focus", async () => {
	const items = tools("COMPLETED", "FAILED", "COMPLETED", "FAILED");
	if (items[1].part.type !== "tool" || items[3].part.type !== "tool")
		throw new Error("Expected tools");
	items[1].part.tool.error = "The workspace could not be found.";
	items[3].part.tool.output = "The subagent limit was reached.";
	render(<MessageToolActivity items={items} />);
	const summary = screen.getByTestId("message-tool-summary-toggle");
	expect(summary).toHaveAccessibleName(
		/4 tool calls\s*2 completed · 2 unsuccessful\s*View steps/,
	);
	expect(summary).toHaveAttribute("aria-expanded", "false");
	act(() => summary.focus());
	// the tooltip opens on a keyboard-visible focus, which jsdom cannot report from `focus()`
	fireEvent.focus(summary);
	const tooltip = await findTooltip();
	expect(tooltip).toHaveTextContent("Tool 1 failed");
	expect(tooltip).toHaveTextContent("The workspace could not be found.");
	expect(tooltip).toHaveTextContent("Tool 3 failed");
	expect(tooltip).toHaveTextContent("The subagent limit was reached.");
	fireEvent.click(summary);
	const failedTool = screen.getByRole("button", {
		name: "Tool 1 details in workbench - failed",
	});
	expect(failedTool).toBeVisible();
	fireEvent.click(failedTool);
	expect(workbench.openWorkbench).toHaveBeenCalledWith("tool-1");
});

it("keeps the summary and expansion state stable when a finished tool reports a failure", () => {
	const { rerender } = render(
		<MessageToolActivity items={tools("COMPLETED", "COMPLETED")} />,
	);
	const summary = screen.getByTestId("message-tool-summary-toggle");
	expect(summary).toHaveAccessibleName(
		/2 tool calls\s*2 completed\s*View steps/,
	);
	fireEvent.click(summary);
	const row = screen.getByRole("button", {
		name: "Tool 1 details in workbench",
	});
	rerender(<MessageToolActivity items={tools("COMPLETED", "FAILED")} />);
	expect(screen.getByTestId("message-tool-summary-toggle")).toBe(summary);
	expect(summary).toHaveAccessibleName(
		/2 tool calls\s*1 completed · 1 unsuccessful\s*Hide steps/,
	);
	expect(summary).toHaveAttribute("aria-expanded", "true");
	expect(
		screen.getByRole("button", {
			name: "Tool 1 details in workbench - failed",
		}),
	).toBe(row);
});

it("shows failure details for a single tool and keeps focused failures visible", async () => {
	const { rerender } = render(
		<MessageToolActivity items={tools("RUNNING", "COMPLETED")} />,
	);
	const row = screen.getByRole("button", {
		name: "Tool 0 details in workbench",
	});
	act(() => row.focus());
	fireEvent.focus(row);
	rerender(<MessageToolActivity items={tools("FAILED", "COMPLETED")} />);
	expect(row).toHaveFocus();
	expect(screen.queryByTestId("message-tool-summary-toggle")).toBeNull();
	const tooltip = await findTooltip();
	expect(tooltip).toHaveTextContent("No error details were provided.");
});

it("shows a bounded preview on hover while keeping every failed step accessible by expansion", async () => {
	const user = userEvent.setup();
	const items = tools("FAILED", "FAILED", "FAILED", "FAILED");
	for (const item of items) {
		if (item.part.type === "tool")
			item.part.tool.error = "An extended error message. ".repeat(40);
	}
	render(<MessageToolActivity items={items} />);
	const summary = screen.getByTestId("message-tool-summary-toggle");
	expect(summary).toHaveAccessibleName(
		/4 tool calls\s*0 completed · 4 unsuccessful\s*View steps/,
	);
	await user.hover(summary);
	const tooltip = await findTooltip();
	expect(tooltip).toHaveTextContent("Tool 0 failed");
	expect(tooltip).toHaveTextContent("Tool 2 failed");
	expect(tooltip).not.toHaveTextContent("Tool 3 failed");
	expect(tooltip).toHaveTextContent("And 1 more failed tool.");
	expect(tooltip).toHaveTextContent("…");
	expect(tooltip.textContent?.length).toBeLessThan(900);
	await user.click(summary);
	expect(
		screen.getByRole("button", {
			name: "Tool 3 details in workbench - failed",
		}),
	).toBeVisible();
});

it("keeps the inline toggle and its focus while opening and closing details", async () => {
	const user = userEvent.setup();
	const items = tools("COMPLETED");
	if (items[0].part.type !== "tool") throw new Error("Expected tool");
	items[0].part.tool.metadata = {
		SMSS_MCP_UI: { displayLocation: "inline" },
	};
	workbench.isToolInline.mockReturnValue(true);
	workbench.getToolDisplayMode.mockReturnValue("inline");
	const { rerender } = render(<MessageToolActivity items={items} />);
	const toggle = screen.getByRole("button", { name: "Tool 0 details" });
	expect(toggle).toHaveAttribute("aria-expanded", "true");
	expect(screen.getByText("Open tool contents")).toBeVisible();
	await user.click(toggle);
	expect(workbench.closeTool).toHaveBeenCalledWith("tool-0");
	expect(toggle).toHaveFocus();
	workbench.isToolInline.mockReturnValue(false);
	workbench.getToolDisplayMode.mockReturnValue("hidden");

	rerender(<MessageToolActivity items={items} />);
	await user.click(screen.getByRole("button", { name: "Tool 0 details" }));
	expect(workbench.openInline).toHaveBeenCalledWith("tool-0");
	expect(workbench.openWorkbench).not.toHaveBeenCalled();
});

it("opens the display menu independently and preserves its destination choices", async () => {
	const user = userEvent.setup();
	render(<MessageToolActivity items={tools("COMPLETED")} />);
	expect(screen.getByText("Details")).toBeVisible();
	const menu = screen.getByRole("button", { name: "Tool display options" });
	await user.click(menu);
	expect(workbench.openInline).not.toHaveBeenCalled();
	expect(workbench.openWorkbench).not.toHaveBeenCalled();
	await user.click(
		await screen.findByRole("menuitem", { name: "Open inline" }),
	);
	expect(workbench.openInline).toHaveBeenCalledWith("tool-0");
	await waitFor(() => expect(menu).toHaveFocus());
	await user.click(menu);
	await user.click(
		await screen.findByRole("menuitem", { name: "Open in workbench" }),
	);
	expect(workbench.openWorkbench).toHaveBeenCalledWith("tool-0");
});

it("folds a result that can open what it found with the other steps, keeping its Open inside them", () => {
	const step = (id: string, name: string, output?: unknown) => ({
		type: "tool" as const,
		tool: {
			id,
			parentMessageId: "source",
			name,
			title: name,
			arguments: {},
			status: "COMPLETED" as const,
			...(output ? { output: JSON.stringify(output) } : {}),
		},
	});
	const items = ownedMessageParts({
		id: "source",
		role: "assistant",
		parts: [
			step("topics", "ListTopics"),
			step("search", "SearchMail"),
			step("read", "ReadThread", {
				threadId: "th-1",
				source: "email",
				messages: [{ subject: "GTC DC" }],
			}),
		],
	});
	const room = {
		store: new RoomEmailStore(),
		openItem: vi.fn(),
	} as unknown as NonNullable<ContextType<typeof RoomEmailContext>>;
	render(
		<RoomEmailContext.Provider value={room}>
			<MessageToolActivity items={items} />
		</RoomEmailContext.Provider>,
	);
	const open = { name: "Open email: ReadThread · GTC DC" };
	expect(screen.queryByRole("button", open)).toBeNull();
	fireEvent.click(screen.getByTestId("message-tool-summary-toggle"));
	expect(screen.getByRole("button", open)).toBeVisible();
});

it("keeps a sidebar tool inline on mobile", async () => {
	vi.stubGlobal("innerWidth", 360);
	const user = userEvent.setup();
	render(<MessageToolActivity items={tools("COMPLETED")} />);
	await user.click(screen.getByRole("button", { name: "Tool 0 details" }));
	expect(workbench.openInline).toHaveBeenCalledWith("tool-0");
	expect(workbench.openWorkbench).not.toHaveBeenCalled();
});
