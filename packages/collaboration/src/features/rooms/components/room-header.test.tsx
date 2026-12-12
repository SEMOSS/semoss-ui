import {
	act,
	cleanup,
	fireEvent,
	render,
	screen,
	within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { roomWorkbenchTriggerId } from "../room-workbench-trigger-id";
import { RoomHeader } from "./room-header";

const agent = {
	name: "Research agent",
	description: "",
	system_prompt: "",
	mcp: [],
	skills: [],
	prompts: [],
};
afterEach(cleanup);

it("keeps a room-specific focus destination when the workbench closes", () => {
	const id = roomWorkbenchTriggerId("room:one/two");
	const props = {
		agent,
		title: "Room",
		workbenchTriggerId: id,
		onToggleToolWorkbench: vi.fn(),
	};
	const view = render(<RoomHeader {...props} isToolWorkbenchOpen />);
	const toggle = screen.getByRole("button", { name: "Close workbench" });
	expect(toggle).toHaveAttribute("id", id);
	view.rerender(<RoomHeader {...props} isToolWorkbenchOpen={false} />);
	expect(screen.getByRole("button", { name: "Open workbench" })).toBe(toggle);
	act(() => document.getElementById(id)?.focus());
	expect(toggle).toHaveFocus();
	expect(roomWorkbenchTriggerId("another-room")).not.toBe(id);
});

it("shows the agent's own image, and its initials when it has none or the image does not load", () => {
	const props = {
		agent,
		title: "Room",
		isToolWorkbenchOpen: false,
		onToggleToolWorkbench: vi.fn(),
	};
	const view = render(<RoomHeader {...props} />);
	const heading = screen.getByRole("heading", { level: 2, name: /Room/ });
	expect(heading.querySelector("img")).toBeNull();
	expect(heading).toHaveTextContent("RA");

	view.rerender(<RoomHeader {...props} agentImage="/twin.png" />);
	const image = heading.querySelector("img");
	expect(image).toHaveAttribute("src", "/twin.png");
	// decorative: the heading already names the conversation
	expect(image).toHaveAttribute("alt", "");
	if (image) fireEvent.error(image);
	expect(heading.querySelector("img")).toBeNull();
	expect(heading).toHaveTextContent("RA");
});

it("takes initials from the name, not from its possessive", () => {
	render(
		<RoomHeader
			agent={{ ...agent, name: "Ryan's Digital Twin" }}
			title="Room"
			isToolWorkbenchOpen={false}
			onToggleToolWorkbench={vi.fn()}
		/>,
	);
	const heading = screen.getByRole("heading", { level: 2 });
	expect(heading).toHaveTextContent("RD");
	expect(heading).not.toHaveTextContent("RS");
});

it("says who the chat is with under its title, without a details popover", () => {
	render(
		<RoomHeader
			agent={{ ...agent, name: "Renewals Twin" }}
			title="Renewal questions"
			isToolWorkbenchOpen={false}
			onToggleToolWorkbench={vi.fn()}
			agentLine="Renewals Twin · Shared by Dana"
		/>,
	);
	const heading = screen.getByRole("heading", { level: 2 });
	expect(
		within(heading).getByText("Renewals Twin · Shared by Dana"),
	).toBeVisible();
	// the board puts the title first and the agent's mark before the line that names it
	expect(heading).toHaveTextContent(
		/^Renewal questionsRTRenewals Twin · Shared by Dana$/,
	);
	// the title is plain text: nothing in it opens a popover
	expect(
		screen.queryByRole("button", { name: /Conversation details/ }),
	).toBeNull();
});

it("preserves contextual and workbench actions without workspace navigation controls", async () => {
	const onToggle = vi.fn();
	const onAction = vi.fn();
	render(
		<RoomHeader
			agent={agent}
			title=""
			isToolWorkbenchOpen
			onToggleToolWorkbench={onToggle}
			actions={
				<button type="button" onClick={onAction}>
					Thread action
				</button>
			}
		/>,
	);
	const user = userEvent.setup();
	expect(
		screen.getByRole("heading", {
			level: 2,
			name: /Untitled conversation/,
		}),
	).toBeVisible();
	await user.click(screen.getByRole("button", { name: "Thread action" }));
	await user.click(screen.getByRole("button", { name: "Close workbench" }));
	expect(onToggle).toHaveBeenCalledOnce();
	expect(onAction).toHaveBeenCalledOnce();
	expect(
		screen.queryByRole("button", { name: /navigation/ }),
	).not.toBeInTheDocument();
});
