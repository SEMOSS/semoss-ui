import { act, cleanup, render, screen } from "@testing-library/react";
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

it("shows only the centred title, with no agent avatar or name", () => {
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
	expect(heading).toHaveTextContent(/^Renewal questions$/);
	expect(heading).toHaveClass("justify-center");
	expect(heading.querySelector("img")).toBeNull();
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
