import {
	act,
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Checkbox } from "./checkbox";
import {
	Combobox,
	ComboboxContent,
	ComboboxEmpty,
	ComboboxInput,
	ComboboxItem,
	ComboboxList,
} from "./combobox";
import {
	Field,
	FieldContent,
	FieldDescription,
	FieldError,
	FieldGroup,
	FieldLabel,
	FieldSeparator,
	FieldTitle,
} from "./field";
import { FileDropzone } from "./file-dropzone";
import {
	Form,
	FormActions,
	FormCheckbox,
	FormInput,
	FormRadioGroup,
	FormSelect,
	FormSelectItem,
	FormSlider,
	FormSwitch,
	useForm,
	useFormReadOnly,
	z,
	zodResolver,
} from "./form";
import { Input } from "./input";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupButton,
	InputGroupInput,
	InputGroupText,
	InputGroupTextarea,
} from "./input-group";
import { Label } from "./label";
import { NativeSelect, NativeSelectOption } from "./native-select";
import { RadioGroup, RadioGroupItem } from "./radio-group";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "./select";
import { Slider } from "./slider";
import { Switch } from "./switch";
import { Textarea } from "./textarea";

afterEach(cleanup);

function slot(container: HTMLElement, name: string) {
	return container.querySelector(`[data-slot="${name}"]`);
}

describe("text fields", () => {
	it("renders Label, Field, Input, and Textarea with their slots", () => {
		const { container } = render(
			<Field>
				<FieldLabel htmlFor="name">Name</FieldLabel>
				<Input id="name" placeholder="Name" />
				<Textarea aria-label="Notes" />
				<FieldDescription>Help</FieldDescription>
				<FieldError errors={[{ message: "Bad" }, { message: "Bad" }]} />
				<Label>Plain</Label>
			</Field>,
		);
		for (const name of [
			"field",
			"field-label",
			"input",
			"textarea",
			"field-description",
			"field-error",
			"label",
		]) {
			expect(slot(container, name)).not.toBeNull();
		}
		// Duplicate messages collapse to one.
		expect(screen.getByRole("alert").textContent).toBe("Bad");
		fireEvent.change(screen.getByPlaceholderText("Name"), {
			target: { value: "Ada" },
		});
		expect(
			(screen.getByPlaceholderText("Name") as HTMLInputElement).value,
		).toBe("Ada");
	});

	it("focuses the InputGroup input when its addon is clicked", () => {
		const { container } = render(
			<InputGroup>
				<InputGroupInput aria-label="Search" />
				<InputGroupAddon>@</InputGroupAddon>
			</InputGroup>,
		);
		expect(slot(container, "input-group")).not.toBeNull();
		expect(slot(container, "input-group-control")).not.toBeNull();
		const addon = slot(container, "input-group-addon") as HTMLElement;
		fireEvent.click(addon);
		expect(document.activeElement).toBe(screen.getByLabelText("Search"));
	});

	it("renders NativeSelect and changes value", () => {
		const { container } = render(
			<NativeSelect aria-label="Size" defaultValue="s">
				<NativeSelectOption value="s">Small</NativeSelectOption>
				<NativeSelectOption value="l">Large</NativeSelectOption>
			</NativeSelect>,
		);
		expect(slot(container, "native-select-wrapper")).not.toBeNull();
		const select = slot(container, "native-select") as HTMLSelectElement;
		fireEvent.change(select, { target: { value: "l" } });
		expect(select.value).toBe("l");
	});
});

describe("choice controls", () => {
	it("toggles Checkbox and Switch", () => {
		const onCheck = vi.fn();
		const onSwitch = vi.fn();
		const { container } = render(
			<>
				<Checkbox aria-label="Agree" onCheckedChange={onCheck} />
				<Switch aria-label="On" onCheckedChange={onSwitch} />
			</>,
		);
		expect(slot(container, "checkbox")).not.toBeNull();
		expect(slot(container, "switch")).not.toBeNull();
		fireEvent.click(screen.getByRole("checkbox", { name: "Agree" }));
		fireEvent.click(screen.getByRole("switch", { name: "On" }));
		expect(onCheck.mock.calls[0]?.[0]).toBe(true);
		expect(onSwitch.mock.calls[0]?.[0]).toBe(true);
		expect(slot(container, "checkbox")?.hasAttribute("data-checked")).toBe(
			true,
		);
	});

	it("shows the indeterminate Checkbox state", () => {
		const { container } = render(
			<Checkbox aria-label="Some" indeterminate />,
		);
		expect(
			slot(container, "checkbox")?.hasAttribute("data-indeterminate"),
		).toBe(true);
	});

	it("selects a RadioGroup item", () => {
		const onValueChange = vi.fn();
		const { container } = render(
			<RadioGroup aria-label="Plan" onValueChange={onValueChange}>
				<RadioGroupItem value="a" aria-label="A" />
				<RadioGroupItem value="b" aria-label="B" />
			</RadioGroup>,
		);
		expect(slot(container, "radio-group")).not.toBeNull();
		expect(slot(container, "radio-group-item")).not.toBeNull();
		fireEvent.click(screen.getByRole("radio", { name: "B" }));
		expect(onValueChange.mock.calls[0]?.[0]).toBe("b");
	});

	it("renders one Slider thumb per value and moves on arrow keys", () => {
		const onValueChange = vi.fn();
		const { container } = render(
			<Slider defaultValue={[40]} onValueChange={onValueChange} />,
		);
		expect(slot(container, "slider")).not.toBeNull();
		expect(slot(container, "slider-track")).not.toBeNull();
		expect(
			container.querySelectorAll('[data-slot="slider-thumb"]'),
		).toHaveLength(1);
		const range = container.querySelector(
			'input[type="range"]',
		) as HTMLInputElement;
		act(() => range.focus());
		fireEvent.keyDown(range, { key: "ArrowRight" });
		expect(onValueChange).toHaveBeenCalled();
	});
});

describe("pickers", () => {
	it("opens Select and picks an item", async () => {
		const onValueChange = vi.fn();
		render(
			<Select
				items={{ a: "Apple", b: "Banana" }}
				onValueChange={onValueChange}
			>
				<SelectTrigger aria-label="Fruit">
					<SelectValue placeholder="Pick a fruit" />
				</SelectTrigger>
				<SelectContent>
					<SelectItem value="a">Apple</SelectItem>
					<SelectItem value="b">Banana</SelectItem>
				</SelectContent>
			</Select>,
		);
		const trigger = screen.getByRole("combobox", { name: "Fruit" });
		expect(trigger.getAttribute("data-slot")).toBe("select-trigger");
		await act(async () => {
			fireEvent.click(trigger);
		});
		const option = await screen.findByRole("option", { name: "Banana" });
		expect(
			document.querySelector('[data-slot="select-content"]'),
		).not.toBeNull();
		// Base UI picks on the full press, not on a bare click.
		await act(async () => {
			fireEvent.pointerDown(option, { pointerType: "mouse" });
			fireEvent.mouseDown(option);
			fireEvent.pointerUp(option, { pointerType: "mouse" });
			fireEvent.mouseUp(option);
			fireEvent.click(option);
		});
		await waitFor(() => expect(onValueChange).toHaveBeenCalled());
		expect(onValueChange.mock.calls[0]?.[0]).toBe("b");
	});

	it("filters Combobox items as the user types", async () => {
		const { container } = render(
			<Combobox items={["Apple", "Banana"]}>
				<ComboboxInput aria-label="Fruit" />
				<ComboboxContent>
					<ComboboxEmpty>None</ComboboxEmpty>
					<ComboboxList>
						{(item: string) => (
							<ComboboxItem key={item} value={item}>
								{item}
							</ComboboxItem>
						)}
					</ComboboxList>
				</ComboboxContent>
			</Combobox>,
		);
		expect(slot(container, "input-group")).not.toBeNull();
		const input = screen.getByRole("combobox", { name: "Fruit" });
		// Base UI opens the list on a key or pointer press, not on a synthetic change.
		await act(async () => {
			fireEvent.keyDown(input, { key: "ArrowDown" });
		});
		await act(async () => {
			fireEvent.change(input, { target: { value: "ban" } });
		});
		await screen.findByRole("option", { name: "Banana" });
		expect(
			document.querySelector('[data-slot="combobox-content"]'),
		).not.toBeNull();
		expect(screen.queryByRole("option", { name: "Apple" })).toBeNull();
	});

	it("adds a dropped file to FileDropzone", () => {
		const onChange = vi.fn();
		const { container } = render(
			<FileDropzone onChange={onChange} extensions={[".csv"]} />,
		);
		const zone = container.querySelector(
			'[data-slot="file-dropzone"] button',
		) as HTMLElement | null;
		expect(zone).not.toBeNull();
		const file = new File(["a,b"], "data.csv", { type: "text/csv" });
		fireEvent.drop(zone as HTMLElement, {
			dataTransfer: { files: [file] },
		});
		expect(onChange).toHaveBeenCalledWith(file);
	});
});

/** A one-field react-hook-form form for the Form test. */
function Profile({ onSubmit }: { onSubmit: (v: { name: string }) => void }) {
	const form = useForm<{ name: string }>({
		defaultValues: { name: "" },
	});
	return (
		<Form form={form} onSubmit={onSubmit}>
			<FormInput name="name" label="Name" placeholder="Name" />
			<FormActions
				isSubmitting={form.formState.isSubmitting}
				onCancel={() => {}}
			/>
		</Form>
	);
}

describe("form", () => {
	it("submits the bound FormInput value", async () => {
		const onSubmit = vi.fn();
		const { container } = render(<Profile onSubmit={onSubmit} />);
		expect(slot(container, "form-actions")).not.toBeNull();
		expect(slot(container, "input")).not.toBeNull();
		fireEvent.change(screen.getByPlaceholderText("Name"), {
			target: { value: "Ada" },
		});
		fireEvent.click(screen.getByRole("button", { name: "Save" }));
		await waitFor(() => expect(onSubmit).toHaveBeenCalled());
		expect(onSubmit.mock.calls[0]?.[0]).toEqual({ name: "Ada" });
	});
});

describe("board v2 variants", () => {
	it("lays out a horizontal Field, a choice card, and a FieldSeparator", () => {
		const { container } = render(
			<FieldGroup>
				<Field orientation="horizontal">
					<FieldContent>
						<FieldLabel htmlFor="web">Allow web search</FieldLabel>
						<FieldDescription>
							The model can look things up.
						</FieldDescription>
					</FieldContent>
					<Switch id="web" />
				</Field>
				<FieldLabel htmlFor="team">
					<Field orientation="horizontal">
						<RadioGroupItem value="team" id="team" />
						<FieldContent>
							<FieldTitle>Team</FieldTitle>
						</FieldContent>
					</Field>
				</FieldLabel>
				<FieldSeparator>or</FieldSeparator>
			</FieldGroup>,
		);
		expect(slot(container, "field")?.getAttribute("data-orientation")).toBe(
			"horizontal",
		);
		const card = container.querySelector(
			'[data-slot="field-label"]:has(> [data-slot="field"])',
		);
		expect(card?.className).toContain("rounded-xl");
		expect(slot(container, "field-separator-content")?.textContent).toBe(
			"or",
		);
		expect(screen.getByRole("switch", { name: "Allow web search" })).toBe(
			slot(container, "switch"),
		);
	});

	it("puts a FieldError's message after its icon", () => {
		render(<FieldError>Enter a name.</FieldError>);
		const alert = screen.getByRole("alert");
		expect(alert.textContent).toBe("Enter a name.");
		expect(alert.querySelector("svg")?.getAttribute("aria-hidden")).toBe(
			"true",
		);
	});

	it("sizes Switch default and sm", () => {
		const { container } = render(
			<>
				<Switch aria-label="Default" />
				<Switch aria-label="Small" size="sm" />
			</>,
		);
		const [base, small] = Array.from(
			container.querySelectorAll('[data-slot="switch"]'),
		);
		expect(base?.className).toContain("data-[size=default]:w-9");
		expect(small?.getAttribute("data-size")).toBe("sm");
	});

	it("marks invalid and disabled choice controls", () => {
		render(
			<>
				<Checkbox aria-label="Agree" aria-invalid />
				<Checkbox aria-label="Locked" disabled defaultChecked />
			</>,
		);
		expect(
			screen
				.getByRole("checkbox", { name: "Agree" })
				.getAttribute("aria-invalid"),
		).toBe("true");
		expect(
			screen
				.getByRole("checkbox", { name: "Locked" })
				.hasAttribute("data-disabled"),
		).toBe(true);
	});

	it("builds a prompt field from block-start and block-end addons", () => {
		const { container } = render(
			<InputGroup>
				<InputGroupAddon align="block-start">Prompt</InputGroupAddon>
				<InputGroupTextarea aria-label="Prompt" />
				<InputGroupAddon align="block-end">
					<InputGroupButton size="icon-sm" aria-label="Attach">
						+
					</InputGroupButton>
					<InputGroupText className="ms-auto">
						0 / 2,000
					</InputGroupText>
					<InputGroupButton size="sm">Send</InputGroupButton>
				</InputGroupAddon>
			</InputGroup>,
		);
		const addons = container.querySelectorAll(
			'[data-slot="input-group-addon"]',
		);
		expect(
			Array.from(addons).map((addon) => addon.getAttribute("data-align")),
		).toEqual(["block-start", "block-end"]);
		expect(
			screen
				.getByRole("button", { name: "Attach" })
				.getAttribute("data-size"),
		).toBe("icon-sm");
		expect(slot(container, "input-group-text")?.textContent).toBe(
			"0 / 2,000",
		);
	});

	it("keeps the Select chevron and marks the open trigger", async () => {
		render(
			<Select items={{ a: "Apple" }}>
				<SelectTrigger aria-label="Fruit">
					<SelectValue placeholder="Pick a fruit" />
				</SelectTrigger>
				<SelectContent>
					<SelectItem value="a">Apple</SelectItem>
				</SelectContent>
			</Select>,
		);
		const trigger = screen.getByRole("combobox", { name: "Fruit" });
		const icon = trigger.querySelector('[data-slot="select-icon"]');
		expect(icon).not.toBeNull();
		expect(icon?.getAttribute("class")).toContain(
			"group-data-popup-open/select-trigger:rotate-180",
		);
		expect(trigger.hasAttribute("data-popup-open")).toBe(false);
		await act(async () => {
			fireEvent.click(trigger);
		});
		await screen.findByRole("option", { name: "Apple" });
		expect(trigger.hasAttribute("data-popup-open")).toBe(true);
	});

	it("shows FileDropzone's hint, dragging label, and chosen files", () => {
		const file = new File(["a,b"], "sites.csv", { type: "text/csv" });
		const onChange = vi.fn();
		const { container } = render(
			<FileDropzone
				value={file}
				onChange={onChange}
				hint=".csv up to 50 MB"
				aria-invalid
			/>,
		);
		const zone = container.querySelector(
			'[data-slot="file-dropzone"] > button',
		) as HTMLElement;
		expect(zone.getAttribute("aria-invalid")).toBe("true");
		expect(screen.getByText(".csv up to 50 MB")).not.toBeNull();
		fireEvent.dragEnter(zone);
		expect(zone.hasAttribute("data-dragging")).toBe(true);
		expect(screen.getByText("Drop to upload")).not.toBeNull();
		expect(slot(container, "attachment")?.getAttribute("data-size")).toBe(
			"sm",
		);
		expect(slot(container, "attachment-title")?.textContent).toBe(
			"sites.csv",
		);
		fireEvent.click(
			screen.getByRole("button", { name: "Remove sites.csv" }),
		);
		expect(onChange).toHaveBeenCalledWith(null);
	});
});

const engineSchema = z.object({
	name: z.string().min(1, "Enter a name."),
	engine: z.string().min(1, "Choose an engine type."),
	share: z.boolean(),
});

type EngineValues = z.infer<typeof engineSchema>;

/** The board's Form example: an input, a select, a switch, and the actions. */
function EngineForm({
	defaultValues = { name: "", engine: "", share: false },
	onSubmit,
}: {
	defaultValues?: EngineValues;
	onSubmit: (values: EngineValues) => unknown;
}) {
	const form = useForm<EngineValues>({
		resolver: zodResolver(engineSchema),
		defaultValues,
	});
	return (
		<Form form={form} onSubmit={onSubmit}>
			<FormInput
				name="name"
				label="Name"
				description="Shown in the catalog."
			/>
			<FormSelect
				name="engine"
				label="Engine type"
				placeholder="Choose a type"
				items={{ database: "Database" }}
			>
				<FormSelectItem value="database">Database</FormSelectItem>
			</FormSelect>
			<FormSwitch
				name="share"
				label="Share with my team"
				description="Members can query it."
			/>
			<FormActions
				isSubmitting={form.formState.isSubmitting}
				onCancel={() => {}}
				submittingLabel="Saving"
			/>
		</Form>
	);
}

/** A one-field autosave form: `lockWhileSubmitting={false}` keeps its field editable mid-save. */
function Autosave({ onSubmit }: { onSubmit: () => Promise<void> }) {
	const form = useForm<{ name: string }>({ defaultValues: { name: "A" } });
	return (
		<Form form={form} onSubmit={onSubmit} lockWhileSubmitting={false}>
			<FormInput name="name" label="Name" />
			<button type="submit">Go</button>
		</Form>
	);
}

/** A form that only shows its values, with an action of its own that reads the same state. */
function ReadOnlyForm({ onSubmit }: { onSubmit: () => void }) {
	const form = useForm({
		defaultValues: {
			name: "Sales",
			note: "",
			share: true,
			size: 3,
			type: null,
			log: false,
			level: "low",
		},
	});
	return (
		<Form form={form} onSubmit={onSubmit} readOnly>
			<FormInput name="name" label="Name" />
			<FormInput name="note" label="Note" placeholder="Add a note" />
			<FormSwitch name="share" label="Share" />
			<FormSlider name="size" label="Size" min={0} max={5} />
			<FormSelect name="type" label="Type" placeholder="Pick a type">
				<FormSelectItem value="model">Model</FormSelectItem>
			</FormSelect>
			<FormCheckbox name="log" label="Log" />
			<FormRadioGroup name="level" label="Level">
				<RadioGroupItem value="low" aria-label="Low" />
				<RadioGroupItem value="high" aria-label="High" />
			</FormRadioGroup>
			<ReadOnlyLabel />
		</Form>
	);
}

/** Says whether the form around it is read-only. */
function ReadOnlyLabel() {
	return <output>{useFormReadOnly() ? "Read-only" : "Editable"}</output>;
}

describe("form states", () => {
	it("idle: labels, descriptions, a switch row, and Cancel and Save", () => {
		const { container } = render(<EngineForm onSubmit={vi.fn()} />);
		const name = screen.getByRole("textbox", { name: "Name" });
		expect(name.getAttribute("aria-invalid")).toBe("false");
		expect(
			document.getElementById(name.getAttribute("aria-describedby") ?? "")
				?.textContent,
		).toBe("Shown in the catalog.");
		expect(
			screen.getByRole("switch", { name: "Share with my team" }),
		).not.toBeNull();
		// The switch row puts the label column before the control.
		const row = slot(container, "switch")?.parentElement as HTMLElement;
		expect(row.firstElementChild?.getAttribute("data-slot")).toBe(
			"field-content",
		);
		expect(screen.queryByRole("alert")).toBeNull();
		expect(slot(container, "form-actions")?.className).toContain("pt-1");
		expect(screen.getByRole("button", { name: "Cancel" })).not.toBeNull();
		expect(
			screen
				.getByRole("button", { name: "Save" })
				.getAttribute("aria-busy"),
		).toBeNull();
	});

	it("submitted invalid: errors replace descriptions and the first field takes focus", async () => {
		const onSubmit = vi.fn();
		render(<EngineForm onSubmit={onSubmit} />);
		fireEvent.click(screen.getByRole("button", { name: "Save" }));
		await screen.findByText("Enter a name.");
		expect(screen.getByText("Choose an engine type.")).not.toBeNull();
		expect(screen.queryByText("Shown in the catalog.")).toBeNull();
		const name = screen.getByRole("textbox", { name: "Name" });
		expect(name.getAttribute("aria-invalid")).toBe("true");
		expect(name.getAttribute("aria-describedby")).toContain("-error");
		expect(
			screen
				.getByRole("combobox", { name: "Engine type" })
				.getAttribute("aria-invalid"),
		).toBe("true");
		await waitFor(() => expect(document.activeElement).toBe(name));
		expect(onSubmit).not.toHaveBeenCalled();
	});

	it("submitting: spinner in Save, controls locked, a repeat submit dropped", async () => {
		let finish: () => void = () => {};
		const onSubmit = vi.fn(
			() =>
				new Promise<void>((resolve) => {
					finish = resolve;
				}),
		);
		const { container } = render(
			<EngineForm
				defaultValues={{
					name: "Energy usage",
					engine: "database",
					share: true,
				}}
				onSubmit={onSubmit}
			/>,
		);
		fireEvent.click(screen.getByRole("button", { name: "Save" }));
		const save = await screen.findByRole("button", { name: "Saving" });
		expect(save.getAttribute("aria-busy")).toBe("true");
		expect(save.querySelector('[data-slot="spinner"]')).not.toBeNull();
		expect(
			(
				screen.getByRole("button", {
					name: "Cancel",
				}) as HTMLButtonElement
			).disabled,
		).toBe(true);
		expect(
			(screen.getByRole("textbox", { name: "Name" }) as HTMLInputElement)
				.disabled,
		).toBe(true);
		expect(slot(container, "switch")?.hasAttribute("data-disabled")).toBe(
			true,
		);
		fireEvent.click(save);
		fireEvent.submit(container.querySelector("form") as HTMLFormElement);
		await act(async () => {
			finish();
		});
		await screen.findByRole("button", { name: "Save" });
		expect(onSubmit).toHaveBeenCalledTimes(1);
	});

	it("readOnly shows the values, takes no edits and submits nothing", async () => {
		const onSubmit = vi.fn();
		const { container } = render(<ReadOnlyForm onSubmit={onSubmit} />);
		const name = screen.getByRole("textbox", {
			name: "Name",
		}) as HTMLInputElement;
		expect(name.value).toBe("Sales");
		expect(name.readOnly).toBe(true);
		// still focusable, so the text can be copied
		expect(name.disabled).toBe(false);
		expect(
			screen
				.getByRole("textbox", { name: "Note" })
				.hasAttribute("placeholder"),
		).toBe(false);
		const share = screen.getByRole("switch", { name: "Share" });
		fireEvent.click(share);
		expect(share.getAttribute("aria-checked")).toBe("true");
		const type = screen.getByRole("combobox", { name: "Type" });
		expect(type.getAttribute("aria-readonly")).toBe("true");
		expect(slot(type, "select-value")?.textContent).toBe("");
		const log = screen.getByRole("checkbox", { name: "Log" });
		fireEvent.click(log);
		expect(log.getAttribute("aria-checked")).toBe("false");
		const high = screen.getByRole("radio", { name: "High" });
		fireEvent.click(high);
		expect(high.getAttribute("aria-checked")).toBe("false");
		// a slider has no read-only state, so it is disabled
		expect(slot(container, "slider")?.hasAttribute("data-disabled")).toBe(
			true,
		);
		expect(screen.getByRole("status").textContent).toBe("Read-only");
		await act(async () => {
			fireEvent.submit(
				container.querySelector("form") as HTMLFormElement,
			);
		});
		expect(onSubmit).not.toHaveBeenCalled();
	});

	it("lockWhileSubmitting={false} keeps fields editable during a save", async () => {
		let finish: () => void = () => {};
		const onSubmit = vi.fn(
			() =>
				new Promise<void>((resolve) => {
					finish = resolve;
				}),
		);
		render(<Autosave onSubmit={onSubmit} />);
		fireEvent.click(screen.getByRole("button", { name: "Go" }));
		await act(async () => {});
		expect(
			(screen.getByRole("textbox", { name: "Name" }) as HTMLInputElement)
				.disabled,
		).toBe(false);
		await act(async () => {
			finish();
		});
	});
});
