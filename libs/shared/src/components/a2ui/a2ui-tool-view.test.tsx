import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { StrictMode } from "react";
import { beforeAll, expect, it, vi } from "vitest";
import type { ToolViewProps } from "../tool-view/tool-view.types";
import { a2uiDashboardRequest, a2uiRequest } from "./a2ui.fixtures";
import { A2uiToolView } from "./a2ui-tool-view";

vi.mock("@semoss/i18n", () => ({
	useTranslation: () => ({
		t: (
			_key: string,
			options?: { defaultValue?: string; error?: string },
		) => options?.defaultValue ?? _key,
	}),
}));

beforeAll(() => {
	if (typeof globalThis.ResizeObserver === "undefined") {
		globalThis.ResizeObserver = class {
			observe() {}
			unobserve() {}
			disconnect() {}
		};
	}
	if (typeof Element !== "undefined" && !Element.prototype.scrollIntoView) {
		Element.prototype.scrollIntoView = () => {};
	}
});

it("renders real SDK bindings with labeled SEMOSS controls and returns edited values", async () => {
	const onRespond = vi.fn().mockResolvedValue(undefined);
	const onApprove = vi.fn();
	render(
		<StrictMode>
			<A2uiToolView
				call={{
					id: "ui",
					functionName: "ShowUI",
					arguments: a2uiRequest,
					status: "pending",
				}}
				mode="approval"
				params={{}}
				host={{}}
				onRespond={onRespond}
				onApprove={onApprove}
				onDecline={vi.fn()}
			/>
		</StrictMode>,
	);
	const field = await screen.findByRole("textbox", {
		name: "Additional context",
	});
	fireEvent.change(field, { target: { value: "Review tomorrow" } });
	fireEvent.click(
		await screen.findByRole("button", { name: "Prepare task" }),
	);
	await waitFor(() =>
		expect(onRespond).toHaveBeenCalledWith(
			expect.objectContaining({
				userAction: "a2ui-action",
				result: expect.objectContaining({
					version: "1.0",
					action: expect.objectContaining({
						name: "prepare",
						context: { notes: "Review tomorrow" },
					}),
				}),
			}),
		),
	);
	expect(onApprove).not.toHaveBeenCalled();
});

it("returns checkbox, choices, Radix slider, and date changes and uses Select for >6 choices", async () => {
	const original = a2uiRequest.messages[0].createSurface;
	const onRespond = vi.fn().mockResolvedValue(undefined);
	const request = {
		title: "Plan a review",
		messages: [
			{
				version: "1.0",
				createSurface: {
					...original,
					dataModel: {
						notes: "",
						confirmed: false,
						task: ["review"],
						country: ["us"],
						people: [],
						priority: 2,
						date: "2026-11-16",
					},
					components: [
						...original.components.map((component) =>
							component.id === "root"
								? {
										...component,
										children: [
											"intro",
											"notes",
											"confirmed",
											"task",
											"country",
											"people",
											"priority",
											"date",
											"continue",
										],
									}
								: component.id === "continue"
									? {
											...component,
											action: {
												event: {
													name: "prepare",
													context: {
														confirmed: {
															"@path":
																"/confirmed",
														},
														task: {
															"@path": "/task",
														},
														country: {
															"@path": "/country",
														},
														people: {
															"@path": "/people",
														},
														priority: {
															"@path":
																"/priority",
														},
														date: {
															"@path": "/date",
														},
													},
												},
											},
										}
									: component,
						),
						{
							id: "confirmed",
							component: "CheckBox",
							label: "Include context",
							value: { "@path": "/confirmed" },
						},
						{
							id: "task",
							component: "ChoicePicker",
							label: "Task",
							options: [
								{ label: "Review", value: "review" },
								{ label: "Summary", value: "summary" },
							],
							value: { "@path": "/task" },
						},
						{
							id: "country",
							component: "ChoicePicker",
							label: "Region",
							options: Array.from({ length: 7 }, (_, i) => ({
								label: `Region ${i + 1}`,
								value: i === 0 ? "us" : `r${i + 1}`,
							})),
							value: { "@path": "/country" },
						},
						{
							id: "people",
							component: "ChoicePicker",
							label: "People",
							variant: "multipleSelection",
							options: [
								{ label: "Alex", value: "alex" },
								{ label: "Sam", value: "sam" },
							],
							value: { "@path": "/people" },
						},
						{
							id: "priority",
							component: "Slider",
							label: "Priority",
							min: 0,
							max: 10,
							steps: 10,
							value: { "@path": "/priority" },
						},
						{
							id: "date",
							component: "DateTimeInput",
							label: "Review date",
							enableDate: true,
							value: { "@path": "/date" },
						},
					],
				},
			},
		],
	};
	render(
		<A2uiToolView
			call={{
				id: "ui",
				functionName: "ShowUI",
				arguments: request,
				status: "pending",
			}}
			mode="approval"
			params={{}}
			host={{}}
			onRespond={onRespond}
			onApprove={vi.fn()}
			onDecline={vi.fn()}
		/>,
	);

	expect(
		await screen.findByRole("combobox", { name: "Region" }),
	).toBeDefined();
	fireEvent.click(screen.getByRole("checkbox", { name: "Include context" }));
	fireEvent.click(screen.getByRole("radio", { name: "Summary" }));
	fireEvent.click(screen.getByRole("checkbox", { name: "Alex" }));
	const slider = screen.getByRole("slider");
	fireEvent.keyDown(slider, { key: "ArrowRight" });
	fireEvent.change(screen.getByLabelText("Review date"), {
		target: { value: "2026-11-18" },
	});
	fireEvent.click(screen.getByRole("button", { name: "Prepare task" }));
	await waitFor(() =>
		expect(onRespond).toHaveBeenCalledWith(
			expect.objectContaining({
				result: expect.objectContaining({
					action: expect.objectContaining({
						context: {
							confirmed: true,
							task: ["summary"],
							country: ["us"],
							people: ["alex"],
							priority: 3,
							date: "2026-11-18",
						},
					}),
				}),
			}),
		),
	);
});

it("keeps completed ShowUI surfaces visible in history as inert and never submits again", async () => {
	const onRespond = vi.fn();
	const viewProps: ToolViewProps = {
		call: {
			id: "ui-done",
			functionName: "ShowUI",
			arguments: a2uiRequest,
			status: "succeeded",
		},
		mode: "result",
		params: {},
		host: {},
		onApprove: vi.fn(),
		onRespond,
		onDecline: vi.fn(),
	};
	render(<A2uiToolView {...viewProps} />);
	const textbox = await screen.findByRole("textbox", {
		name: "Additional context",
	});
	expect(textbox).toBeDefined();
	expect(textbox.closest("[inert]")).not.toBeNull();
	expect(
		screen.getByText("Response sent. This interface is closed."),
	).toBeDefined();
	expect(onRespond).not.toHaveBeenCalled();
});

it("renders non-blocking RenderUI dashboards with KPI cards, badges, tabs, and tables without dismissal controls", async () => {
	const onRespond = vi.fn();
	render(
		<A2uiToolView
			call={{
				id: "render-1",
				functionName: "RenderUI",
				arguments: a2uiDashboardRequest,
				status: "succeeded",
			}}
			mode="result"
			params={{ mode: "display" }}
			host={{}}
			onApprove={vi.fn()}
			onRespond={onRespond}
			onDecline={vi.fn()}
		/>,
	);
	expect(await screen.findByText("Weekly Signups Overview")).toBeDefined();
	expect(screen.getByText("1,428")).toBeDefined();
	expect(screen.getByText("+18% WoW")).toBeDefined();
	expect(screen.getByText("Organic")).toBeDefined();
	expect(screen.queryByRole("button", { name: "Dismiss" })).toBeNull();
	expect(screen.queryByText(/no longer accepting responses/i)).toBeNull();
	expect(onRespond).not.toHaveBeenCalled();
});

it("renders Heading, Grid, Stat, ComparisonTable, and Callout without duplicate outer title", async () => {
	const richDashboard = {
		title: "LangChain vs CrewAI",
		messages: [
			{
				version: "1.0",
				createSurface: {
					surfaceId: "framework-compare",
					catalogId: "urn:semoss:a2ui:1",
					components: [
						{
							id: "root",
							component: "Column",
							children: ["hdr", "stats", "cmp", "note"],
						},
						{
							id: "hdr",
							component: "Heading",
							eyebrow: "Framework Benchmark",
							text: "LangChain vs CrewAI",
							subtitle: "Coordination and ecosystem comparison.",
						},
						{
							id: "stats",
							component: "Grid",
							columns: 2,
							children: ["s1", "s2"],
						},
						{
							id: "s1",
							component: "Stat",
							label: "LangChain",
							value: "95k+",
							delta: "Ecosystem leader",
							trend: "up",
							caption: "Mature Python & JS/TS support.",
						},
						{
							id: "s2",
							component: "Stat",
							label: "CrewAI",
							value: "Role Agents",
							delta: "Rapid growth",
							trend: "up",
							caption: "Clean role & crew abstraction.",
						},
						{
							id: "cmp",
							component: "ComparisonTable",
							title: "Direct Feature Comparison",
							options: ["LangChain", "CrewAI"],
							highlight: "CrewAI",
							rows: [
								{
									feature: "Abstraction",
									values: ["Graphs", "Crews"],
								},
							],
						},
						{
							id: "note",
							component: "Callout",
							title: "Rule of thumb",
							text: "Use CrewAI for fast prototypes and LangGraph for custom control.",
						},
					],
				},
			},
		],
	};
	render(
		<A2uiToolView
			call={{
				id: "render-2",
				functionName: "RenderUI",
				arguments: richDashboard,
				status: "succeeded",
			}}
			mode="result"
			params={{ mode: "display" }}
			host={{}}
			onApprove={vi.fn()}
			onRespond={vi.fn()}
			onDecline={vi.fn()}
		/>,
	);
	expect(await screen.findByText("Framework Benchmark")).toBeDefined();
	expect(screen.getAllByText("LangChain vs CrewAI")).toHaveLength(1);
	expect(screen.getByText("Recommended")).toBeDefined();
	expect(screen.getByText("↗ Ecosystem leader")).toBeDefined();
	expect(screen.getByText("Rule of thumb")).toBeDefined();
});
