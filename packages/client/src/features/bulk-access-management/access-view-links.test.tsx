import { act, cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import { AccessViewLinks } from "./access-view-links";

/** Renders the links of an access control tab */
const renderLinks = (isModel = false) =>
	render(
		<MemoryRouter>
			<AccessViewLinks
				accessControlPath="/model/abc/access-control"
				noun="engine"
				isModel={isModel}
			/>
		</MemoryRouter>,
	);

/** Moves the keyboard focus to a link and returns the tooltip that opens */
const focusLink = async (name: string): Promise<HTMLElement> => {
	act(() => screen.getByRole("link", { name }).focus());
	return screen.findByRole("tooltip");
};

describe("AccessViewLinks", () => {
	afterEach(cleanup);

	it("opens Bulk Access Management and Effective Permissions, in that order", () => {
		renderLinks();

		expect(
			screen
				.getAllByRole("link")
				.map((link) => [link.textContent, link.getAttribute("href")]),
		).toEqual([
			[
				"Bulk Access Management",
				"/model/abc/access-control/bulk-access-management",
			],
			[
				"Effective Permissions",
				"/model/abc/access-control/effective-permissions",
			],
		]);
	});

	it("says what Bulk Access Management is for in a tooltip", async () => {
		renderLinks();

		expect(await focusLink("Bulk Access Management")).toHaveTextContent(
			"Make many changes at once to who can use this engine, copy access from another app or engine, and review everything before it is saved.",
		);
	});

	it("mentions usage limits for Effective Permissions on a model only", async () => {
		renderLinks();
		expect(await focusLink("Effective Permissions")).not.toHaveTextContent(
			"usage limit",
		);
		cleanup();

		renderLinks(true);
		expect(await focusLink("Effective Permissions")).toHaveTextContent(
			"which usage limit applies to their calls",
		);
	});
});
