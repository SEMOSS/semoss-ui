import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ImportAdvanced } from "./import-advanced";
import { ImportEmpty } from "./import-empty";
import { ImportField } from "./import-field";
import { ImportHeader } from "./import-header";
import { ImportSection } from "./import-section";
import { ImportTile } from "./import-tile";

afterEach(cleanup);

describe("ImportField", () => {
	it("names the control with its label and marks required", () => {
		render(
			<ImportField htmlFor="n" label="Name" required>
				<input id="n" />
			</ImportField>,
		);
		expect(screen.getByLabelText(/Name/)).toBeTruthy();
	});

	it("shows the error in place of the description", () => {
		render(
			<ImportField
				htmlFor="n"
				label="Name"
				description="Helper"
				error="Bad"
			>
				<input id="n" />
			</ImportField>,
		);
		expect(screen.queryByText("Helper")).toBeNull();
		expect(document.getElementById("n-error")?.textContent).toBe("Bad");
	});
});

describe("ImportSection", () => {
	it("renders title, description, action and body", () => {
		render(
			<ImportSection
				title="Tools"
				description="Desc"
				action={<button type="button">Add</button>}
			>
				<p>Body</p>
			</ImportSection>,
		);
		for (const t of ["Tools", "Desc", "Add", "Body"]) {
			expect(screen.getByText(t)).toBeTruthy();
		}
	});
});

describe("ImportEmpty", () => {
	it("renders the title and its add action", () => {
		render(
			<ImportEmpty
				icon={<span />}
				title="Nothing yet"
				action={<button type="button">Add one</button>}
			/>,
		);
		expect(screen.getByText("Nothing yet")).toBeTruthy();
		expect(screen.getByRole("button", { name: "Add one" })).toBeTruthy();
	});
});

describe("ImportHeader", () => {
	it("shows initials when there is no logo", () => {
		render(<ImportHeader title="New Agent" initials="AG" />);
		expect(screen.getByRole("heading", { name: "New Agent" })).toBeTruthy();
		expect(screen.getByText("AG")).toBeTruthy();
	});

	it("keeps the form test ids", () => {
		render(
			<ImportHeader
				title="Postgres"
				description="Fill out details"
				icon="/pg.svg"
				testIdPrefix="database"
			/>,
		);
		expect(screen.getByTestId("database-form-title").textContent).toBe(
			"Postgres",
		);
		expect(screen.getByTestId("database-form-icon")).toBeTruthy();
	});
});

describe("ImportAdvanced", () => {
	it("starts folded and opens from the chevron", () => {
		render(
			<ImportAdvanced title="Advanced Settings" toggleLabel="Toggle">
				<p>Init script</p>
			</ImportAdvanced>,
		);
		const toggle = screen.getByRole("button", { name: "Toggle" });
		expect(toggle.getAttribute("aria-expanded")).toBe("false");
		fireEvent.click(toggle);
		expect(toggle.getAttribute("aria-expanded")).toBe("true");
		expect(screen.getByText("Init script")).toBeTruthy();
	});

	it("can start open", () => {
		render(
			<ImportAdvanced title="Advanced" toggleLabel="Toggle" defaultOpen>
				<p>Body</p>
			</ImportAdvanced>,
		);
		expect(screen.getByText("Body")).toBeTruthy();
	});
});

describe("ImportTile", () => {
	it("opens the entry from the tile and not when disabled", () => {
		const onSelect = vi.fn();
		const { rerender } = render(
			<ImportTile title="Postgres" initials="PG" onSelect={onSelect} />,
		);
		fireEvent.click(screen.getByRole("button", { name: "Postgres" }));
		expect(onSelect).toHaveBeenCalledTimes(1);
		rerender(
			<ImportTile
				title="Postgres"
				initials="PG"
				onSelect={onSelect}
				disabled
			/>,
		);
		fireEvent.click(screen.getByRole("button", { name: "Postgres" }));
		expect(onSelect).toHaveBeenCalledTimes(1);
	});
});
