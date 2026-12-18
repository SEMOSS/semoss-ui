import { A2uiSurface } from "@a2ui/react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createElement } from "react";
import { expect, it, vi } from "vitest";
import { a2uiDashboardRequest, a2uiRequest } from "./a2ui.fixtures";
import {
	A2UI_CATALOG_ID,
	A2UI_LEGACY_CATALOG_ID,
	createA2uiProcessor,
} from "./a2ui-catalog";

it("loads protocol messages and keeps bound data isolated to the tool call", () => {
	const first = createA2uiProcessor(JSON.stringify(a2uiRequest), vi.fn());
	const second = createA2uiProcessor(JSON.stringify(a2uiRequest), vi.fn());
	try {
		const surface = first.processor.getSurface("task-choice");
		surface?.dataModel.set("/notes", "Review tomorrow");
		expect(surface?.dataModel.get("/notes")).toBe("Review tomorrow");
		expect(
			second.processor.getSurface("task-choice")?.dataModel.get("/notes"),
		).toBe("");
	} finally {
		first.processor.dispose();
		second.processor.dispose();
	}
});

it("accepts both canonical and legacy catalog ids", () => {
	const canonical = createA2uiProcessor(JSON.stringify(a2uiRequest), vi.fn());
	const legacy = createA2uiProcessor(
		JSON.stringify({
			...a2uiRequest,
			messages: [
				{
					version: "1.0",
					createSurface: {
						...a2uiRequest.messages[0].createSurface,
						catalogId: A2UI_LEGACY_CATALOG_ID,
					},
				},
			],
		}),
		vi.fn(),
	);
	try {
		expect(canonical.processor.getSurface("task-choice")).toBeDefined();
		expect(legacy.processor.getSurface("task-choice")).toBeDefined();
	} finally {
		canonical.processor.dispose();
		legacy.processor.dispose();
	}
});

it("allows buttonless dashboards when requireButton is false and rejects them when true", () => {
	expect(() =>
		createA2uiProcessor(JSON.stringify(a2uiDashboardRequest), vi.fn()),
	).toThrow("Include a labeled button");

	const { processor, title } = createA2uiProcessor(
		JSON.stringify(a2uiDashboardRequest),
		vi.fn(),
		{ requireButton: false },
	);
	try {
		expect(title).toBe("Weekly Signups Overview");
		expect(processor.getSurface("weekly-signups")).toBeDefined();
	} finally {
		processor.dispose();
	}
});

it("normalizes numeric heading levels and optionNames in model comparisons", () => {
	const { processor } = createA2uiProcessor(
		JSON.stringify({
			title: "Comparison",
			messages: [
				{
					version: "1.0",
					createSurface: {
						surfaceId: "comparison",
						catalogId: A2UI_CATALOG_ID,
						components: [
							{
								id: "root",
								component: "Column",
								children: ["heading", "matrix"],
							},
							{
								id: "heading",
								component: "Heading",
								text: "Comparison",
								level: 2,
							},
							{
								id: "matrix",
								component: "ComparisonTable",
								optionNames: ["Spreadsheet", "Database"],
								rows: [
									{
										feature: "Editing",
										values: ["Shared", "Controlled"],
									},
								],
							},
						],
					},
				},
			],
		}),
		vi.fn(),
		{ requireButton: false },
	);
	try {
		const components = processor.getSurface("comparison")?.componentsModel;
		expect(components?.get("heading")?.properties.level).toBe("h2");
		expect(components?.get("matrix")?.properties.options).toEqual([
			"Spreadsheet",
			"Database",
		]);
	} finally {
		processor.dispose();
	}
});

it("applies an ordered data update", () => {
	const { processor } = createA2uiProcessor(
		JSON.stringify({
			...a2uiRequest,
			messages: [
				...a2uiRequest.messages,
				{
					version: "1.0",
					updateDataModel: {
						surfaceId: "task-choice",
						path: "/notes",
						value: "Updated",
					},
				},
			],
		}),
		vi.fn(),
	);
	try {
		expect(
			processor.getSurface("task-choice")?.dataModel.get("/notes"),
		).toBe("Updated");
	} finally {
		processor.dispose();
	}
});

it("accepts creation followed by a complete component update in the same batch", () => {
	const { components, ...createSurface } =
		a2uiRequest.messages[0].createSurface;
	const { processor } = createA2uiProcessor(
		JSON.stringify({
			title: "Example",
			messages: [
				{ version: "1.0", createSurface },
				{
					version: "1.0",
					updateComponents: {
						surfaceId: createSurface.surfaceId,
						components,
					},
				},
			],
		}),
		vi.fn(),
	);
	try {
		expect(
			processor
				.getSurface(createSurface.surfaceId)
				?.componentsModel.get("notes")?.type,
		).toBe("TextField");
	} finally {
		processor.dispose();
	}
});

it.each([
	[
		"custom catalog",
		{
			...a2uiRequest.messages[0].createSurface,
			catalogId: "https://example.com/custom.json",
		},
	],
	[
		"unregistered component",
		{
			...a2uiRequest.messages[0].createSurface,
			components: [
				{
					id: "root",
					component: "Image",
					url: "https://example.com/image",
				},
			],
		},
	],
	[
		"cycle",
		{
			...a2uiRequest.messages[0].createSurface,
			components: [
				{ id: "root", component: "Column", children: ["root"] },
			],
		},
	],
	[
		"missing child",
		{
			...a2uiRequest.messages[0].createSurface,
			components: [
				{ id: "root", component: "Column", children: ["missing"] },
			],
		},
	],
	[
		"orphan component",
		{
			...a2uiRequest.messages[0].createSurface,
			components: [
				...a2uiRequest.messages[0].createSurface.components,
				{ id: "orphan", component: "Text", text: "Unreachable" },
			],
		},
	],
	[
		"function",
		{
			...a2uiRequest.messages[0].createSurface,
			components: [
				{
					id: "root",
					component: "Text",
					text: { "@call": "@eval", args: {} },
				},
			],
		},
	],
])("rejects an unsafe or invalid %s", (_name, createSurface) => {
	expect(() =>
		createA2uiProcessor(
			JSON.stringify({
				title: "Example",
				messages: [{ version: "1.0", createSurface }],
			}),
			vi.fn(),
		),
	).toThrow();
});

it("reads messages handed over as JSON text and oversized payloads are rejected", () => {
	const { processor } = createA2uiProcessor(
		JSON.stringify({
			...a2uiRequest,
			messages: JSON.stringify(a2uiRequest.messages),
		}),
		vi.fn(),
	);
	try {
		expect(processor.getSurface("task-choice")?.catalog.id).toBe(
			A2UI_CATALOG_ID,
		);
	} finally {
		processor.dispose();
	}

	expect(() =>
		createA2uiProcessor(
			JSON.stringify({ ...a2uiRequest, title: "x".repeat(65_537) }),
			vi.fn(),
		),
	).toThrow("64 KiB");
});

it("normalizes LLM shorthands for ChoicePicker options, dataModel defaults, and Button action strings", async () => {
	const onAction = vi.fn();
	const shorthandRequest = {
		title: "Daily triage",
		messages: [
			{
				version: "1.0",
				createSurface: {
					surfaceId: "triage",
					catalogId: "urn:semoss:a2ui:1",
					components: [
						{
							id: "root",
							component: "Column",
							children: [
								"itemPicker",
								"actionPicker",
								"notesField",
								"submitBtn",
							],
						},
						{
							id: "itemPicker",
							component: "ChoicePicker",
							label: "Item",
							options: ["Thread A", "Meeting B"],
							value: { "@path": "/item" },
						},
						{
							id: "actionPicker",
							component: "ChoicePicker",
							label: "Action",
							options: ["Draft reply", "Summarize", "Skip"],
							value: { "@path": "/action" },
						},
						{
							id: "notesField",
							component: "TextField",
							label: "Notes",
							value: { "@path": "/notes" },
						},
						{
							id: "submitBtn",
							component: "Button",
							label: "Submit triage",
							variant: "primary",
							action: { event: "submit" },
						},
					],
				},
			},
			{
				version: "1.0",
				updateDataModel: {
					surfaceId: "triage",
					value: { action: "", item: "", notes: "" },
				},
			},
		],
	};

	const { processor } = createA2uiProcessor(
		JSON.stringify(shorthandRequest),
		onAction,
	);
	try {
		const surface = processor.getSurface("triage");
		expect.assert(surface);
		expect(surface?.dataModel.get("/item")).toEqual([]);
		expect(surface?.dataModel.get("/action")).toEqual([]);

		surface?.dataModel.set("/item", ["Thread A"]);
		surface?.dataModel.set("/action", ["Summarize"]);
		surface?.dataModel.set("/notes", "Follow up tomorrow");

		const button = surface?.componentsModel.get("submitBtn");
		expect(button?.properties.action).toMatchObject({
			event: {
				name: "submit",
				context: {
					item: { "@path": "/item" },
					action: { "@path": "/action" },
					notes: { "@path": "/notes" },
				},
			},
		});

		render(createElement(A2uiSurface, { surface }));
		fireEvent.click(
			await screen.findByRole("button", { name: "Submit triage" }),
		);
		await waitFor(() =>
			expect(onAction).toHaveBeenCalledWith(
				expect.objectContaining({
					name: "submit",
					surfaceId: "triage",
					context: {
						item: ["Thread A"],
						action: ["Summarize"],
						notes: "Follow up tomorrow",
					},
				}),
			),
		);
	} finally {
		processor.dispose();
	}
});

it("gives a concise component id validation error without union branch noise", () => {
	const missingIds = {
		title: "Missing IDs",
		messages: [
			{
				version: "1.0",
				createSurface: {
					surfaceId: "broken",
					catalogId: "urn:semoss:a2ui:1",
					components: [
						{ id: "root", component: "Column", children: ["t1"] },
						{ component: "Text", text: "Hello" },
					],
				},
			},
		],
	};
	let errMsg = "";
	try {
		createA2uiProcessor(JSON.stringify(missingIds), vi.fn(), {
			requireButton: false,
		});
	} catch (error) {
		errMsg = error instanceof Error ? error.message : String(error);
	}
	expect(errMsg).toContain("components.1.id");
	expect(errMsg).not.toContain("Unrecognized key");
});
