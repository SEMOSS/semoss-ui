import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { JobRunOutputBlock } from "./job-run-output-block";

afterEach(cleanup);

describe("JobRunOutputBlock", () => {
	it("opens and closes every level of a JSON output", () => {
		render(
			<JobRunOutputBlock
				output={JSON.stringify({ result: { rows: { total: 7 } } })}
			/>,
		);
		expect(screen.queryByText('"total"')).not.toBeInTheDocument();

		fireEvent.click(screen.getByRole("button", { name: "Expand All" }));
		expect(screen.getByText('"total"')).toBeInTheDocument();

		fireEvent.click(screen.getByRole("button", { name: "Collapse All" }));
		expect(screen.queryByText('"rows"')).not.toBeInTheDocument();
		// the root stays open, so its own keys still show
		expect(screen.getByText('"result"')).toBeInTheDocument();
	});

	it("offers to collapse a tree that is already open all the way down", () => {
		render(
			<JobRunOutputBlock output={JSON.stringify({ result: { a: 1 } })} />,
		);
		expect(
			screen.getByRole("button", { name: "Collapse All" }),
		).toBeInTheDocument();
	});

	it("shows any other output as text, with nothing to expand", () => {
		const onPopout = vi.fn();
		render(<JobRunOutputBlock output="Saved 3 rows" onPopout={onPopout} />);
		expect(screen.getByText("Saved 3 rows")).toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: /All$/ }),
		).not.toBeInTheDocument();

		fireEvent.click(screen.getByRole("button", { name: "Popout" }));
		expect(onPopout).toHaveBeenCalledOnce();
	});

	it("says so when the run returned nothing", () => {
		render(<JobRunOutputBlock output="" />);
		expect(
			screen.getByText("This run returned nothing."),
		).toBeInTheDocument();
	});
});
