import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { InfoPopover } from "./info-popover";

describe("InfoPopover", () => {
	beforeEach(() => {
		vi.stubGlobal(
			"ResizeObserver",
			class {
				observe() {}
				unobserve() {}
				disconnect() {}
			},
		);
	});

	afterEach(() => {
		cleanup();
		vi.unstubAllGlobals();
	});

	it("keeps the explanation behind a button named for what it explains", async () => {
		render(
			<InfoPopover subject="Teams">
				<p>Groups of people</p>
			</InfoPopover>,
		);
		const button = screen.getByRole("button", { name: "About Teams" });
		expect(button).toHaveAttribute("aria-expanded", "false");
		expect(screen.queryByText("Groups of people")).not.toBeInTheDocument();

		fireEvent.click(button);

		expect(
			await screen.findByRole("dialog", { name: "About Teams" }),
		).toHaveTextContent("Groups of people");
		expect(button).toHaveAttribute("aria-expanded", "true");
	});

	it("closes on Escape", async () => {
		render(<InfoPopover subject="Teams">Groups of people</InfoPopover>);
		fireEvent.click(screen.getByRole("button", { name: "About Teams" }));
		const dialog = await screen.findByRole("dialog");

		fireEvent.keyDown(dialog, { key: "Escape" });

		await waitFor(() =>
			expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
		);
	});
});
