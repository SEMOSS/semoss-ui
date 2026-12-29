import {
	act,
	cleanup,
	fireEvent,
	render,
	screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CatalogTagInput } from "./catalog-tag-input";

const OPTIONS = ["Confidential Allowed", "FOUO Allowed", "PII Allowed"];

beforeEach(() => {
	vi.stubGlobal(
		"ResizeObserver",
		class {
			observe() {}
			unobserve() {}
			disconnect() {}
		},
	);
	// jsdom does not scroll
	Element.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
});

/** Renders the field with the given tags already picked. */
const renderInput = (value: string[] = []) => {
	const onChange = vi.fn();
	render(
		<CatalogTagInput
			value={value}
			onChange={onChange}
			placeholder="Press enter to add data restrictions"
			options={OPTIONS}
		/>,
	);
	return { onChange, input: screen.getByRole("combobox") };
};

describe("CatalogTagInput", () => {
	it("suggests the options not picked yet that match what is typed", async () => {
		const { input } = renderInput(["Confidential Allowed"]);
		// Base UI opens the list on a key or pointer press, not on a synthetic change
		await act(async () => {
			fireEvent.keyDown(input, { key: "ArrowDown" });
		});
		await act(async () => {
			fireEvent.change(input, { target: { value: "allowed" } });
		});
		expect(
			(await screen.findAllByRole("option")).map(
				(option) => option.textContent,
			),
		).toEqual(["FOUO Allowed", "PII Allowed"]);
	});

	it("adds the suggestion picked with the arrow keys, or else the text typed", () => {
		const { input, onChange } = renderInput();
		fireEvent.change(input, { target: { value: "pii" } });
		fireEvent.keyDown(input, { key: "ArrowDown" });
		fireEvent.keyDown(input, { key: "Enter" });
		expect(onChange).toHaveBeenLastCalledWith(["PII Allowed"]);

		fireEvent.change(input, { target: { value: "Secret" } });
		fireEvent.keyDown(input, { key: "Enter" });
		expect(onChange).toHaveBeenLastCalledWith(["Secret"]);
	});

	it("keeps typed text that matches no suggestion so it can be added", async () => {
		const { onChange, input } = renderInput();
		await act(async () => {
			fireEvent.keyDown(input, { key: "ArrowDown" });
		});
		await act(async () => {
			fireEvent.change(input, { target: { value: "brand new" } });
		});
		expect((input as HTMLInputElement).value).toBe("brand new");
		fireEvent.keyDown(input, { key: "Enter" });
		expect(onChange).toHaveBeenCalledWith(["brand new"]);
	});

	it("adds a suggestion that is clicked", async () => {
		const { input, onChange } = renderInput();
		await act(async () => {
			fireEvent.keyDown(input, { key: "ArrowDown" });
		});
		const option = await screen.findByRole("option", {
			name: "FOUO Allowed",
		});
		await act(async () => {
			fireEvent.click(option);
		});
		expect(onChange).toHaveBeenCalledWith(["FOUO Allowed"]);
	});

	it("removes a tag with its remove button", () => {
		const { onChange } = renderInput(["Confidential Allowed"]);
		fireEvent.click(
			screen.getByRole("button", { name: "Remove Confidential Allowed" }),
		);
		expect(onChange).toHaveBeenCalledWith([]);
	});
});
