import {
	act,
	cleanup,
	fireEvent,
	render,
	screen,
} from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ColorPicker } from "./color-picker";

afterEach(cleanup);

/** Hex presets, so swatches resolve in jsdom, which does not compute theme tokens. */
const PRESETS = [
	{ color: "#4888fe", label: "Blue" },
	{ color: "#0a9c9a", label: "Teal" },
];

/** A ColorPicker whose value lives in the host's state. */
function Controlled({
	onValueChange,
}: {
	onValueChange: (value: string) => void;
}) {
	const [value, setValue] = useState("#4888FE");
	return (
		<ColorPicker
			aria-label="Color"
			presets={PRESETS}
			value={value}
			onValueChange={(next) => {
				setValue(next);
				onValueChange(next);
			}}
		/>
	);
}

async function openPanel() {
	await act(async () => {
		fireEvent.click(
			screen.getByRole("button", { name: "Open color picker" }),
		);
	});
}

describe("ColorPicker", () => {
	it("shows an uncontrolled default value as #RRGGBB", () => {
		render(<ColorPicker aria-label="Color" defaultValue="#4888fe" />);
		expect(
			(screen.getByRole("textbox", { name: "Color" }) as HTMLInputElement)
				.value,
		).toBe("#4888FE");
		expect(
			document
				.querySelector('[data-slot="color-picker-trigger"]')
				?.getAttribute("style"),
		).toContain("background-color");
	});

	it("marks a typed non-hex value invalid and commits a valid one", () => {
		const onValueChange = vi.fn();
		render(
			<ColorPicker
				aria-label="Color"
				defaultValue="#FB486F"
				onValueChange={onValueChange}
			/>,
		);
		const input = screen.getByRole("textbox", { name: "Color" });
		fireEvent.change(input, { target: { value: "#FB486" } });
		expect(input.getAttribute("aria-invalid")).toBe("true");
		expect(onValueChange).not.toHaveBeenCalled();
		fireEvent.blur(input);
		expect((input as HTMLInputElement).value).toBe("#FB486");
		fireEvent.change(input, { target: { value: "0a9c9a" } });
		expect(input.hasAttribute("aria-invalid")).toBe(false);
		expect(onValueChange).toHaveBeenLastCalledWith("#0A9C9A");
	});

	it("passes aria-invalid through", () => {
		render(<ColorPicker aria-label="Color" aria-invalid />);
		expect(
			screen
				.getByRole("textbox", { name: "Color" })
				.getAttribute("aria-invalid"),
		).toBe("true");
	});

	it("disables the field and the swatch trigger", () => {
		render(
			<ColorPicker aria-label="Color" defaultValue="#0A9C9A" disabled />,
		);
		expect(
			(screen.getByRole("textbox", { name: "Color" }) as HTMLInputElement)
				.disabled,
		).toBe(true);
		expect(
			(
				screen.getByRole("button", {
					name: "Open color picker",
				}) as HTMLButtonElement
			).disabled,
		).toBe(true);
	});

	it("opens on the thirteen chart presets by default", async () => {
		render(<ColorPicker aria-label="Color" />);
		await openPanel();
		expect(
			document.querySelectorAll('[data-slot="color-picker-swatch"]'),
		).toHaveLength(13);
		expect(screen.getByRole("button", { name: "Chart 13" })).not.toBeNull();
		expect(screen.getByText("Chart colors")).not.toBeNull();
		expect(
			screen.getByRole("button", { name: "Pick a custom color" }),
		).not.toBeNull();
	});

	it("picks a preset as a controlled value and rings the selected swatch", async () => {
		const onValueChange = vi.fn();
		render(<Controlled onValueChange={onValueChange} />);
		await openPanel();
		expect(
			screen
				.getByRole("button", { name: "Blue" })
				.getAttribute("aria-pressed"),
		).toBe("true");
		fireEvent.click(screen.getByRole("button", { name: "Teal" }));
		expect(onValueChange).toHaveBeenCalledWith("#0A9C9A");
		expect(
			screen
				.getByRole("button", { name: "Teal" })
				.getAttribute("aria-pressed"),
		).toBe("true");
		expect(
			(screen.getByRole("textbox", { name: "Color" }) as HTMLInputElement)
				.value,
		).toBe("#0A9C9A");
	});

	it("takes a custom colour from the browser picker", async () => {
		const onValueChange = vi.fn();
		render(
			<ColorPicker aria-label="Color" onValueChange={onValueChange} />,
		);
		await openPanel();
		const custom = document.querySelector(
			'input[type="color"]',
		) as HTMLInputElement;
		fireEvent.change(custom, { target: { value: "#b06cec" } });
		expect(onValueChange).toHaveBeenCalledWith("#B06CEC");
	});
});
