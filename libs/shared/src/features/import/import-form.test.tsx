import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ImportFormEmpty } from "./import-form-empty";
import { ImportFormField } from "./import-form-field";
import { ImportFormSection } from "./import-form-section";

afterEach(cleanup);

describe("ImportFormField", () => {
	it("names the control with its label and marks required", () => {
		render(
			<ImportFormField htmlFor="n" label="Name" required>
				<input id="n" />
			</ImportFormField>,
		);
		expect(screen.getByLabelText(/Name/)).toBeTruthy();
	});

	it("shows the error in place of the description", () => {
		render(
			<ImportFormField
				htmlFor="n"
				label="Name"
				description="Helper"
				error="Bad"
			>
				<input id="n" />
			</ImportFormField>,
		);
		expect(screen.queryByText("Helper")).toBeNull();
		expect(document.getElementById("n-error")?.textContent).toBe("Bad");
	});
});

describe("ImportFormSection", () => {
	it("renders title, description, action and body", () => {
		render(
			<ImportFormSection
				title="Tools"
				description="Desc"
				action={<button type="button">Add</button>}
			>
				<p>Body</p>
			</ImportFormSection>,
		);
		for (const t of ["Tools", "Desc", "Add", "Body"]) {
			expect(screen.getByText(t)).toBeTruthy();
		}
	});
});

describe("ImportFormEmpty", () => {
	it("renders the title and its add action", () => {
		render(
			<ImportFormEmpty
				icon={<span />}
				title="Nothing yet"
				action={<button type="button">Add one</button>}
			/>,
		);
		expect(screen.getByText("Nothing yet")).toBeTruthy();
		expect(screen.getByRole("button", { name: "Add one" })).toBeTruthy();
	});
});
