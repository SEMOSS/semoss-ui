import {
	createComponentImplementation,
	type ReactCatalogComponent,
} from "@a2ui/react";
import {
	type ActionPayload,
	ButtonApi,
	CardApi,
	Catalog,
	CheckBoxApi,
	ChoicePickerApi,
	ColumnApi,
	DateTimeInputApi,
	DividerApi,
	ListApi,
	MessageProcessor,
	RowApi,
	SliderApi,
	type SurfaceModel,
	TabsApi,
	TextApi,
	TextFieldApi,
} from "@a2ui/web_core/v1_0";
import { z as z3 } from "zod";
import { z } from "@semoss/ui/next";
import { isRecord } from "@semoss/utility/object";
import { A2uiNativeComponent } from "./a2ui-native-component";

export const A2UI_CATALOG_ID = "urn:semoss:a2ui:1";
export const A2UI_LEGACY_CATALOG_ID = "urn:semoss:collaboration:a2ui:1";

export interface A2uiProcessorOptions {
	requireButton?: boolean;
}

const GAP_SCHEMA = z3.enum(["xs", "sm", "md", "lg"]).optional();

const catalogComponents: ReactCatalogComponent[] = [
	{
		...TextApi,
		schema: z3.object({
			text: TextApi.schema.shape.text,
			variant: z3
				.enum(["h1", "h2", "h3", "h4", "h5", "caption", "body"])
				.optional(),
		}),
	},
	{
		name: "Heading",
		schema: z3.object({
			text: TextApi.schema.shape.text,
			eyebrow: TextApi.schema.shape.text.optional(),
			subtitle: TextApi.schema.shape.text.optional(),
			level: z3.enum(["h1", "h2", "h3"]).optional(),
		}),
	},
	{
		...RowApi,
		schema: RowApi.schema
			.pick({ children: true, justify: true, align: true })
			.extend({ gap: GAP_SCHEMA }),
	},
	{
		...ColumnApi,
		schema: ColumnApi.schema
			.pick({ children: true, justify: true, align: true })
			.extend({ gap: GAP_SCHEMA }),
	},
	{
		name: "Grid",
		schema: z3.object({
			children: RowApi.schema.shape.children,
			columns: z3.number().int().min(1).max(4).optional(),
			gap: GAP_SCHEMA,
		}),
	},
	{
		...ListApi,
		schema: ListApi.schema.pick({
			children: true,
			direction: true,
			align: true,
		}),
	},
	{ ...CardApi, schema: CardApi.schema.pick({ child: true }) },
	{
		name: "Stat",
		schema: z3.object({
			label: TextApi.schema.shape.text,
			value: TextApi.schema.shape.text,
			delta: TextApi.schema.shape.text.optional(),
			trend: z3.enum(["up", "down", "neutral"]).optional(),
			caption: TextApi.schema.shape.text.optional(),
		}),
	},
	{ ...TabsApi, schema: TabsApi.schema.pick({ tabs: true }) },
	{ ...DividerApi, schema: DividerApi.schema.pick({ axis: true }) },
	{
		name: "Badge",
		schema: z3.object({
			label: TextApi.schema.shape.text,
			variant: z3
				.enum(["default", "secondary", "destructive", "outline"])
				.optional(),
		}),
	},
	{
		name: "Callout",
		schema: z3.object({
			title: TextApi.schema.shape.text.optional(),
			text: TextApi.schema.shape.text,
			tone: z3.enum(["default", "destructive"]).optional(),
		}),
	},
	{
		name: "Table",
		schema: z3.object({
			title: TextApi.schema.shape.text.optional(),
			columns: z3
				.array(
					z3.object({
						key: z3.string().min(1),
						label: z3.string().min(1),
						align: z3.enum(["left", "center", "right"]).optional(),
					}),
				)
				.min(1)
				.max(20),
			rows: z3
				.array(
					z3.record(
						z3.string(),
						z3.union([
							z3.string(),
							z3.number(),
							z3.boolean(),
							z3.null(),
						]),
					),
				)
				.max(200),
			highlight: z3.string().optional(),
			highlightBadge: z3.string().optional(),
		}),
	},
	{
		name: "ComparisonTable",
		schema: z3.object({
			title: TextApi.schema.shape.text.optional(),
			options: z3.array(z3.string().min(1)).min(2).max(6),
			rows: z3
				.array(
					z3.object({
						feature: z3.string().min(1),
						values: z3
							.array(
								z3.union([
									z3.string(),
									z3.number(),
									z3.boolean(),
									z3.null(),
								]),
							)
							.min(2)
							.max(6),
					}),
				)
				.min(1)
				.max(100),
			highlight: z3.string().optional(),
			highlightBadge: z3.string().optional(),
		}),
	},
	{
		...ButtonApi,
		schema: z3.object({
			child: ButtonApi.schema.shape.child.optional(),
			label: z3.string().min(1).optional(),
			variant: ButtonApi.schema.shape.variant,
			action: ButtonApi.schema.shape.action,
		}),
	},
	{
		...TextFieldApi,
		schema: TextFieldApi.schema.pick({
			label: true,
			value: true,
			placeholder: true,
			variant: true,
		}),
	},
	{
		...CheckBoxApi,
		schema: CheckBoxApi.schema.pick({ label: true, value: true }),
	},
	{
		...ChoicePickerApi,
		schema: ChoicePickerApi.schema.pick({
			label: true,
			options: true,
			value: true,
			variant: true,
		}),
	},
	{
		...SliderApi,
		schema: SliderApi.schema.pick({
			label: true,
			value: true,
			min: true,
			max: true,
			steps: true,
		}),
	},
	{
		...DateTimeInputApi,
		schema: DateTimeInputApi.schema.pick({
			label: true,
			value: true,
			enableDate: true,
			enableTime: true,
		}),
	},
].map((api) => createComponentImplementation(api, A2uiNativeComponent));

// Local catalogs never load agent-supplied code, media, URLs, or functions.
const catalog = new Catalog<ReactCatalogComponent>(
	A2UI_CATALOG_ID,
	"1.0",
	catalogComponents,
	[],
);

const legacyCatalog = new Catalog<ReactCatalogComponent>(
	A2UI_LEGACY_CATALOG_ID,
	"1.0",
	catalogComponents,
	[],
);

const MESSAGE_KINDS = [
	"createSurface",
	"updateComponents",
	"updateDataModel",
	"deleteSurface",
] as const;

const COMPONENT_ID_PATTERN = /^[A-Za-z_][A-Za-z0-9_]{0,127}$/;
const COMPONENT_ID_ERROR =
	"Each component requires a unique id that starts with a letter or underscore and contains only letters, digits, and underscores.";
const BOUND_INPUT_TYPES = new Set([
	"TextField",
	"CheckBox",
	"ChoicePicker",
	"Slider",
	"DateTimeInput",
]);
const FORBIDDEN_A2UI_KEYS = new Set([
	"@call",
	"functionCall",
	"__proto__",
	"prototype",
	"constructor",
]);

const componentItemSchema = z
	.object({
		id: z
			.string(COMPONENT_ID_ERROR)
			.regex(COMPONENT_ID_PATTERN, COMPONENT_ID_ERROR),
		component: z.string("Each component requires a component type.").min(1),
	})
	.passthrough();

const componentsSchema = z.array(componentItemSchema).max(128);
const surfaceIdSchema = z.string().min(1).max(100);
const requestSchema = z
	.object({
		title: z.string().trim().min(1).max(200),
		messages: z
			.array(
				// Single strict object keeps schema feedback pinned to the first bad field path.
				z
					.object({
						version: z.literal("1.0"),
						createSurface: z
							.object({
								surfaceId: surfaceIdSchema,
								catalogId: z.enum([
									A2UI_CATALOG_ID,
									A2UI_LEGACY_CATALOG_ID,
								]),
								components: componentsSchema.optional(),
								dataModel: z
									.record(z.string(), z.unknown())
									.optional(),
							})
							.strict()
							.optional(),
						updateComponents: z
							.object({
								surfaceId: surfaceIdSchema,
								components: componentsSchema,
							})
							.strict()
							.optional(),
						updateDataModel: z
							.object({
								surfaceId: surfaceIdSchema,
								path: z.string().optional(),
								value: z.unknown().optional(),
							})
							.strict()
							.optional(),
						deleteSurface: z
							.object({ surfaceId: surfaceIdSchema })
							.strict()
							.optional(),
					})
					.strict()
					.refine(
						(message) =>
							MESSAGE_KINDS.filter((kind) => kind in message)
								.length === 1,
						`Each message needs exactly one of ${MESSAGE_KINDS.join(", ")}.`,
					),
			)
			.min(1)
			.max(32),
	})
	.strict();

/** Returns true when a surface already opens with a prominent Heading or h1-h3 Text node. */
export function surfaceHasOwnHeading(
	surface: SurfaceModel<ReactCatalogComponent>,
): boolean {
	const root = surface.componentsModel.get(surface.rootId);
	if (!root) {
		return false;
	}
	if (root.type === "Heading") {
		return true;
	}
	if (
		root.type === "Column" &&
		Array.isArray(root.properties.children) &&
		typeof root.properties.children[0] === "string"
	) {
		const first = surface.componentsModel.get(root.properties.children[0]);
		if (!first) {
			return false;
		}
		if (first.type === "Heading") {
			return true;
		}
		if (
			first.type === "Text" &&
			typeof first.properties.variant === "string" &&
			["h1", "h2", "h3"].includes(first.properties.variant)
		) {
			return true;
		}
	}
	return false;
}

function inspectA2uiSafety(value: unknown, depth = 0): void {
	if (depth > 20) {
		throw new Error("The interface is nested too deeply.");
	}
	if (!value || typeof value !== "object") {
		return;
	}
	for (const [key, entry] of Object.entries(value)) {
		if (FORBIDDEN_A2UI_KEYS.has(key)) {
			throw new Error("The interface contains an unsupported operation.");
		}
		inspectA2uiSafety(entry, depth + 1);
	}
}

interface BoundInputInfo {
	type: string;
	min?: number;
}

function contextKeyForPath(path: string, usedKeys: Set<string>): string | null {
	const raw = path.startsWith("/") ? path.slice(1) : path;
	if (!raw) {
		return null;
	}
	const base = raw.replaceAll("/", "_");
	if (FORBIDDEN_A2UI_KEYS.has(base)) {
		return null;
	}
	let candidate = base;
	let suffix = 2;
	while (usedKeys.has(candidate)) {
		candidate = `${base}_${suffix}`;
		suffix += 1;
	}
	usedKeys.add(candidate);
	return candidate;
}

function defaultValueForInput(info: BoundInputInfo): unknown {
	switch (info.type) {
		case "ChoicePicker":
			return [];
		case "CheckBox":
			return false;
		case "Slider":
			return typeof info.min === "number" ? info.min : 0;
		default:
			return "";
	}
}

function coerceBoundValue(type: string, value: unknown): unknown {
	if (type === "ChoicePicker") {
		if (value === "" || value === null) {
			return [];
		}
		if (typeof value === "string") {
			return [value];
		}
	}
	return value;
}

function normalizeChoiceOptions(options: unknown): unknown {
	if (!Array.isArray(options)) {
		return options;
	}
	return options.map((option) => {
		if (typeof option === "string") {
			const trimmed = option.trim();
			if (trimmed) {
				return { label: trimmed, value: trimmed };
			}
		}
		return option;
	});
}

function cloneJsonObject<T>(value: T): T {
	if (typeof structuredClone === "function") {
		return structuredClone(value);
	}
	return JSON.parse(JSON.stringify(value)) as T;
}

function normalizeA2uiMessages(rawMessages: unknown): unknown {
	if (!Array.isArray(rawMessages)) {
		return rawMessages;
	}
	const messages = cloneJsonObject(rawMessages) as unknown[];
	const boundBySurface = new Map<string, Map<string, BoundInputInfo>>();
	const firstCreateBySurface = new Map<string, Record<string, unknown>>();

	const recordBound = (
		surfaceId: string,
		comp: Record<string, unknown>,
	): void => {
		const compType = comp.component;
		if (typeof compType !== "string" || !BOUND_INPUT_TYPES.has(compType)) {
			return;
		}
		if (isRecord(comp.value)) {
			if (
				typeof comp.value.path === "string" &&
				comp.value["@path"] === undefined
			) {
				const { path, ...rest } = comp.value;
				comp.value = { ...rest, "@path": path };
			}
			if (
				typeof comp.value["@path"] === "string" &&
				comp.value["@path"].startsWith("/")
			) {
				let surfaceMap = boundBySurface.get(surfaceId);
				if (!surfaceMap) {
					surfaceMap = new Map();
					boundBySurface.set(surfaceId, surfaceMap);
				}
				surfaceMap.set(comp.value["@path"], {
					type: compType,
					min: typeof comp.min === "number" ? comp.min : undefined,
				});
			}
		}
	};

	const normalizeComponent = (
		surfaceId: string,
		comp: Record<string, unknown>,
	): void => {
		recordBound(surfaceId, comp);
		if (comp.component === "ChoicePicker" && Array.isArray(comp.options)) {
			comp.options = normalizeChoiceOptions(comp.options);
		}
		if (
			comp.component === "Heading" &&
			(comp.level === 1 || comp.level === 2 || comp.level === 3)
		) {
			comp.level = `h${comp.level}`;
		}
		if (
			comp.component === "ComparisonTable" &&
			comp.options === undefined &&
			Array.isArray(comp.optionNames)
		) {
			comp.options = comp.optionNames;
			delete comp.optionNames;
		}
	};

	for (const entry of messages) {
		if (!isRecord(entry)) {
			continue;
		}
		if (
			isRecord(entry.createSurface) &&
			typeof entry.createSurface.surfaceId === "string"
		) {
			const surfaceId = entry.createSurface.surfaceId;
			if (!firstCreateBySurface.has(surfaceId)) {
				firstCreateBySurface.set(surfaceId, entry.createSurface);
			}
			if (Array.isArray(entry.createSurface.components)) {
				for (const comp of entry.createSurface.components) {
					if (isRecord(comp)) {
						normalizeComponent(surfaceId, comp);
					}
				}
			}
		}
		if (
			isRecord(entry.updateComponents) &&
			typeof entry.updateComponents.surfaceId === "string" &&
			Array.isArray(entry.updateComponents.components)
		) {
			const surfaceId = entry.updateComponents.surfaceId;
			for (const comp of entry.updateComponents.components) {
				if (isRecord(comp)) {
					normalizeComponent(surfaceId, comp);
				}
			}
		}
	}

	const normalizeButtonAction = (
		surfaceId: string,
		comp: Record<string, unknown>,
	): void => {
		const action = comp.action;
		if (comp.component !== "Button" || !isRecord(action)) {
			return;
		}
		let event = action.event;
		if (typeof event === "string") {
			const trimmed = event.trim();
			if (trimmed) {
				event = { name: trimmed };
				comp.action = { ...action, event };
			}
		}
		if (isRecord(event) && event.context === undefined) {
			const boundInputs = boundBySurface.get(surfaceId);
			if (boundInputs && boundInputs.size > 0) {
				const usedKeys = new Set<string>();
				const autoContext: Record<string, { "@path": string }> = {};
				for (const path of boundInputs.keys()) {
					const key = contextKeyForPath(path, usedKeys);
					if (key) {
						autoContext[key] = { "@path": path };
					}
				}
				if (Object.keys(autoContext).length > 0) {
					comp.action = {
						...action,
						event: { ...event, context: autoContext },
					};
				}
			}
		}
	};

	for (const entry of messages) {
		if (!isRecord(entry)) {
			continue;
		}
		if (
			isRecord(entry.createSurface) &&
			typeof entry.createSurface.surfaceId === "string" &&
			Array.isArray(entry.createSurface.components)
		) {
			const surfaceId = entry.createSurface.surfaceId;
			for (const comp of entry.createSurface.components) {
				if (isRecord(comp)) {
					normalizeButtonAction(surfaceId, comp);
				}
			}
		}
		if (
			isRecord(entry.updateComponents) &&
			typeof entry.updateComponents.surfaceId === "string" &&
			Array.isArray(entry.updateComponents.components)
		) {
			const surfaceId = entry.updateComponents.surfaceId;
			for (const comp of entry.updateComponents.components) {
				if (isRecord(comp)) {
					normalizeButtonAction(surfaceId, comp);
				}
			}
		}
	}

	const initializedBySurface = new Map<string, Set<string>>();
	const markInitialized = (surfaceId: string, path: string): void => {
		let set = initializedBySurface.get(surfaceId);
		if (!set) {
			set = new Set();
			initializedBySurface.set(surfaceId, set);
		}
		set.add(path);
	};

	for (const entry of messages) {
		if (!isRecord(entry)) {
			continue;
		}
		if (
			isRecord(entry.createSurface) &&
			typeof entry.createSurface.surfaceId === "string" &&
			isRecord(entry.createSurface.dataModel)
		) {
			const surfaceId = entry.createSurface.surfaceId;
			const boundInputs = boundBySurface.get(surfaceId);
			for (const [key, val] of Object.entries(
				entry.createSurface.dataModel,
			)) {
				if (FORBIDDEN_A2UI_KEYS.has(key)) {
					continue;
				}
				const pointer = `/${key}`;
				const binding = boundInputs?.get(pointer);
				if (binding) {
					entry.createSurface.dataModel[key] = coerceBoundValue(
						binding.type,
						val,
					);
				}
				markInitialized(surfaceId, pointer);
			}
		}
		if (
			isRecord(entry.updateDataModel) &&
			typeof entry.updateDataModel.surfaceId === "string"
		) {
			const surfaceId = entry.updateDataModel.surfaceId;
			const boundInputs = boundBySurface.get(surfaceId);
			const targetPath = entry.updateDataModel.path;
			if (
				(targetPath === undefined ||
					targetPath === "" ||
					targetPath === "/") &&
				isRecord(entry.updateDataModel.value)
			) {
				for (const [key, val] of Object.entries(
					entry.updateDataModel.value,
				)) {
					if (FORBIDDEN_A2UI_KEYS.has(key)) {
						continue;
					}
					const pointer = `/${key}`;
					const binding = boundInputs?.get(pointer);
					if (binding) {
						entry.updateDataModel.value[key] = coerceBoundValue(
							binding.type,
							val,
						);
					}
					markInitialized(surfaceId, pointer);
				}
			} else if (
				typeof targetPath === "string" &&
				targetPath.startsWith("/")
			) {
				const binding = boundInputs?.get(targetPath);
				if (binding) {
					entry.updateDataModel.value = coerceBoundValue(
						binding.type,
						entry.updateDataModel.value,
					);
				}
				markInitialized(surfaceId, targetPath);
			}
		}
	}

	for (const [surfaceId, boundInputs] of boundBySurface.entries()) {
		const createSurface = firstCreateBySurface.get(surfaceId);
		if (!createSurface) {
			continue;
		}
		const initialized = initializedBySurface.get(surfaceId);
		for (const [path, info] of boundInputs.entries()) {
			if (initialized?.has(path)) {
				continue;
			}
			const segment = path.slice(1);
			if (
				!segment ||
				segment.includes("/") ||
				FORBIDDEN_A2UI_KEYS.has(segment)
			) {
				continue;
			}
			if (!isRecord(createSurface.dataModel)) {
				createSurface.dataModel = {};
			}
			(createSurface.dataModel as Record<string, unknown>)[segment] =
				defaultValueForInput(info);
			markInitialized(surfaceId, path);
		}
	}

	return messages;
}

function cleanWebCoreErrorMessage(message: string): string {
	return message.replace(
		/;\s*(?:createSurface|updateComponents|updateDataModel|deleteSurface|callRendererFunction|agentFunctionResponse|root):[\s\S]*$/,
		"",
	);
}

/**
 * Validate a bounded A2UI 1.0 payload and let the official SDK resolve its graph and bindings.
 * Errors returned here are passed back to the agent so it can repair invalid markup.
 */
export function createA2uiProcessor(
	serialized: string,
	onAction: (action: ActionPayload) => void,
	options: A2uiProcessorOptions = {},
): { title: string; processor: MessageProcessor<ReactCatalogComponent> } {
	const requireButton = options.requireButton ?? true;
	if (new TextEncoder().encode(serialized).length > 65_536) {
		throw new Error("The interface exceeds the 64 KiB limit.");
	}
	const input: unknown = JSON.parse(serialized);
	if (isRecord(input) && typeof input.messages === "string") {
		const text = input.messages;
		try {
			input.messages = JSON.parse(text) as unknown;
		} catch (error) {
			const reason =
				error instanceof Error
					? error.message
					: "it could not be parsed";
			const end = Number(/position (\d+)/.exec(reason)?.[1]);
			throw new Error(
				`messages is not valid JSON: ${reason}${end ? `, right after ${text.slice(Math.max(0, end - 60), end)}` : ""}`,
			);
		}
	}
	if (isRecord(input) && Array.isArray(input.messages)) {
		inspectA2uiSafety(input.messages);
		input.messages = normalizeA2uiMessages(input.messages);
	}
	const parsed = requestSchema.safeParse(input);
	if (!parsed.success) {
		throw new Error(
			parsed.error.issues
				.map(
					(issue) =>
						`${issue.path.join(".") || "arguments"}: ${issue.message}`,
				)
				.join("; "),
		);
	}
	const request = parsed.data;
	let count = 0;
	for (const message of request.messages) {
		count +=
			(message.createSurface?.components?.length ?? 0) +
			(message.updateComponents?.components.length ?? 0);
	}
	if (count > 128) {
		throw new Error("The interface has too many components.");
	}
	inspectA2uiSafety(request.messages);
	const processor = new MessageProcessor<ReactCatalogComponent>(
		[catalog, legacyCatalog],
		onAction,
		{
			version: "1.0",
			validationConfig: {
				targetVersion: "1.0",
				maxDepth: 16,
				allowedMessages: [...MESSAGE_KINDS],
			},
		},
	);
	try {
		const errors = processor.processMessagesWithErrors(request.messages);
		if (errors[0]) {
			throw new Error(cleanWebCoreErrorMessage(errors[0].error.message));
		}
		if (processor.getSurfaces().size !== 1) {
			throw new Error("The interface must contain exactly one surface.");
		}
		const surface = processor.getSurfaces().values().next().value;
		if (!surface) {
			throw new Error("The interface is missing its surface.");
		}
		const visited = new Set<string>();
		let hasButton = false;
		let current = surface.rootId;
		const visit = (id: string, depth: number): void => {
			current = id;
			if (depth > 16 || visited.has(id)) {
				throw new Error(
					"Use a tree of unique component IDs, at most 16 levels deep.",
				);
			}
			visited.add(id);
			const component = surface.componentsModel.get(id);
			if (!component) {
				throw new Error(`Missing component: ${id}.`);
			}
			const props: Record<string, unknown> = component.properties;
			if (
				component.type === "Row" ||
				component.type === "Column" ||
				component.type === "List" ||
				component.type === "Grid"
			) {
				if (
					!Array.isArray(props.children) ||
					!props.children.every((child) => typeof child === "string")
				) {
					throw new Error(
						"Rows, columns, grids, and lists require a fixed array of child IDs.",
					);
				}
				for (const child of props.children) {
					visit(child, depth + 1);
				}
			} else if (component.type === "Card") {
				if (typeof props.child !== "string") {
					throw new Error("A card child must be a component ID.");
				}
				visit(props.child, depth + 1);
			} else if (component.type === "Tabs") {
				if (!Array.isArray(props.tabs) || props.tabs.length === 0) {
					throw new Error("Tabs require a non-empty tabs array.");
				}
				for (const tab of props.tabs) {
					if (!isRecord(tab) || typeof tab.child !== "string") {
						throw new Error(
							"Each tab requires a child component ID.",
						);
					}
					visit(tab.child, depth + 1);
				}
			} else if (component.type === "Button") {
				if (typeof props.child === "string") {
					const labelNode = surface.componentsModel.get(props.child);
					if (
						labelNode?.type !== "Text" ||
						typeof labelNode.properties.text !== "string" ||
						!labelNode.properties.text.trim()
					) {
						throw new Error(
							"Each button needs a Text child with a visible label.",
						);
					}
					visit(props.child, depth + 1);
				} else if (
					typeof props.label !== "string" ||
					!props.label.trim()
				) {
					throw new Error(
						"Each button needs a visible Text child or nonempty label.",
					);
				}
				hasButton = true;
			}
			if (
				[
					"TextField",
					"CheckBox",
					"ChoicePicker",
					"Slider",
					"DateTimeInput",
				].includes(component.type)
			) {
				if (typeof props.label !== "string" || !props.label.trim()) {
					throw new Error("Each input needs a visible label.");
				}
				if (
					!isRecord(props.value) ||
					typeof props.value["@path"] !== "string" ||
					!props.value["@path"].startsWith("/")
				) {
					throw new Error(
						"Bind each input value to an absolute @path in the data model.",
					);
				}
				const value: unknown = surface.dataModel.get(
					props.value["@path"],
				);
				const valid =
					component.type === "CheckBox"
						? typeof value === "boolean"
						: component.type === "Slider"
							? typeof value === "number" &&
								Number.isFinite(value)
							: component.type === "ChoicePicker"
								? Array.isArray(value) &&
									value.every(
										(entry) => typeof entry === "string",
									)
								: typeof value === "string";
				if (!valid) {
					throw new Error(
						'Initialize its value in the data model with the right type: a string array for ChoicePicker ([] or ["value"], even for one choice), true or false for CheckBox, a number for Slider, a string for the others.',
					);
				}
				if (
					component.type === "TextField" &&
					props.variant === "obscured"
				) {
					throw new Error("Password inputs are not supported.");
				}
				if (component.type === "Slider") {
					const min = typeof props.min === "number" ? props.min : 0;
					const max = props.max;
					const steps = props.steps;
					if (
						typeof max !== "number" ||
						!Number.isFinite(max - min) ||
						max <= min ||
						typeof value !== "number" ||
						value < min ||
						value > max ||
						(steps !== undefined &&
							(typeof steps !== "number" ||
								!Number.isSafeInteger(steps) ||
								steps < 1))
					) {
						throw new Error(
							"A slider needs a value within its increasing range and positive integer steps.",
						);
					}
					if (typeof steps === "number") {
						const position = ((value - min) / (max - min)) * steps;
						if (
							Math.abs(position - Math.round(position)) >
							Number.EPSILON * Math.max(1, Math.abs(position)) * 8
						) {
							throw new Error(
								"The slider value must align with its steps.",
							);
						}
					}
				}
				if (
					component.type === "TextField" &&
					props.variant === "number" &&
					value !== "" &&
					(typeof value !== "string" ||
						!/^-?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(
							value,
						) ||
						!Number.isFinite(Number(value)))
				) {
					throw new Error(
						"Initialize a number input with a numeric string or an empty string.",
					);
				}
				if (
					component.type === "TextField" &&
					props.variant !== "longText" &&
					typeof value === "string" &&
					/[\r\n]/.test(value)
				) {
					throw new Error("Use longText for multiline input values.");
				}
				if (component.type === "DateTimeInput") {
					if (
						props.enableDate !== true &&
						props.enableTime !== true
					) {
						throw new Error(
							"Enable date or time on a date/time input.",
						);
					}
					if (typeof value === "string" && value !== "") {
						const parts = value.split("T");
						const date = props.enableDate ? parts[0] : undefined;
						const time = props.enableTime
							? parts[props.enableDate ? 1 : 0]
							: undefined;
						if (
							parts.length !==
								(props.enableDate && props.enableTime
									? 2
									: 1) ||
							(props.enableDate &&
								(!date ||
									date.startsWith("0000") ||
									!z.iso.date().safeParse(date).success)) ||
							(props.enableTime &&
								(!time ||
									!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)))
						) {
							throw new Error(
								"Use a valid local date (YYYY-MM-DD), time (HH:mm), or both separated by T.",
							);
						}
					}
				}
				if (component.type === "ChoicePicker") {
					const options = props.options;
					const optionValues = new Set<string>();
					if (
						!Array.isArray(options) ||
						options.length < 1 ||
						options.length > 50
					) {
						throw new Error("Use between 1 and 50 choices.");
					}
					for (const option of options) {
						if (
							!isRecord(option) ||
							typeof option.label !== "string" ||
							!option.label.trim() ||
							typeof option.value !== "string" ||
							!option.value ||
							optionValues.has(option.value)
						) {
							throw new Error(
								"Each choice needs a visible label and a unique nonempty value.",
							);
						}
						optionValues.add(option.value);
					}
					if (
						!Array.isArray(value) ||
						value.some((entry) => !optionValues.has(entry)) ||
						new Set(value).size !== value.length ||
						(props.variant !== "multipleSelection" &&
							value.length > 1)
					) {
						throw new Error(
							"Initialize choices with available values and at most one value for single selection.",
						);
					}
				}
			}
		};
		try {
			visit(surface.rootId, 1);
		} catch (error) {
			throw new Error(
				`Component ${current}: ${error instanceof Error ? error.message : String(error)}`,
			);
		}
		if (visited.size !== surface.componentsModel.size) {
			for (const id of surface.componentsModel.keys()) {
				if (!visited.has(id)) {
					throw new Error(
						`Component ${id} must be reachable from ${surface.rootId}.`,
					);
				}
			}
		}
		if (requireButton && !hasButton) {
			throw new Error("Include a labeled button to send the response.");
		}
		return { title: request.title, processor };
	} catch (error) {
		processor.dispose();
		throw error;
	}
}
