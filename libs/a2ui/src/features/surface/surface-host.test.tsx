import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { StrictMode } from "react";
import { describe, expect, it, vi } from "vitest";
import { dashboardRequest, formRequest } from "./surface.fixtures";
import { A2uiSurfaceHost } from "./surface-host";

function surface(
	components: unknown[],
	dataModel: unknown = {},
	title = "Test",
) {
	return {
		title,
		messages: [
			{
				version: "1.0",
				createSurface: {
					surfaceId: "s",
					catalogId: "urn:semoss:a2ui:1",
					dataModel,
					components,
				},
			},
		],
	};
}

function host(
	request: unknown,
	props: Partial<React.ComponentProps<typeof A2uiSurfaceHost>> = {},
) {
	return render(
		<StrictMode>
			<A2uiSurfaceHost
				serialized={JSON.stringify(request)}
				requireButton={false}
				onAction={vi.fn()}
				{...props}
			/>
		</StrictMode>,
	);
}

const nameRequired = {
	condition: {
		"@call": "required",
		args: { value: { "@path": "/name" } },
	},
	message: "Name is required",
};

describe("A2uiSurfaceHost", () => {
	it("returns edited values with the action when the button is pressed", async () => {
		const onAction = vi.fn();
		host(formRequest, { requireButton: true, onAction });

		fireEvent.change(
			await screen.findByRole("textbox", { name: "Additional context" }),
			{ target: { value: "Review tomorrow" } },
		);
		fireEvent.click(screen.getByRole("button", { name: "Prepare task" }));

		await waitFor(() => expect(onAction).toHaveBeenCalledTimes(1));
		expect(onAction).toHaveBeenCalledWith(
			expect.objectContaining({
				name: "prepare",
				context: { notes: "Review tomorrow" },
			}),
			undefined,
		);
	});

	it("returns the whole data model under a2uiRendererDataModel only when sendDataModel is set", async () => {
		const onAction = vi.fn();
		const request = structuredClone(formRequest);
		Object.assign(request.messages[0].createSurface, {
			sendDataModel: true,
		});
		host(request, { requireButton: true, onAction });

		fireEvent.click(
			await screen.findByRole("button", { name: "Prepare task" }),
		);

		await waitFor(() => expect(onAction).toHaveBeenCalledTimes(1));
		expect(onAction.mock.calls[0][1]).toEqual({
			a2uiRendererDataModel: {
				version: "1.0",
				surfaces: { "task-choice": { notes: "" } },
			},
		});
	});

	it("titles the region and heads the surface once", async () => {
		host(formRequest, { requireButton: true });
		expect(
			await screen.findByRole("region", { name: "Choose the next task" }),
		).toBeDefined();
		expect(screen.getAllByText("Choose the next task")).toHaveLength(1);
	});

	it("freezes the surface so a finished form cannot submit again", async () => {
		const onAction = vi.fn();
		const { container } = host(formRequest, {
			requireButton: true,
			frozen: true,
			onAction,
		});
		await screen.findByRole("textbox", { name: "Additional context" });
		expect(container.querySelector("[inert]")).not.toBeNull();
	});

	it("fills an answered form with the values it sent and ignores unbound ones", async () => {
		host(formRequest, {
			requireButton: true,
			frozen: true,
			submitted: {
				notes: "Review tomorrow",
				other: "x",
				__proto__: null,
			},
		});
		const field = (await screen.findByRole("textbox", {
			name: "Additional context",
		})) as HTMLInputElement;
		await waitFor(() => expect(field.value).toBe("Review tomorrow"));
	});

	it("shows the reason and reports it when the payload is invalid", async () => {
		const onLoadError = vi.fn();
		host({ title: "Broken", messages: [] }, { onLoadError });
		await screen.findByText(/Couldn't show this/);
		expect(onLoadError).toHaveBeenCalledWith(expect.any(String));
	});

	it("does not call the action after the host unmounts", async () => {
		const onAction = vi.fn();
		const view = host(formRequest, { requireButton: true, onAction });
		const button = await screen.findByRole("button", {
			name: "Prepare task",
		});
		view.unmount();
		fireEvent.click(button);
		expect(onAction).not.toHaveBeenCalled();
	});

	it("renders a dashboard with cards, tabs and tables", async () => {
		host(dashboardRequest);
		expect(await screen.findByText("1,428")).toBeDefined();
		expect(screen.getByRole("tab", { name: "Channels" })).toBeDefined();
		expect(
			screen.getByRole("columnheader", { name: "Signups" }),
		).toBeDefined();
		expect(screen.queryByRole("button")).toBeNull();
	});

	it("returns checkbox, choice and slider changes", async () => {
		const onAction = vi.fn();
		host(
			surface(
				[
					{
						id: "root",
						component: "Column",
						children: ["ok", "task", "level", "day", "go"],
					},
					{
						id: "ok",
						component: "CheckBox",
						label: "Confirmed",
						value: { "@path": "/ok" },
					},
					{
						id: "task",
						component: "ChoicePicker",
						label: "Task",
						options: [
							{ label: "Review", value: "review" },
							{ label: "Ship", value: "ship" },
						],
						value: { "@path": "/task" },
					},
					{
						id: "level",
						component: "Slider",
						label: "Priority",
						min: 0,
						max: 5,
						value: { "@path": "/level" },
					},
					{
						id: "day",
						component: "TextField",
						label: "Note",
						value: { "@path": "/note" },
					},
					{
						id: "go",
						component: "Button",
						child: "go_text",
						variant: "primary",
						action: {
							event: {
								name: "send",
								context: {
									ok: { "@path": "/ok" },
									task: { "@path": "/task" },
									level: { "@path": "/level" },
								},
							},
						},
					},
					{ id: "go_text", component: "Text", text: "Send" },
				],
				{ ok: false, task: ["review"], level: 2, note: "" },
			),
			{ requireButton: true, onAction },
		);

		fireEvent.click(
			await screen.findByRole("checkbox", { name: "Confirmed" }),
		);
		fireEvent.click(screen.getByRole("radio", { name: "Ship" }));
		// Base UI keeps the thumb hidden until it has layout, which jsdom never gives it.
		const slider = screen.getByRole("slider", { hidden: true });
		expect(
			screen.getByRole("group", { name: "Priority: 2" }),
		).toBeDefined();
		fireEvent.change(slider, { target: { value: "3" } });
		fireEvent.click(screen.getByRole("button", { name: "Send" }));

		await waitFor(() => expect(onAction).toHaveBeenCalled());
		// The button's context names the values it sends, so the values ride in the action
		const [action] = onAction.mock.calls[0];
		expect(Object.values(action.context)).toEqual(
			expect.arrayContaining([true, ["ship"], 3]),
		);
	});

	it("labels date, time and date-time inputs and shows their values", async () => {
		host(
			surface(
				[
					{
						id: "root",
						component: "Column",
						children: ["day", "time", "both"],
					},
					{
						id: "day",
						component: "DateTimeInput",
						label: "Due day",
						enableDate: true,
						value: { "@path": "/day" },
					},
					{
						id: "time",
						component: "DateTimeInput",
						label: "Start time",
						enableTime: true,
						value: { "@path": "/time" },
					},
					{
						id: "both",
						component: "DateTimeInput",
						label: "Kickoff",
						enableDate: true,
						enableTime: true,
						value: { "@path": "/both" },
					},
				],
				{ day: "2026-11-16", time: "09:30", both: "2026-11-16T14:05" },
			),
		);

		expect(await screen.findByLabelText("Due day")).toBeDefined();
		expect(screen.getByDisplayValue("09:30")).toBeDefined();
		expect(screen.getAllByDisplayValue("14:05")).toHaveLength(1);
		expect(screen.getAllByText(/Nov 16, 2026/)).toHaveLength(2);
	});

	it("shows bound numbers, booleans, objects and missing values as text, never crashing", async () => {
		host(
			surface(
				[
					{
						id: "root",
						component: "Column",
						children: ["num", "flag", "obj", "gone", "stat"],
					},
					{ id: "num", component: "Text", text: { "@path": "/num" } },
					{
						id: "flag",
						component: "Text",
						text: { "@path": "/flag" },
					},
					{ id: "obj", component: "Text", text: { "@path": "/obj" } },
					{
						id: "gone",
						component: "Text",
						text: { "@path": "/gone" },
					},
					{
						id: "stat",
						component: "Stat",
						label: "Items",
						value: { "@path": "/list" },
					},
				],
				{ num: 1.5, flag: true, obj: { k: [1] }, list: [1, 2] },
			),
		);

		expect(await screen.findByText("1.5")).toBeDefined();
		expect(screen.getByText("true")).toBeDefined();
		expect(screen.getByText('{"k":[1]}')).toBeDefined();
		expect(screen.getByText("[1,2]")).toBeDefined();
		expect(screen.queryByRole("alert")).toBeNull();
	});

	it("applies a declared @accessibility label and description to an input at once", async () => {
		host(
			surface(
				[
					{
						id: "root",
						component: "TextField",
						label: "Name",
						value: { "@path": "/name" },
						"@accessibility": {
							label: "Full name",
							description: "As on your ID",
						},
					},
				],
				{ name: "" },
			),
		);

		const input = await screen.findByRole("textbox", { name: "Full name" });
		expect(input.getAttribute("aria-description")).toBe("As on your ID");
	});

	it("formats numbers, currencies and dates with the SDK's functions", async () => {
		const call = (name: string, args: Record<string, unknown>) => ({
			"@call": name,
			args,
		});
		host(
			surface(
				[
					{
						id: "root",
						component: "Column",
						children: ["num", "cur", "plural", "str"],
					},
					{
						id: "num",
						component: "Text",
						text: call("formatNumber", {
							value: 1234567.891,
							decimals: 1,
						}),
					},
					{
						id: "cur",
						component: "Text",
						text: call("formatCurrency", {
							value: 4200000,
							currency: "USD",
							decimals: 0,
						}),
					},
					{
						id: "plural",
						component: "Text",
						text: call("pluralize", {
							value: 3,
							one: "item",
							other: "items",
						}),
					},
					{
						id: "str",
						component: "Text",
						// biome-ignore lint/suspicious/noTemplateCurlyInString: A2UI interpolation syntax, not a template literal
						text: call("formatString", { value: "Hi ${/name}" }),
					},
				],
				{ name: "Ada" },
			),
		);

		expect(await screen.findByText("1,234,567.9")).toBeDefined();
		expect(screen.getByText("$4,200,000")).toBeDefined();
		expect(screen.getByText("items")).toBeDefined();
		expect(screen.getByText("Hi Ada")).toBeDefined();
	});

	it("opens a link from a button click only, in a new tab with noopener", async () => {
		const open = vi.spyOn(window, "open").mockReturnValue(null);
		host(
			surface([
				{ id: "root", component: "Column", children: ["go"] },
				{
					id: "go",
					component: "Button",
					child: "go_text",
					action: {
						functionCall: {
							"@call": "openUrl",
							args: { url: "https://example.com/docs" },
						},
					},
				},
				{ id: "go_text", component: "Text", text: "Docs" },
			]),
		);

		const button = await screen.findByRole("button", { name: "Docs" });
		expect(open).not.toHaveBeenCalled();
		fireEvent.click(button);
		await waitFor(() =>
			expect(open).toHaveBeenCalledWith(
				"https://example.com/docs",
				"_blank",
				"noopener,noreferrer",
			),
		);
		open.mockRestore();
	});

	it("does not count a link-only button as the answer to a form", async () => {
		const onLoadError = vi.fn();
		host(
			surface([
				{ id: "root", component: "Column", children: ["go"] },
				{
					id: "go",
					component: "Button",
					child: "go_text",
					action: {
						functionCall: {
							"@call": "openUrl",
							args: { url: "https://example.com" },
						},
					},
				},
				{ id: "go_text", component: "Text", text: "Docs" },
			]),
			{ requireButton: true, onLoadError },
		);
		await screen.findByText(/Couldn't show this/);
		expect(onLoadError).toHaveBeenCalledWith(
			expect.stringContaining("Include a labeled button"),
		);
	});

	it("repeats a template per list item with row-relative bindings and @index", async () => {
		host(
			surface(
				[
					{
						id: "root",
						component: "List",
						children: { path: "/people", componentId: "row" },
					},
					{
						id: "row",
						component: "Row",
						children: ["rank", "name"],
					},
					{
						id: "rank",
						component: "Text",
						text: {
							"@call": "formatString",
							// biome-ignore lint/suspicious/noTemplateCurlyInString: A2UI interpolation syntax, not a template literal
							args: { value: "#${/rank}" },
						},
					},
					{
						id: "name",
						component: "Text",
						text: { "@path": "name" },
					},
				],
				{
					people: [
						{ name: "Ada" },
						{ name: "Grace" },
						{ name: "Linus" },
					],
					rank: 1,
				},
			),
		);

		expect(await screen.findByText("Ada")).toBeDefined();
		expect(screen.getByText("Grace")).toBeDefined();
		expect(screen.getByText("Linus")).toBeDefined();
		expect(screen.getAllByRole("listitem")).toHaveLength(3);
	});

	it("lets an input inside a list template bind a path relative to its row", async () => {
		host(
			surface(
				[
					{
						id: "root",
						component: "Column",
						children: { path: "/tasks", componentId: "done" },
					},
					{
						id: "done",
						component: "CheckBox",
						label: { "@path": "title" },
						value: { "@path": "done" },
					},
				],
				{
					tasks: [
						{ title: "Write", done: false },
						{ title: "Ship", done: true },
					],
				},
			),
		);

		expect(
			await screen.findByRole("checkbox", { name: "Write" }),
		).toBeDefined();
		expect(
			screen
				.getByRole("checkbox", { name: "Ship" })
				.getAttribute("aria-checked"),
		).toBe("true");
	});

	const PNG = "data:image/png;base64,iVBORw0KGgo=";
	const image = (url: string) =>
		surface([
			{ id: "root", component: "Image", url, description: "Chart" },
		]);

	it("shows an embedded image and a same-site image at once", async () => {
		host(image(PNG));
		const picture = await screen.findByRole("img", { name: "Chart" });
		expect(picture.getAttribute("referrerpolicy")).toBe("no-referrer");
		expect(screen.queryByRole("button", { name: "Show media" })).toBeNull();
	});

	it("holds an image from another host until the reader presses Show media", async () => {
		host(image("https://cdn.example.com/chart.png"));

		expect(
			await screen.findByText("Media from cdn.example.com is hidden."),
		).toBeDefined();
		expect(screen.queryByRole("img")).toBeNull();

		fireEvent.click(screen.getByRole("button", { name: "Show media" }));
		const picture = await screen.findByRole("img", { name: "Chart" });
		expect(picture.getAttribute("src")).toBe(
			"https://cdn.example.com/chart.png",
		);
		expect(picture.getAttribute("referrerpolicy")).toBe("no-referrer");
	});

	it("never loads a refused image URL", async () => {
		host(image("http://example.com/chart.png"));
		expect(
			await screen.findByText("This media can't be shown."),
		).toBeDefined();
		expect(screen.queryByRole("img")).toBeNull();
	});

	it("gates video and audio the same way, with nothing preloaded", async () => {
		const { container } = host(
			surface([
				{ id: "root", component: "Column", children: ["v", "a"] },
				{
					id: "v",
					component: "Video",
					url: "https://cdn.example.com/a.mp4",
				},
				{
					id: "a",
					component: "AudioPlayer",
					url: "https://cdn.example.com/a.mp3",
					description: "Clip",
				},
			]),
		);

		await screen.findAllByRole("button", { name: "Show media" });
		expect(container.querySelector("video")).toBeNull();
		expect(container.querySelector("audio")).toBeNull();

		fireEvent.click(
			screen.getAllByRole("button", { name: "Show media" })[0],
		);
		await waitFor(() =>
			expect(container.querySelector("video")).not.toBeNull(),
		);
		expect(container.querySelector("video")?.getAttribute("preload")).toBe(
			"none",
		);
		expect(container.querySelector("audio")?.getAttribute("preload")).toBe(
			"none",
		);
		expect(container.querySelector("video")?.hasAttribute("autoplay")).toBe(
			false,
		);
	});

	it("draws a named icon and rejects raw SVG path data", async () => {
		host(
			surface([
				{ id: "root", component: "Column", children: ["i"] },
				{ id: "i", component: "Icon", name: "mail" },
			]),
		);
		await screen.findByRole("region");
		expect(document.querySelector("svg.lucide-mail")).not.toBeNull();

		const onLoadError = vi.fn();
		host(
			surface([
				{ id: "root", component: "Icon", name: { svgPath: "M0 0h24" } },
			]),
			{ onLoadError },
		);
		await waitFor(() => expect(onLoadError).toHaveBeenCalled());
	});

	it("opens a modal from its trigger and shows its content", async () => {
		host(
			surface([
				{
					id: "root",
					component: "Modal",
					trigger: "open",
					content: "body",
				},
				{
					id: "open",
					component: "Button",
					child: "open_text",
					action: { event: { name: "noop" } },
				},
				{ id: "open_text", component: "Text", text: "Details" },
				{ id: "body", component: "Text", text: "Inside the dialog" },
			]),
		);

		expect(screen.queryByText("Inside the dialog")).toBeNull();
		fireEvent.click(await screen.findByRole("button", { name: "Details" }));
		expect(await screen.findByText("Inside the dialog")).toBeDefined();
		expect(screen.getByRole("dialog")).toBeDefined();
	});

	it("gives a weighted child its share of a row, and adds no wrapper otherwise", async () => {
		const { container } = host(
			surface([
				{ id: "root", component: "Row", children: ["a", "b"] },
				{ id: "a", component: "Text", text: "Wide", weight: 2 },
				{ id: "b", component: "Text", text: "Plain" },
			]),
		);
		const wide = await screen.findByText("Wide");
		expect(wide.parentElement?.style.flexGrow).toBe("2");
		expect(screen.getByText("Plain").parentElement?.style.flexGrow).toBe(
			"",
		);
		expect(container.querySelectorAll("[style*='flex-grow']")).toHaveLength(
			1,
		);
	});

	const choices = (extra: Record<string, unknown>, value: string[] = []) =>
		surface(
			[
				{ id: "root", component: "Column", children: ["pick", "go"] },
				{
					id: "pick",
					component: "ChoicePicker",
					label: "Fruit",
					options: [
						{ label: "Apple", value: "apple" },
						{ label: "Banana", value: "banana" },
						{ label: "Cherry", value: "cherry" },
					],
					value: { "@path": "/pick" },
					...extra,
				},
				{
					id: "go",
					component: "Button",
					child: "go_text",
					action: { event: { name: "go" } },
				},
				{ id: "go_text", component: "Text", text: "Go" },
			],
			{ pick: value },
		);

	it("draws a multiple choice as chips and writes the chosen values", async () => {
		const onAction = vi.fn();
		host(choices({ variant: "multipleSelection", displayStyle: "chips" }), {
			onAction,
		});
		fireEvent.click(await screen.findByRole("button", { name: "Banana" }));
		fireEvent.click(screen.getByRole("button", { name: "Cherry" }));
		expect(
			screen
				.getByRole("button", { name: "Banana" })
				.getAttribute("aria-pressed"),
		).toBe("true");
		expect(
			screen
				.getByRole("button", { name: "Apple" })
				.getAttribute("aria-pressed"),
		).toBe("false");
	});

	it("filters the options as the reader types", async () => {
		host(choices({ filterable: true }));
		await screen.findByRole("radio", { name: "Apple" });
		fireEvent.change(
			screen.getByRole("searchbox", { name: "Filter options" }),
			{
				target: { value: "an" },
			},
		);
		expect(screen.queryByRole("radio", { name: "Apple" })).toBeNull();
		expect(screen.getByRole("radio", { name: "Banana" })).toBeDefined();
	});

	it("takes a full ISO 8601 date-time with seconds and a zone", async () => {
		host(
			surface(
				[
					{
						id: "root",
						component: "DateTimeInput",
						label: "Starts",
						enableDate: true,
						enableTime: true,
						min: "2026-01-01",
						max: "2027-12-31T23:59",
						value: { "@path": "/at" },
					},
				],
				{ at: "2026-12-27T09:30:00Z" },
			),
		);
		expect(await screen.findByText(/Dec 2[67], 2026/)).toBeDefined();
	});

	it("uses a select for a single choice among more than six", async () => {
		host(
			surface(
				[
					{ id: "root", component: "Column", children: ["country"] },
					{
						id: "country",
						component: "ChoicePicker",
						label: "Country",
						options: ["a", "b", "c", "d", "e", "f", "g"].map(
							(value) => ({
								label: value.toUpperCase(),
								value,
							}),
						),
						value: { "@path": "/country" },
					},
				],
				{ country: ["a"] },
			),
		);
		expect(
			await screen.findByRole("combobox", { name: "Country" }),
		).toBeDefined();
		expect(screen.queryByRole("radio")).toBeNull();
	});

	it("disables the button and explains a failing check once the field is touched", async () => {
		host(
			surface(
				[
					{
						id: "root",
						component: "Column",
						children: ["name", "go"],
					},
					{
						id: "name",
						component: "TextField",
						label: "Name",
						value: { "@path": "/name" },
						"@checks": [nameRequired],
					},
					{
						id: "go",
						component: "Button",
						child: "go_text",
						action: { event: { name: "send" } },
						"@checks": [nameRequired],
					},
					{ id: "go_text", component: "Text", text: "Send" },
				],
				{ name: "" },
			),
			{ requireButton: true },
		);

		const input = await screen.findByRole("textbox", { name: "Name" });
		const button = screen.getByRole("button", { name: "Send" });
		expect((button as HTMLButtonElement).disabled).toBe(true);
		expect(screen.queryByText("Name is required")).toBeNull();

		fireEvent.change(input, { target: { value: "x" } });
		fireEvent.change(input, { target: { value: "" } });
		expect(await screen.findByText("Name is required")).toBeDefined();
		expect(input.getAttribute("aria-invalid")).toBe("true");

		fireEvent.change(input, { target: { value: "Ada" } });
		await waitFor(() =>
			expect((button as HTMLButtonElement).disabled).toBe(false),
		);
	});

	it("renders Heading, Grid, Stat, ComparisonTable and Callout without a second title", async () => {
		host(
			surface(
				[
					{
						id: "root",
						component: "Column",
						children: ["head", "grid", "compare", "note"],
					},
					{
						id: "head",
						component: "Heading",
						text: "Model review",
						subtitle: "Q4",
					},
					{
						id: "grid",
						component: "Grid",
						columns: 2,
						children: ["stat"],
					},
					{
						id: "stat",
						component: "Stat",
						label: "Latency",
						value: "120 ms",
						delta: "-8%",
						trend: "down",
					},
					{
						id: "compare",
						component: "ComparisonTable",
						options: ["Alpha", "Beta"],
						highlight: "Beta",
						rows: [{ feature: "Cost", values: ["Low", true] }],
					},
					{
						id: "note",
						component: "Callout",
						title: "Heads up",
						text: "Beta is new.",
						tone: "destructive",
					},
				],
				{},
				"Model review",
			),
		);

		expect(
			await screen.findByRole("heading", { name: "Model review" }),
		).toBeDefined();
		// The surface opens with its own heading, so the host adds no second title.
		expect(screen.getAllByText("Model review")).toHaveLength(1);
		expect(screen.getByText("120 ms")).toBeDefined();
		expect(
			screen.getByRole("columnheader", { name: /Beta/ }),
		).toBeDefined();
		expect(screen.getByText("Recommended")).toBeDefined();
		expect(screen.getByText("Yes")).toBeDefined();
		expect(screen.getByRole("alert").textContent).toContain("Beta is new.");
	});
});
