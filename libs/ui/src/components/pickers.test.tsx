import {
	act,
	cleanup,
	fireEvent,
	render,
	screen,
} from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DatePicker, DateRangePicker } from "./date-picker";
import { DateTimePicker } from "./date-time-picker";
import { FileDropzone } from "./file-dropzone";
import { Form, FormDatePicker, FormImagePicker, useForm } from "./form";
import { ImagePicker } from "./image-picker";
import { PasswordInput } from "./password-input";
import { SearchInput } from "./search-input";
import { TimePicker } from "./time-picker";

afterEach(cleanup);

/** A file of `size` bytes, so size limits can be tested without real content. */
function fileOf(name: string, type: string, size = 10, lastModified = 1) {
	const file = new File(["x"], name, { type, lastModified });
	Object.defineProperty(file, "size", { value: size });
	return file;
}

/** The well (empty state) or Replace button of a dropzone or picker. */
function dropOn(element: Element, files: File[]) {
	fireEvent.drop(element, { dataTransfer: { files } });
}

/** A calendar day's button, found by the locale string CalendarDayButton writes to `data-day`. */
function dayButton(date: Date) {
	return document.querySelector(
		`[data-day="${date.toLocaleDateString()}"]`,
	) as HTMLElement;
}

/** An ImagePicker whose value lives in the host's state. */
function ImageHost({ file }: { file: File }) {
	const [value, setValue] = useState<File | null>(file);
	return <ImagePicker value={value} onChange={setValue} shape="circle" />;
}

/** A form with one image field. */
function LogoForm() {
	const form = useForm<{ logo: File | null }>({
		defaultValues: { logo: null },
	});
	return (
		<Form form={form} onSubmit={() => {}}>
			<FormImagePicker name="logo" label="Logo" />
		</Form>
	);
}

/** A form with one date field and a submit button. */
function DueForm({
	onSubmit,
}: {
	onSubmit: (values: { due: Date | null }) => void;
}) {
	const form = useForm<{ due: Date | null }>({
		defaultValues: { due: new Date(2026, 11, 12) },
	});
	return (
		<Form form={form} onSubmit={onSubmit}>
			<FormDatePicker name="due" label="Due date" />
			<button type="submit">Save</button>
		</Form>
	);
}

/** A FileDropzone holding one file in the host's state. */
function Files() {
	const [value, setValue] = useState<File | File[] | null>(
		fileOf("q.csv", "text/csv"),
	);
	return <FileDropzone value={value} onChange={setValue} />;
}

describe("FileDropzone", () => {
	it("refuses files over maxSize or of another type, and reports why", () => {
		const onChange = vi.fn();
		const onReject = vi.fn();
		const { container } = render(
			<FileDropzone
				multiple
				extensions={["csv"]}
				maxSize={100}
				onChange={onChange}
				onReject={onReject}
			/>,
		);
		const ok = fileOf("a.csv", "text/csv", 50);
		const big = fileOf("b.csv", "text/csv", 500);
		const wrong = fileOf("c.png", "image/png", 50);
		dropOn(container.querySelector("button") as Element, [ok, big, wrong]);
		expect(onChange).toHaveBeenCalledWith([ok]);
		expect(onReject).toHaveBeenCalledWith([
			{ file: big, reason: "size" },
			{ file: wrong, reason: "type" },
		]);
	});

	it("keeps two files that share a name but differ in size", () => {
		const first = fileOf("data.csv", "text/csv", 10);
		const onChange = vi.fn();
		const { container } = render(
			<FileDropzone multiple value={[first]} onChange={onChange} />,
		);
		const other = fileOf("data.csv", "text/csv", 20);
		const same = fileOf("data.csv", "text/csv", 10);
		dropOn(container.querySelector("button") as Element, [other, same]);
		expect(onChange).toHaveBeenCalledWith([first, other]);
	});

	it("shows size and type, or the status from fileStatus", () => {
		const done = fileOf("site.csv", "text/csv", 1.2 * 1024 * 1024);
		const busy = fileOf("budget.xlsx", "", 2048);
		const { container } = render(
			<FileDropzone
				multiple
				value={[done, busy]}
				fileStatus={(file) =>
					file === busy
						? {
								state: "uploading",
								progress: 42,
								message: "Uploading",
							}
						: undefined
				}
			/>,
		);
		expect(screen.getByText("1.2 MB · CSV")).not.toBeNull();
		expect(screen.getByText(/Uploading · 42%/)).not.toBeNull();
		const chips = container.querySelectorAll('[data-slot="attachment"]');
		expect(chips[1].getAttribute("data-state")).toBe("uploading");
		expect(chips[1].querySelector('[data-slot="spinner"]')).not.toBeNull();
	});
});

describe("ImagePicker", () => {
	beforeEach(() => {
		URL.createObjectURL = vi.fn(() => "blob:preview");
		URL.revokeObjectURL = vi.fn();
	});

	it("takes a dropped image and refuses another type", () => {
		const onChange = vi.fn();
		const onReject = vi.fn();
		render(
			<ImagePicker
				onChange={onChange}
				onReject={onReject}
				maxSize={1000}
			/>,
		);
		const well = screen.getByRole("button", {
			name: /Click to browse or drop an image/,
		});
		const svg = fileOf("logo.svg", "image/svg+xml");
		dropOn(well, [svg]);
		expect(onReject).toHaveBeenCalledWith([{ file: svg, reason: "type" }]);
		expect(onChange).not.toHaveBeenCalled();
		const png = fileOf("logo.png", "image/png");
		dropOn(well, [png]);
		expect(onChange).toHaveBeenCalledWith(png);
	});

	it("previews the chosen image, then removes it and revokes the URL", () => {
		const png = fileOf("northwind-logo.png", "image/png", 248 * 1024);
		const { container } = render(<ImageHost file={png} />);
		const img = screen.getByAltText(
			"Chosen image preview",
		) as HTMLImageElement;
		expect(img.src).toBe("blob:preview");
		expect(screen.getByText("248 KB · PNG")).not.toBeNull();
		expect(
			container
				.querySelector('[data-slot="image-picker-preview"]')
				?.getAttribute("data-shape"),
		).toBe("circle");
		fireEvent.click(screen.getByRole("button", { name: /^Remove/ }));
		expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:preview");
		expect(
			screen.getByRole("button", { name: /Click to browse/ }),
		).not.toBeNull();
	});

	it("shows a saved image from previewUrl", () => {
		render(<ImagePicker previewUrl="https://example.test/logo.png" />);
		expect(
			(screen.getByAltText("Chosen image preview") as HTMLImageElement)
				.src,
		).toBe("https://example.test/logo.png");
		expect(screen.getByText("Current image")).not.toBeNull();
	});
});

describe("DatePicker", () => {
	it("shows the placeholder, then the picked day in the medium format", async () => {
		const onValueChange = vi.fn();
		render(
			<DatePicker
				aria-label="Due"
				defaultValue={null}
				onValueChange={onValueChange}
			/>,
		);
		const trigger = screen.getByRole("button", { name: "Due" });
		expect(trigger.textContent).toBe("Pick a date");
		expect(trigger.hasAttribute("data-placeholder")).toBe(true);
		await act(async () => {
			fireEvent.click(trigger);
		});
		const today = new Date();
		const day = new Date(today.getFullYear(), today.getMonth(), 12);
		await act(async () => {
			fireEvent.click(dayButton(day));
		});
		expect(onValueChange).toHaveBeenCalledWith(day);
		expect(trigger.textContent).toBe(
			new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(
				day,
			),
		);
	});

	it("disables days before minDate", async () => {
		const min = new Date(2026, 11, 10);
		render(<DatePicker aria-label="Due" minDate={min} />);
		await act(async () => {
			fireEvent.click(screen.getByRole("button", { name: "Due" }));
		});
		expect(dayButton(new Date(2026, 11, 9)).hasAttribute("disabled")).toBe(
			true,
		);
		expect(dayButton(new Date(2026, 11, 11)).hasAttribute("disabled")).toBe(
			false,
		);
	});
});

describe("DatePicker with a locale", () => {
	it.each([
		{ locale: "fr", text: "12 déc. 2026", month: "décembre 2026" },
		{ locale: "fr-CA", text: "12 déc. 2026", month: "décembre 2026" },
		{ locale: "ja", text: "2026/12/12", month: "2026年12月" },
	])(
		"writes the day and its calendar in $locale",
		async ({ locale, text, month }) => {
			render(
				<DatePicker
					aria-label="Due"
					locale={locale}
					value={new Date(2026, 11, 12)}
				/>,
			);
			const trigger = screen.getByRole("button", { name: "Due" });
			expect(trigger.textContent).toBe(text);
			await act(async () => {
				fireEvent.click(trigger);
			});
			expect(screen.getByRole("grid", { name: month })).toBeTruthy();
		},
	);

	it("keeps an English calendar for a language it has no words for", async () => {
		render(
			<DatePicker
				aria-label="Due"
				locale="de"
				value={new Date(2026, 11, 12)}
			/>,
		);
		await act(async () => {
			fireEvent.click(screen.getByRole("button", { name: "Due" }));
		});
		expect(
			screen.getByRole("grid", { name: "December 2026" }),
		).toBeTruthy();
	});
});

describe("DateRangePicker", () => {
	it("writes a range as Dec 8 – Dec 12, 2026", () => {
		render(
			<DateRangePicker
				aria-label="Window"
				value={{
					from: new Date(2026, 11, 8),
					to: new Date(2026, 11, 12),
				}}
			/>,
		);
		const monthDay = new Intl.DateTimeFormat(undefined, {
			month: "short",
			day: "numeric",
		}).format(new Date(2026, 11, 8));
		const end = new Intl.DateTimeFormat(undefined, {
			dateStyle: "medium",
		}).format(new Date(2026, 11, 12));
		expect(screen.getByRole("button", { name: "Window" }).textContent).toBe(
			`${monthDay} – ${end}`,
		);
	});

	it("stays open for the second day", async () => {
		const onValueChange = vi.fn();
		render(
			<DateRangePicker
				aria-label="Window"
				defaultValue={{ from: new Date(2026, 11, 1) }}
				onValueChange={onValueChange}
			/>,
		);
		await act(async () => {
			fireEvent.click(screen.getByRole("button", { name: "Window" }));
		});
		await act(async () => {
			fireEvent.click(dayButton(new Date(2026, 11, 8)));
		});
		expect(dayButton(new Date(2026, 11, 12))).not.toBeNull();
		await act(async () => {
			fireEvent.click(dayButton(new Date(2026, 11, 12)));
		});
		const last = onValueChange.mock.calls.at(-1)?.[0];
		expect(last.to).toEqual(new Date(2026, 11, 12));
	});
});

describe("TimePicker", () => {
	it("commits a whole HH:mm time and keeps the clock addon", () => {
		const onValueChange = vi.fn();
		const { container } = render(
			<TimePicker aria-label="Start" onValueChange={onValueChange} />,
		);
		const input = screen.getByLabelText("Start") as HTMLInputElement;
		expect(input.type).toBe("time");
		fireEvent.change(input, { target: { value: "07:00" } });
		expect(onValueChange).toHaveBeenCalledWith("07:00");
		expect(
			container.querySelector('[data-slot="input-group-addon"] svg'),
		).not.toBeNull();
	});

	it("shows a time-zone Select only when given zones", () => {
		const { rerender } = render(<TimePicker aria-label="Start" />);
		expect(
			screen.queryByRole("combobox", { name: "Time zone" }),
		).toBeNull();
		rerender(
			<TimePicker
				aria-label="Start"
				timeZones={[
					{ value: "America/New_York", label: "New York (ET)" },
				]}
				timeZone="America/New_York"
			/>,
		);
		expect(
			screen.getByRole("combobox", { name: "Time zone" }).textContent,
		).toContain("New York (ET)");
	});
});

describe("DateTimePicker", () => {
	it("moves the time of the value when a time is typed", () => {
		const onValueChange = vi.fn();
		render(
			<DateTimePicker
				aria-label="When"
				defaultValue={new Date(2026, 11, 12, 9, 30)}
				onValueChange={onValueChange}
			/>,
		);
		const time = screen.getByLabelText("Time") as HTMLInputElement;
		expect(time.value).toBe("09:30");
		fireEvent.change(time, { target: { value: "07:00" } });
		expect(onValueChange).toHaveBeenCalledWith(
			new Date(2026, 11, 12, 7, 0),
		);
	});
});

describe("PasswordInput", () => {
	it("toggles between hidden and shown with a labelled button", () => {
		render(<PasswordInput aria-label="Password" defaultValue="secret" />);
		const input = screen.getByLabelText("Password") as HTMLInputElement;
		expect(input.type).toBe("password");
		fireEvent.click(screen.getByRole("button", { name: "Show password" }));
		expect(input.type).toBe("text");
		fireEvent.click(screen.getByRole("button", { name: "Hide password" }));
		expect(input.type).toBe("password");
	});
});

describe("SearchInput", () => {
	beforeEach(() => vi.useFakeTimers());
	afterEach(() => vi.useRealTimers());

	it("reports the query after the delay, and clearing at once", () => {
		const onValueChange = vi.fn();
		render(
			<SearchInput
				aria-label="Search"
				shortcut="⌘K"
				onValueChange={onValueChange}
			/>,
		);
		expect(screen.getByText("⌘K")).not.toBeNull();
		const input = screen.getByRole("searchbox", { name: "Search" });
		fireEvent.change(input, { target: { value: "ene" } });
		fireEvent.change(input, { target: { value: "energy" } });
		expect(onValueChange).not.toHaveBeenCalled();
		act(() => {
			vi.advanceTimersByTime(300);
		});
		expect(onValueChange).toHaveBeenCalledTimes(1);
		expect(onValueChange).toHaveBeenCalledWith("energy");
		expect(screen.queryByText("⌘K")).toBeNull();
		fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
		expect(onValueChange).toHaveBeenLastCalledWith("");
		expect((input as HTMLInputElement).value).toBe("");
	});

	it("clears on Escape without letting it reach a parent", () => {
		const parent = vi.fn();
		render(
			// biome-ignore lint/a11y/noStaticElementInteractions: test listener for propagation
			<div onKeyDown={parent}>
				<SearchInput aria-label="Search" defaultValue="energy" />
			</div>,
		);
		const input = screen.getByRole("searchbox", { name: "Search" });
		fireEvent.keyDown(input, { key: "Escape" });
		expect((input as HTMLInputElement).value).toBe("");
		expect(parent).not.toHaveBeenCalled();
	});

	it("steps through matches with Enter and Shift+Enter", () => {
		const next = vi.fn();
		const previous = vi.fn();
		render(
			<SearchInput
				aria-label="Find"
				defaultValue="energy"
				matches={{ current: 2, total: 14 }}
				onNextMatch={next}
				onPreviousMatch={previous}
			/>,
		);
		expect(screen.getByText("2 of 14")).not.toBeNull();
		const input = screen.getByRole("searchbox", { name: "Find" });
		fireEvent.keyDown(input, { key: "Enter" });
		fireEvent.keyDown(input, { key: "Enter", shiftKey: true });
		expect(next).toHaveBeenCalledTimes(1);
		expect(previous).toHaveBeenCalledTimes(1);
	});

	it("shows a Spinner while loading", () => {
		const { container } = render(
			<SearchInput aria-label="Search" loading />,
		);
		expect(
			container.querySelector('[data-slot="search-input-spinner"]'),
		).not.toBeNull();
	});
});

describe("Form picker wrappers", () => {
	beforeEach(() => {
		URL.createObjectURL = vi.fn(() => "blob:preview");
		URL.revokeObjectURL = vi.fn();
	});

	it("turns a refused image into the field's error", async () => {
		render(<LogoForm />);
		const well = screen.getByRole("button", { name: /Logo/ });
		await act(async () => {
			dropOn(well, [fileOf("logo.svg", "image/svg+xml")]);
		});
		expect(
			screen.getByText("Not an accepted image: logo.svg"),
		).not.toBeNull();
		expect(well.getAttribute("aria-invalid")).toBe("true");
	});

	it("labels the date trigger and stores the picked Date", async () => {
		const onSubmit = vi.fn();
		render(<DueForm onSubmit={onSubmit} />);
		expect(screen.getByRole("button", { name: /Due date/ })).not.toBeNull();
		await act(async () => {
			fireEvent.click(screen.getByRole("button", { name: "Save" }));
		});
		expect(onSubmit.mock.calls[0][0]).toEqual({
			due: new Date(2026, 11, 12),
		});
	});
});

describe("picker accessibility", () => {
	beforeEach(() => {
		URL.createObjectURL = vi.fn(() => "blob:preview");
		URL.revokeObjectURL = vi.fn();
	});

	it("moves focus to the well after Remove, in ImagePicker and FileDropzone", () => {
		const png = fileOf("a.png", "image/png");
		const { unmount } = render(<ImageHost file={png} />);
		const remove = screen.getByRole("button", { name: /Remove/ });
		remove.focus();
		fireEvent.click(remove);
		expect(document.activeElement?.textContent).toContain(
			"Click to browse or drop an image",
		);
		unmount();

		render(<Files />);
		fireEvent.click(screen.getByRole("button", { name: "Remove q.csv" }));
		expect(document.activeElement?.textContent).toContain(
			"Click to browse or drop a file",
		);
	});

	it("names the buttons with the label, their text, and the file", () => {
		render(
			<>
				<span id="logo-label">Logo</span>
				<ImagePicker
					aria-labelledby="logo-label"
					value={fileOf("a.png", "image/png")}
				/>
			</>,
		);
		expect(
			screen.getByRole("button", { name: "Logo Replace a.png" }),
		).not.toBeNull();
		expect(
			screen.getByRole("button", { name: "Logo Remove a.png" }),
		).not.toBeNull();
	});

	it("keeps a date field's value in its name or description", () => {
		render(
			<>
				<span id="due-label">Due date</span>
				<DatePicker
					aria-labelledby="due-label"
					value={new Date(2026, 11, 12)}
				/>
				<DatePicker aria-label="Start" />
			</>,
		);
		const medium = new Intl.DateTimeFormat(undefined, {
			dateStyle: "medium",
		}).format(new Date(2026, 11, 12));
		expect(
			screen.getByRole("button", { name: `Due date ${medium}` }),
		).not.toBeNull();
		expect(
			screen
				.getByRole("button", { name: "Start" })
				.getAttribute("aria-describedby"),
		).not.toBeNull();
		expect(screen.getByRole("button", { name: "Start" }).textContent).toBe(
			"Pick a date",
		);
	});

	it("writes a one-day range as one date", () => {
		const day = new Date(2026, 11, 12);
		render(
			<DateRangePicker
				aria-label="Window"
				value={{ from: day, to: day }}
			/>,
		);
		expect(screen.getByRole("button", { name: "Window" }).textContent).toBe(
			new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(
				day,
			),
		);
	});
});
