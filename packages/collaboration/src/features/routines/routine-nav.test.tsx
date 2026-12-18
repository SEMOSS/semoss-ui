import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Inbox, MailPlus, Repeat } from "lucide-react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RoutineNav } from "./routine-nav";

afterEach(cleanup);

describe("RoutineNav", () => {
	it("names each routine by its name, describes its state, and marks the open one", async () => {
		const onSelect = vi.fn();
		render(
			<RoutineNav
				label="System routines"
				entries={[
					{
						id: "inbox",
						name: "Inbox daily brief",
						icon: Inbox,
						enabled: true,
						lastStatus: "completed",
					},
					{
						id: "assistant",
						name: "Executive Email Assistant",
						icon: MailPlus,
						enabled: false,
						lastStatus: "failed",
					},
					{ id: "custom", name: "Client asks digest", icon: Repeat },
				]}
				selected="inbox"
				onSelect={onSelect}
			/>,
		);

		const inbox = screen.getByRole("button", { name: "Inbox daily brief" });
		expect(inbox).toHaveAttribute("aria-current", "true");
		// a completed run is left to the detail
		expect(inbox).toHaveAccessibleDescription("Scheduled");
		const assistant = screen.getByRole("button", {
			name: "Executive Email Assistant",
		});
		expect(assistant).not.toHaveAttribute("aria-current");
		expect(assistant).toHaveAccessibleDescription(
			/^Not enabled\s*·\s*Last run failed$/,
		);
		// not loaded yet, so there is no state to describe
		expect(
			screen.getByRole("button", { name: "Client asks digest" }),
		).toHaveAccessibleDescription("");

		await userEvent.setup().click(assistant);
		expect(onSelect).toHaveBeenCalledWith("assistant");
	});
});
