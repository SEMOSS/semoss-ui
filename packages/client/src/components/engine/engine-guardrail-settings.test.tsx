import "@testing-library/jest-dom";
import {
	fireEvent,
	render,
	screen,
	waitFor,
	within,
} from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { EngineGuardrailSettings } from "./engine-guardrail-settings";

class ResizeObserverMock {
	observe() {}
	unobserve() {}
	disconnect() {}
}

vi.stubGlobal("ResizeObserver", ResizeObserverMock);
HTMLElement.prototype.scrollIntoView = vi.fn();

const INPUT_REACTOR = "prerna.reactor.interceptor.GenericGuardrailInputReactor";

const INTERCEPTABLE_METHODS = vi.hoisted(() => [
	{
		name: "askRoom",
		deprecated: false,
		returnType: "AskModelEngineResponse",
		returnsModelResponse: true,
		resultGuardable: true,
		arguments: [
			{
				name: "arg0",
				position: 0,
				nameIsFromSource: false,
				type: "InputMessage",
				guardable: true,
				carriesToolResults: true,
			},
			{
				name: "arg1",
				position: 1,
				nameIsFromSource: false,
				type: "Room",
				guardable: false,
				carriesToolResults: false,
			},
		],
	},
	{
		name: "ask",
		deprecated: true,
		returnType: "AskModelEngineResponse",
		returnsModelResponse: true,
		resultGuardable: true,
		arguments: [
			{
				name: "arg0",
				position: 0,
				nameIsFromSource: false,
				type: "String",
				guardable: true,
			},
		],
	},
]);

/** Builds a GetEngineGuardrailConfig response with the given overrides. */
const buildConfig = (overrides: Record<string, unknown> = {}) => ({
	engineId: "model-1",
	configured: true,
	pipelineFileName: "pipeline.json",
	fileExists: true,
	parseError: null,
	rawContent: null,
	pipelines: {
		askRoom: {
			input: [
				{
					reactorClass: INPUT_REACTOR,
					params: {
						guardrailEngineId: "guardrail-1",
						blockOnGuardrailFailure: false,
						maskOnGuardrailFailure: false,
						respondWithGuardrailMessage: true,
						inputMapping: { prompt: "arg0" },
					},
				},
				{
					reactorClass: INPUT_REACTOR,
					params: {
						guardrailEngineId: "guardrail-2",
						blockOnGuardrailFailure: true,
						inputMapping: { prompt: "arg0" },
					},
				},
			],
		},
	},
	guardrailEngines: {
		"guardrail-1": {
			name: "Policy guardrail",
			exists: true,
			type: "GUARDRAIL",
			subtype: "policy",
			userCanView: true,
		},
		"guardrail-2": {
			name: "PII guardrail",
			exists: true,
			type: "GUARDRAIL",
			subtype: "gliner",
			userCanView: true,
		},
	},
	allowedReactorClasses: { input: [], output: [] },
	interceptableMethods: INTERCEPTABLE_METHODS,
	resultArgumentName: "result",
	...overrides,
});

const CONFIG = vi.hoisted(() => ({ current: null as unknown }));
const LOCKS = vi.hoisted(() => ({ current: [] as unknown[] }));

vi.mock("@semoss/sdk/react", () => ({
	useSessionInsight: () => ({ run: async () => ({ errors: [] }) }),
	usePixel: (pixel: string) => {
		if (pixel.startsWith("GetEngineGuardrailConfig")) {
			return {
				status: "SUCCESS",
				data: CONFIG.current,
				error: undefined,
				refresh: () => {},
			};
		}
		if (pixel.startsWith("GetEngineGuardrailLocks")) {
			return {
				status: "SUCCESS",
				data: LOCKS.current,
				error: undefined,
				refresh: () => {},
			};
		}
		if (pixel.startsWith("GetEngineUsage")) {
			return {
				status: "SUCCESS",
				data: [
					{
						type: "guardrail",
						parameters: [
							{
								name: "prompt",
								type: "String",
								description: "The text to evaluate.",
								required: true,
							},
							{
								name: "labels",
								type: "List<String>",
								description: "Entity labels to detect.",
								required: true,
							},
							{
								name: "threshold",
								type: "Double",
								description: "Detection threshold.",
								required: false,
							},
						],
					},
				],
				error: undefined,
				refresh: () => {},
			};
		}
		return {
			status: "SUCCESS",
			data: [],
			error: undefined,
			refresh: () => {},
		};
	},
	// the shared engine select pages through the guardrail catalog itself
	useIteratorPixel: () => ({
		data: [
			{
				engine_id: "guardrail-1",
				engine_name: "Policy guardrail",
				engine_type: "GUARDRAIL",
				engine_subtype: "policy",
			},
			{
				engine_id: "guardrail-2",
				engine_name: "PII guardrail",
				engine_type: "GUARDRAIL",
				engine_subtype: "gliner",
			},
		],
		isLoading: false,
		hasMore: false,
		next: () => {},
	}),
}));

/** Renders the editor against a response built from the given overrides. */
const renderSettings = (overrides: Record<string, unknown> = {}) => {
	CONFIG.current = buildConfig(overrides);
	return render(
		<EngineGuardrailSettings engineId="model-1" permission="OWNER" />,
	);
};

/** Opens a saved check, which starts collapsed, and returns it. */
const expandCheck = async (testId: string) => {
	const entry = await screen.findByTestId(testId);
	fireEvent.click(within(entry).getByRole("button", { expanded: false }));
	return entry;
};

test("separates request and response checks into tabs", async () => {
	renderSettings();

	const requestTab = await screen.findByRole("tab", { name: /Request/ });
	const responseTab = screen.getByRole("tab", { name: /Response/ });
	expect(requestTab).toHaveAttribute("data-active");
	expect(requestTab).toHaveTextContent("2");
	expect(responseTab).toHaveTextContent("0");

	// the add control follows the list, so a new check lands at the bottom
	const requestPanel = screen.getByTestId(
		"engine-guardrail-settings--pipeline-0",
	);
	const addRequest = within(requestPanel).getByTestId(
		"engine-guardrail-settings--pipeline-0-input-add",
	);
	const lastCheck = within(requestPanel).getByTestId(
		"engine-guardrail-settings--pipeline-0-input-entry-1",
	);
	expect(
		lastCheck.compareDocumentPosition(addRequest) &
			Node.DOCUMENT_POSITION_FOLLOWING,
	).toBeTruthy();

	fireEvent.click(responseTab);
	expect(
		screen.getByText(
			"Nothing screens the response before it reaches the caller.",
		),
	).toBeInTheDocument();
});

test("selects the rule to edit from a top level selector", async () => {
	renderSettings({
		pipelines: {
			askRoom: {
				input: [
					{
						reactorClass: INPUT_REACTOR,
						params: {
							guardrailEngineId: "guardrail-1",
							blockOnGuardrailFailure: true,
							inputMapping: { prompt: "arg0" },
						},
					},
				],
			},
			"*": {
				input: [
					{
						reactorClass: INPUT_REACTOR,
						params: {
							guardrailEngineId: "guardrail-2",
							blockOnGuardrailFailure: true,
							inputMapping: { prompt: "arg0" },
						},
					},
				],
			},
		},
	});

	const ruleSelect = await screen.findByTestId(
		"engine-guardrail-settings--rule-select",
	);
	expect(ruleSelect).toHaveTextContent("askRoom");
	// the rail is gone, so the full width belongs to the selected rule
	expect(
		screen.queryByRole("navigation", { name: "Guardrail rules" }),
	).not.toBeInTheDocument();

	fireEvent.click(ruleSelect);
	const option = await screen.findByRole("option", {
		name: /^\*\s*1 request, 0 response$/,
	});
	// Base UI picks on the full press, not on a bare click
	fireEvent.pointerDown(option, { pointerType: "mouse" });
	fireEvent.mouseDown(option);
	fireEvent.pointerUp(option, { pointerType: "mouse" });
	fireEvent.mouseUp(option);
	fireEvent.click(option);
	expect(
		screen.getByTestId("engine-guardrail-settings--pipeline-1-method"),
	).toHaveTextContent("*");
});

test("keeps the selected phase when switching rules", async () => {
	renderSettings({
		pipelines: {
			askRoom: {
				output: [
					{
						reactorClass:
							"prerna.reactor.interceptor.GenericGuardrailOutputReactor",
						params: {
							guardrailEngineId: "guardrail-1",
							blockOnGuardrailFailure: true,
							inputMapping: { prompt: "result" },
						},
					},
				],
			},
			"*": {
				input: [
					{
						reactorClass: INPUT_REACTOR,
						params: {
							guardrailEngineId: "guardrail-2",
							blockOnGuardrailFailure: true,
							inputMapping: { prompt: "arg0" },
						},
					},
				],
			},
		},
	});

	// askRoom has only response checks, so the editor opens on Response
	expect(
		await screen.findByRole("tab", { name: /Response/ }),
	).toHaveAttribute("data-active");

	fireEvent.click(
		screen.getByTestId("engine-guardrail-settings--rule-select"),
	);
	const option = await screen.findByRole("option", {
		name: /^\*\s*1 request, 0 response$/,
	});
	// Base UI picks on the full press, not on a bare click
	fireEvent.pointerDown(option, { pointerType: "mouse" });
	fireEvent.mouseDown(option);
	fireEvent.pointerUp(option, { pointerType: "mouse" });
	fireEvent.mouseUp(option);
	fireEvent.click(option);

	// the phase survives the switch rather than snapping back to Request
	expect(screen.getByRole("tab", { name: /Response/ })).toHaveAttribute(
		"data-active",
	);
});

test("opens with the saved checks collapsed", async () => {
	renderSettings();

	for (const testId of [
		"engine-guardrail-settings--pipeline-0-input-entry-0",
		"engine-guardrail-settings--pipeline-0-input-entry-1",
	]) {
		const entry = await screen.findByTestId(testId);
		expect(
			within(entry).getByRole("button", { expanded: false }),
		).toBeInTheDocument();
	}
	expect(screen.queryByText("Inputs")).not.toBeInTheDocument();
});

test("opens a check added since the last save", async () => {
	renderSettings();

	fireEvent.click(
		await screen.findByTestId(
			"engine-guardrail-settings--pipeline-0-input-add",
		),
	);

	// the new check is open to be filled in, and the saved ones stay closed
	const added = screen.getByTestId(
		"engine-guardrail-settings--pipeline-0-input-entry-2",
	);
	expect(
		within(added).getByRole("button", { expanded: true }),
	).toBeInTheDocument();
	expect(
		within(
			screen.getByTestId(
				"engine-guardrail-settings--pipeline-0-input-entry-0",
			),
		).getByRole("button", { expanded: false }),
	).toBeInTheDocument();
});

test("brings a new check into view with its engine picker focused", async () => {
	renderSettings();
	const scrollIntoView = vi.mocked(HTMLElement.prototype.scrollIntoView);
	scrollIntoView.mockClear();

	fireEvent.click(
		await screen.findByTestId(
			"engine-guardrail-settings--pipeline-0-input-add",
		),
	);

	const added = screen.getByTestId(
		"engine-guardrail-settings--pipeline-0-input-entry-2",
	);
	await waitFor(() =>
		expect(within(added).getByLabelText("Check with")).toHaveFocus(),
	);
	// the check itself is scrolled to, from its top, not a field further down
	expect(scrollIntoView).toHaveBeenCalledWith({ block: "nearest" });
	expect(scrollIntoView.mock.contexts).toContain(added);
});

test("offers Save after removing a check", async () => {
	renderSettings();

	expect(
		screen.queryByTestId("engine-guardrail-settings--save-btn"),
	).not.toBeInTheDocument();
	fireEvent.click(
		await screen.findByTestId(
			"engine-guardrail-settings--pipeline-0-input-entry-1-remove",
		),
	);

	expect(
		screen.getByTestId("engine-guardrail-settings--save-btn"),
	).toBeInTheDocument();
});

test("offers Save after removing the only rule", async () => {
	renderSettings();

	fireEvent.click(
		await screen.findByTestId(
			"engine-guardrail-settings--remove-pipeline-btn",
		),
	);
	fireEvent.click(
		await screen.findByTestId(
			"engine-guardrail-settings--remove-pipeline-confirm",
		),
	);

	// an empty rule list is still a change from the saved one
	expect(
		screen.getByTestId("engine-guardrail-settings--empty-state"),
	).toBeInTheDocument();
	expect(
		screen.getByTestId("engine-guardrail-settings--save-btn"),
	).toBeInTheDocument();
});

test("confirms before removing a rule", async () => {
	renderSettings();

	fireEvent.click(
		await screen.findByTestId(
			"engine-guardrail-settings--remove-pipeline-btn",
		),
	);
	expect(await screen.findByText("Remove this rule?")).toBeInTheDocument();
	expect(
		screen.getByText(/2 checks stop screening askRoom/),
	).toBeInTheDocument();

	fireEvent.click(
		screen.getByTestId(
			"engine-guardrail-settings--remove-pipeline-confirm",
		),
	);
	expect(
		screen.getByTestId("engine-guardrail-settings--empty-state"),
	).toBeInTheDocument();
});

test("switches to the rule that was just added", async () => {
	renderSettings();

	const ruleSelect = await screen.findByTestId(
		"engine-guardrail-settings--rule-select",
	);
	expect(ruleSelect).toHaveTextContent("askRoom");

	fireEvent.click(
		screen.getByTestId("engine-guardrail-settings--add-pipeline-btn"),
	);

	// the new rule becomes the one being edited, on a call nothing else covers
	expect(ruleSelect).toHaveTextContent("*");
	expect(
		screen.getByTestId("engine-guardrail-settings--pipeline-1-method"),
	).toHaveTextContent("*");
	expect(
		screen.queryByTestId("engine-guardrail-settings--pipeline-0-method"),
	).not.toBeInTheDocument();
	// landing on a free call is what keeps it from arriving as a duplicate; the
	// engine it still needs is not reported until a save is attempted
	expect(
		screen.queryByTestId("engine-guardrail-settings--errors"),
	).not.toBeInTheDocument();
});

test("holds blocking problems back until a save is attempted", async () => {
	renderSettings();

	// the starting configuration is valid, so nothing is reported
	expect(
		await screen.findByTestId("engine-guardrail-settings--rule-select"),
	).toBeInTheDocument();
	expect(
		screen.queryByTestId("engine-guardrail-settings--errors"),
	).not.toBeInTheDocument();

	fireEvent.click(
		screen.getByTestId("engine-guardrail-settings--add-pipeline-btn"),
	);

	// the new rule has no guardrail engine yet, but the reader has not been
	// given a chance to pick one, so it is not faulted for it
	const newCheck = screen.getByTestId(
		"engine-guardrail-settings--pipeline-1-input-entry-0",
	);
	expect(
		screen.queryByTestId("engine-guardrail-settings--errors"),
	).not.toBeInTheDocument();
	expect(
		within(newCheck).queryByTestId(
			"engine-guardrail-settings--pipeline-1-input-entry-0-error-dot",
		),
	).not.toBeInTheDocument();

	fireEvent.click(screen.getByTestId("engine-guardrail-settings--save-btn"));

	// attempting to save is what asks for the problems
	expect(
		await screen.findByTestId("engine-guardrail-settings--errors"),
	).toHaveTextContent("needs a guardrail engine");
	expect(
		screen.getByTestId(
			"engine-guardrail-settings--pipeline-1-input-entry-0-error-dot",
		),
	).toBeInTheDocument();
});

test("reports a stored rule's problems without waiting for a save", async () => {
	// a configuration saved with a problem, or an engine deleted since, is not an
	// unfinished edit, and Save shows only once something changes
	renderSettings({
		pipelines: {
			askRoom: {
				input: [
					{
						reactorClass: INPUT_REACTOR,
						params: {
							guardrailEngineId: "",
							blockOnGuardrailFailure: true,
							inputMapping: { prompt: "arg0" },
						},
					},
				],
			},
		},
	});

	expect(
		await screen.findByTestId("engine-guardrail-settings--errors"),
	).toHaveTextContent("needs a guardrail engine");
	expect(
		screen.queryByTestId("engine-guardrail-settings--save-btn"),
	).not.toBeInTheDocument();
});

test("counts a rule's problems in the list, not on the closed control", async () => {
	renderSettings({
		pipelines: {
			askRoom: {
				input: [
					{
						reactorClass: INPUT_REACTOR,
						params: {
							guardrailEngineId: "",
							blockOnGuardrailFailure: true,
							inputMapping: { prompt: "arg0" },
						},
					},
				],
			},
			"*": {
				input: [
					{
						reactorClass: INPUT_REACTOR,
						params: {
							guardrailEngineId: "guardrail-1",
							blockOnGuardrailFailure: true,
							inputMapping: { prompt: "arg0" },
						},
					},
				],
			},
		},
	});

	// the control names the open rule and nothing more, so a problem inside the
	// rule does not read as this field being invalid
	const ruleSelect = await screen.findByTestId(
		"engine-guardrail-settings--rule-select",
	);
	expect(ruleSelect).toHaveTextContent("askRoom");
	expect(ruleSelect).not.toHaveTextContent("problem");

	// the count sits with the rule's other details, where it reads as something
	// about the rule rather than a fault on the picker
	fireEvent.click(ruleSelect);
	const options = await screen.findAllByRole("option");
	expect(options[0]).toHaveTextContent("askRoom");
	expect(options[0]).toHaveTextContent("1 problem");
	expect(options[1]).toHaveTextContent("1 request, 0 response");
});

test("cannot claim a call another rule already covers", async () => {
	renderSettings({
		pipelines: {
			askRoom: {
				input: [
					{
						reactorClass: INPUT_REACTOR,
						params: {
							guardrailEngineId: "guardrail-1",
							blockOnGuardrailFailure: true,
							inputMapping: { prompt: "arg0" },
						},
					},
				],
			},
			"*": {
				input: [
					{
						reactorClass: INPUT_REACTOR,
						params: {
							guardrailEngineId: "guardrail-2",
							blockOnGuardrailFailure: true,
							inputMapping: { prompt: "arg0" },
						},
					},
				],
			},
		},
	});

	// editing askRoom, so Every call belongs to the other rule
	fireEvent.click(
		await screen.findByTestId(
			"engine-guardrail-settings--pipeline-0-method",
		),
	);
	const everyCall = await screen.findByRole("option", {
		name: /already covered/,
	});
	expect(everyCall).toHaveAttribute("data-disabled");
	expect(everyCall).toHaveTextContent("*");
	// its own call stays selectable
	expect(
		screen.getByRole("option", { name: /^askRoom/ }),
	).not.toHaveAttribute("data-disabled");
});

test("offers the engine's reported methods instead of free text", async () => {
	renderSettings();

	const methodPicker = await screen.findByTestId(
		"engine-guardrail-settings--pipeline-0-method",
	);
	expect(methodPicker).toHaveTextContent("askRoom");

	fireEvent.click(methodPicker);
	expect(
		await screen.findByRole("option", { name: /every call with no rule/ }),
	).toBeInTheDocument();
	const deprecated = screen.getByRole("option", {
		name: /^ask\s*deprecated/,
	});
	expect(deprecated).toHaveTextContent("deprecated");
	expect(
		screen.getByRole("option", { name: /Another method/ }),
	).toBeInTheDocument();
	fireEvent.keyDown(methodPicker, { key: "Escape" });
});

test("offers the selected method's arguments for a mapping row", async () => {
	renderSettings();
	await expandCheck("engine-guardrail-settings--pipeline-0-input-entry-0");

	const argumentPicker = await screen.findByTestId(
		"engine-guardrail-settings--pipeline-0-input-entry-0-mapping-0-args",
	);
	expect(argumentPicker).toHaveTextContent("arg0");

	fireEvent.click(argumentPicker);
	const plumbing = await screen.findByRole("option", { name: /arg1/ });
	expect(plumbing).toHaveTextContent("not screenable text");
	expect(screen.getByRole("option", { name: /arg0/ })).toHaveTextContent(
		"InputMessage",
	);
	fireEvent.keyDown(argumentPicker, { key: "Escape" });
});

test("exposes every failure option and reveals the block settings", async () => {
	renderSettings();

	expect(
		await screen.findByRole("tab", { name: /Request/ }),
	).toBeInTheDocument();
	await expandCheck("engine-guardrail-settings--pipeline-0-input-entry-0");
	await expandCheck("engine-guardrail-settings--pipeline-0-input-entry-1");
	expect(screen.getAllByRole("radio", { name: /^Block/ })).toHaveLength(2);
	expect(
		screen.getAllByRole("radio", { name: /^Mask and continue/ }),
	).toHaveLength(2);
	expect(
		screen.getAllByRole("radio", { name: /^Return guardrail message/ }),
	).toHaveLength(2);
	expect(
		screen.getAllByRole("radio", { name: /^Return guardrail message/ })[0],
	).toBeChecked();

	const responseEntry = screen.getByTestId(
		"engine-guardrail-settings--pipeline-0-input-entry-0",
	);
	expect(
		within(responseEntry).queryByLabelText("Custom block message"),
	).not.toBeInTheDocument();

	fireEvent.click(
		within(responseEntry).getByRole("radio", { name: /^Block/ }),
	);
	expect(
		within(responseEntry).getByLabelText("Custom block message"),
	).toBeInTheDocument();
});

test("keeps tool results screened until a check opts out", async () => {
	renderSettings();

	const entry = await expandCheck(
		"engine-guardrail-settings--pipeline-0-input-entry-0",
	);
	expect(
		within(entry).getByRole("radio", { name: /^Screen every turn/ }),
	).toBeChecked();
	expect(
		within(entry).queryByLabelText("Tools to skip"),
	).not.toBeInTheDocument();

	fireEvent.click(
		within(entry).getByRole("radio", { name: /^Skip listed tools/ }),
	);
	expect(within(entry).getByLabelText("Tools to skip")).toBeInTheDocument();
});

test("offers no tool-result setting on a call that carries none", async () => {
	renderSettings({
		pipelines: {
			embeddings: {
				input: [
					{
						reactorClass: INPUT_REACTOR,
						params: {
							guardrailEngineId: "guardrail-1",
							blockOnGuardrailFailure: true,
							inputMapping: { prompt: "arg0" },
						},
					},
				],
			},
		},
	});

	const entry = await expandCheck(
		"engine-guardrail-settings--pipeline-0-input-entry-0",
	);
	expect(
		within(entry).queryByLabelText(/^Screen every turn/),
	).not.toBeInTheDocument();
});

test("shows the parameter wiring without an extra disclosure step", async () => {
	renderSettings();

	const responseEntry = await expandCheck(
		"engine-guardrail-settings--pipeline-0-input-entry-0",
	);
	expect(
		within(responseEntry).queryByText("Advanced parameter wiring"),
	).not.toBeInTheDocument();
	expect(within(responseEntry).getByText("Inputs")).toBeInTheDocument();
	expect(within(responseEntry).getByText("Fixed values")).toBeInTheDocument();

	const deleteMapping = within(responseEntry).getByRole("button", {
		name: "Delete mapping 1",
	});
	expect(deleteMapping).toBeDisabled();

	const addFixedValue = within(responseEntry).getByRole("combobox", {
		name: "Add direct parameter",
	});
	fireEvent.click(addFixedValue);
	const mappedPrompt = await screen.findByRole("option", { name: /prompt/ });
	expect(mappedPrompt).toHaveAttribute("data-disabled");
	expect(mappedPrompt).toHaveTextContent("Mapped");
	fireEvent.click(await screen.findByRole("option", { name: /labels/ }));
	expect(responseEntry).toHaveTextContent("Entity labels to detect.");
	expect(responseEntry).toHaveTextContent("String array");
});

test("reorders checks within a phase", async () => {
	renderSettings();

	fireEvent.click(
		await screen.findByTestId(
			"engine-guardrail-settings--pipeline-0-input-entry-0-move-down",
		),
	);
	expect(
		screen.getByTestId(
			"engine-guardrail-settings--pipeline-0-input-entry-0",
		),
	).toHaveTextContent("PII guardrail");
});

test("reports that the engine loads no pipeline file", async () => {
	renderSettings({
		configured: false,
		pipelineFileName: null,
		fileExists: false,
		pipelines: {},
	});

	expect(
		await screen.findByTestId("engine-guardrail-settings--not-enabled"),
	).toHaveTextContent("Guardrails are not enabled yet");
});

test("keeps the unreadable stored file available after a parse failure", async () => {
	renderSettings({
		parseError: "Expected a ',' or '}'",
		rawContent: '{"pipelines": {',
		pipelines: {},
	});

	const alert = await screen.findByTestId(
		"engine-guardrail-settings--parse-error",
	);
	expect(alert).toHaveTextContent("Expected a ',' or '}'");
	// the empty editor is explained by the parse failure, not a missing rule set
	expect(
		screen.queryByTestId("engine-guardrail-settings--no-rules"),
	).not.toBeInTheDocument();
	fireEvent.click(
		screen.getByTestId("engine-guardrail-settings--raw-content-toggle"),
	);
	expect(
		screen.getByTestId("engine-guardrail-settings--raw-content"),
	).toHaveTextContent('{"pipelines": {');
});

test("flags a guardrail engine that no longer exists", async () => {
	renderSettings({
		guardrailEngines: {
			"guardrail-1": {
				name: "Policy guardrail",
				exists: false,
				type: null,
				subtype: null,
				userCanView: false,
			},
			"guardrail-2": {
				name: "PII guardrail",
				exists: true,
				type: "GUARDRAIL",
				subtype: "detoxify",
				userCanView: true,
			},
		},
	});

	await expandCheck("engine-guardrail-settings--pipeline-0-input-entry-0");
	expect(
		screen.getByTestId(
			"engine-guardrail-settings--pipeline-0-input-entry-0-engine-missing",
		),
	).toHaveTextContent("This guardrail engine no longer exists");
});

test("lists every problem at once and navigates to the check that owns it", async () => {
	renderSettings({
		pipelines: {
			askRoom: {
				input: [
					{
						reactorClass: INPUT_REACTOR,
						params: {
							guardrailEngineId: "",
							blockOnGuardrailFailure: true,
							inputMapping: { prompt: "arg9" },
						},
					},
				],
			},
			"*": {
				input: [
					{
						reactorClass: INPUT_REACTOR,
						params: {
							guardrailEngineId: "",
							blockOnGuardrailFailure: true,
							inputMapping: { prompt: "arg0" },
						},
					},
				],
			},
		},
	});

	// a stored rule's problems are reported without needing a save attempt
	const errors = await screen.findByTestId(
		"engine-guardrail-settings--errors",
	);
	expect(errors).toHaveTextContent("2 problems block saving");
	expect(
		within(errors).getAllByText(/needs a guardrail engine/),
	).toHaveLength(2);

	const warnings = screen.getByTestId("engine-guardrail-settings--warnings");
	expect(warnings).toHaveTextContent('"arg9" is not an argument of askRoom');

	// selecting a problem opens the rule it belongs to
	fireEvent.click(
		within(warnings).getByRole("button", {
			name: /"arg9" is not an argument of askRoom/,
		}),
	);
	expect(
		screen.getByTestId("engine-guardrail-settings--pipeline-0-method"),
	).toHaveTextContent("askRoom");
});

test("accepts a response check reading result and serializes the output reactor", async () => {
	renderSettings({
		pipelines: {
			askRoom: {
				output: [
					{
						reactorClass:
							"prerna.reactor.interceptor.GenericGuardrailOutputReactor",
						params: {
							guardrailEngineId: "guardrail-1",
							blockOnGuardrailFailure: true,
							inputMapping: { prompt: "result" },
						},
					},
				],
			},
		},
	});

	expect(
		await screen.findByRole("tab", { name: /Request/ }),
	).toBeInTheDocument();
	// askRoom returns a model response, so reading result needs no warning
	expect(
		screen.queryByTestId("engine-guardrail-settings--warnings"),
	).not.toBeInTheDocument();

	fireEvent.click(screen.getByRole("tab", { name: "JSON" }));
	expect(
		screen.getByTestId("engine-guardrail-settings--config-json"),
	).toHaveTextContent("GenericGuardrailOutputReactor");
});

test("warns when the intercepted call returns nothing a guardrail can screen", async () => {
	renderSettings({
		pipelines: {
			listBatches: {
				output: [
					{
						reactorClass:
							"prerna.reactor.interceptor.GenericGuardrailOutputReactor",
						params: {
							guardrailEngineId: "guardrail-1",
							blockOnGuardrailFailure: true,
							inputMapping: { prompt: "result" },
						},
					},
				],
			},
		},
		interceptableMethods: [
			...INTERCEPTABLE_METHODS,
			{
				name: "listBatches",
				deprecated: false,
				returnType: "BatchListResponse",
				returnsModelResponse: false,
				resultGuardable: false,
				arguments: [],
			},
		],
	});

	expect(
		await screen.findByTestId("engine-guardrail-settings--warnings"),
	).toHaveTextContent(
		"listBatches returns BatchListResponse, which carries no text a guardrail can screen",
	);
});

test("lets a viewer inspect the wiring without editing it", async () => {
	CONFIG.current = buildConfig();
	render(
		<EngineGuardrailSettings engineId="model-1" permission="READ_ONLY" />,
	);

	const responseEntry = await expandCheck(
		"engine-guardrail-settings--pipeline-0-input-entry-0",
	);
	expect(within(responseEntry).getByText("Inputs")).toBeInTheDocument();
	expect(
		screen.queryByTestId("engine-guardrail-settings--save-btn"),
	).not.toBeInTheDocument();
	expect(
		screen.queryByTestId("engine-guardrail-settings--add-pipeline-btn"),
	).not.toBeInTheDocument();
});

test("shows the saved hit limits with the checks they count, and who is locked out", async () => {
	LOCKS.current = [
		{
			userId: "alice",
			userType: "NATIVE",
			name: "Alice",
			email: "alice@example.com",
			limitId: "lock",
			lockedAt: "2026-10-29T11:00:00Z",
			lockedUntil: "2026-10-29T13:00:00Z",
		},
	];
	renderSettings({
		pipelines: {
			askRoom: {
				input: [
					{
						reactorClass: INPUT_REACTOR,
						params: {
							checkId: "toxicity",
							guardrailEngineId: "guardrail-1",
							blockOnGuardrailFailure: true,
							inputMapping: { prompt: "arg0" },
						},
					},
				],
			},
		},
		hitLimits: [
			{
				limitId: "lock",
				checks: ["toxicity"],
				hits: 5,
				scope: "USER",
				windowMinutes: 1440,
				lockMinutes: 60,
			},
		],
	});

	// the limits start folded away under their count
	const toggle = await screen.findByRole("button", {
		name: /^Hit Limits\s*1 limit/,
	});
	expect(
		screen.queryByTestId("engine-guardrail-settings--hit-limits-0"),
	).not.toBeInTheDocument();
	fireEvent.click(toggle);

	const limit = await screen.findByTestId(
		"engine-guardrail-settings--hit-limits-0",
	);
	expect(within(limit).getByText("Locks the user out")).toBeInTheDocument();
	expect(
		within(limit).getByRole("checkbox", { name: /Policy guardrail/ }),
	).toBeChecked();
	expect(
		within(limit).getByTestId(
			"engine-guardrail-settings--hit-limits-0-summary",
		),
	).toHaveTextContent(
		"Locks the user out for 1 hour once they reach 5 hits within 1 day.",
	);
	expect(within(limit).getByLabelText("Lock unit")).toHaveTextContent(
		"Hours",
	);
	expect(await screen.findByText("Alice")).toBeInTheDocument();
	expect(screen.getByRole("button", { name: /Unlock/ })).toBeInTheDocument();
	LOCKS.current = [];
});
