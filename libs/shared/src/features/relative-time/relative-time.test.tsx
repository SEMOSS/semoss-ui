import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RelativeTime } from "./relative-time";

describe("RelativeTime", () => {
	it("shows a dash for a missing or unreadable time", () => {
		const { rerender, container } = render(<RelativeTime value={null} />);
		expect(container.textContent).toBe("-");
		rerender(<RelativeTime value="invalid date" />);
		expect(container.textContent).toBe("-");
	});

	it("reads a string with no zone as UTC and renders a machine-readable time", () => {
		render(<RelativeTime value="2020-08-13 15:16:38" />);
		expect(screen.getByText(/2020/).getAttribute("datetime")).toBe(
			"2020-08-13T15:16:38.000Z",
		);
	});
});
