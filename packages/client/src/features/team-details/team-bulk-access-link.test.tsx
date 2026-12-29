import { act, cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it } from "vitest";
import { TeamBulkAccessLink } from "./team-bulk-access-link";

afterEach(cleanup);

it("opens the team's Bulk Access Management and says what it is for in a tooltip", async () => {
	render(
		<MemoryRouter>
			<TeamBulkAccessLink teamPath="/settings/managed-teams/Claims%20Reviewers" />
		</MemoryRouter>,
	);
	const link = screen.getByRole("link", { name: "Bulk Access Management" });
	expect(link).toHaveAttribute(
		"href",
		"/settings/managed-teams/Claims%20Reviewers/bulk-access-management",
	);

	act(() => link.focus());
	expect(await screen.findByRole("tooltip")).toHaveTextContent(
		"Change this team's members and managers together",
	);
});
