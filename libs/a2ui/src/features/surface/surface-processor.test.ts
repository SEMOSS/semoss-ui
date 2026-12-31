import { describe, expect, it, vi } from "vitest";
import { dashboardRequest, formRequest } from "./surface.fixtures";
import { createA2uiProcessor } from "./surface-processor";

const create = (
	value: unknown,
	options?: Parameters<typeof createA2uiProcessor>[2],
) => createA2uiProcessor(JSON.stringify(value), vi.fn(), options);

function surfaceWith(components: unknown[], dataModel?: unknown) {
	return {
		title: "Test",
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

describe("createA2uiProcessor", () => {
	it("keeps bound data isolated to each processor", () => {
		const first = create(formRequest);
		const second = create(formRequest);
		try {
			first.surface.dataModel.set("/notes", "Review tomorrow");
			expect(first.surface.dataModel.get("/notes")).toBe(
				"Review tomorrow",
			);
			expect(second.surface.dataModel.get("/notes")).toBe("");
		} finally {
			first.processor.dispose();
			second.processor.dispose();
		}
	});

	it("requires a button on forms and not on displays", () => {
		expect(() => create(dashboardRequest)).toThrow(
			"Include a labeled button",
		);
		const { processor, title } = create(dashboardRequest, {
			requireButton: false,
		});
		expect(title).toBe("Weekly Signups Overview");
		processor.dispose();
	});

	it("applies an ordered data update", () => {
		const { processor, surface } = create({
			...formRequest,
			messages: [
				...formRequest.messages,
				{
					version: "1.0",
					updateDataModel: {
						surfaceId: "task-choice",
						path: "/notes",
						value: "Updated",
					},
				},
			],
		});
		expect(surface.dataModel.get("/notes")).toBe("Updated");
		processor.dispose();
	});

	it("accepts creation followed by a complete component update", () => {
		const { components, ...createSurface } =
			formRequest.messages[0].createSurface;
		const { processor, surface } = create({
			title: "Example",
			messages: [
				{ version: "1.0", createSurface },
				{
					version: "1.0",
					updateComponents: { surfaceId: "task-choice", components },
				},
			],
		});
		expect(surface.componentsModel.size).toBe(components.length);
		processor.dispose();
	});

	it("rejects unreachable components", () => {
		expect(() =>
			create(
				surfaceWith([
					{ id: "root", component: "Column", children: ["a"] },
					{ id: "a", component: "Text", text: "x" },
					{ id: "orphan", component: "Text", text: "y" },
					{
						id: "go",
						component: "Button",
						child: "go_text",
						action: { event: { name: "send" } },
					},
					{ id: "go_text", component: "Text", text: "Send" },
				]),
				{ requireButton: false },
			),
		).toThrow(/reachable/);
	});

	it("rejects an obscured TextField so agents cannot ask for secrets", () => {
		expect(() =>
			create(
				surfaceWith(
					[
						{ id: "root", component: "Column", children: ["pw"] },
						{
							id: "pw",
							component: "TextField",
							label: "Password",
							variant: "obscured",
							value: { "@path": "/pw" },
						},
					],
					{ pw: "" },
				),
				{ requireButton: false },
			),
		).toThrow();
	});

	it("rejects a value that does not fit its input", () => {
		expect(() =>
			create(
				surfaceWith(
					[
						{ id: "root", component: "Column", children: ["s"] },
						{
							id: "s",
							component: "Slider",
							label: "Level",
							min: 0,
							max: 10,
							value: { "@path": "/level" },
						},
					],
					{ level: "high" },
				),
				{ requireButton: false },
			),
		).toThrow();
	});
});

describe("list templates", () => {
	const list = (items: unknown) =>
		surfaceWith(
			[
				{
					id: "root",
					component: "Column",
					children: { path: "/items", componentId: "row" },
				},
				{ id: "row", component: "Text", text: { "@path": "label" } },
			],
			{ items },
		);

	it("accepts a template over an array in the data model", () => {
		const { processor } = create(list([{ label: "a" }, { label: "b" }]), {
			requireButton: false,
		});
		processor.dispose();
	});

	it("rejects a template whose path is not an array", () => {
		expect(() => create(list("nope"), { requireButton: false })).toThrow(
			/must be an array/,
		);
	});

	it("rejects a template over too many items", () => {
		const items = Array.from({ length: 201 }, (_, index) => ({
			label: String(index),
		}));
		expect(() => create(list(items), { requireButton: false })).toThrow(
			/at most 200 items/,
		);
	});
});

describe("date-time inputs", () => {
	const input = (value: string, extra: Record<string, unknown> = {}) =>
		create(
			surfaceWith(
				[
					{
						id: "root",
						component: "DateTimeInput",
						label: "At",
						enableDate: true,
						enableTime: true,
						value: { "@path": "/at" },
						...extra,
					},
				],
				{ at: value },
			),
			{ requireButton: false },
		).processor.dispose();

	it("accepts ISO 8601 with seconds, a fraction and a zone", () => {
		expect(() => input("2026-12-27T09:30:00Z")).not.toThrow();
		expect(() => input("2026-12-27T09:30:15.250+05:30")).not.toThrow();
		expect(() => input("")).not.toThrow();
	});

	it("rejects what is not a date-time", () => {
		expect(() => input("27/12/2026 9am")).toThrow(/ISO 8601/);
		expect(() => input("2026-02-30T09:30")).toThrow(/ISO 8601/);
	});

	it("checks min and max as dates, times or date-times", () => {
		expect(() =>
			input("", { min: "2026-01-01", max: "2027-12-31T23:59" }),
		).not.toThrow();
		expect(() => input("", { min: "nonsense" })).toThrow(/min must be/);
	});
});
