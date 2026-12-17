import { describe, expect, it } from "vitest";
import { JEV_MODEL_VERSIONS } from "@/components/import/model/jev-model-import.constants";
import {
	type FieldDefinition,
	IMPORTABLE_MODELS,
	MODEL_VERSIONS,
	type ModelVersionDefinition,
} from "@/components/import/model/model-import.constants";
import {
	buildModelMetadataFields,
	getStaticModelMetadataLookup,
	mergeModelMetadataFields,
} from "./model-import.page";

const GPT_5: ModelVersionDefinition = {
	name: "gpt-5",
	display: "GPT-5",
	icon: "/src/assets/img/OPEN_AI.svg",
};

const GPT_5_STATIC_METADATA = {
	description: "A model for coding, reasoning, and agentic workflows.",
	input_modalities: ["text", "image", "pdf"],
	output_modalities: ["text"],
	context_length: 400000,
	max_input_tokens: 272000,
	max_output_tokens: 128000,
	family: "gpt",
	attachment: true,
	reasoning: true,
	tool_call: true,
	structured_output: true,
	temperature: false,
	knowledge_cutoff: "2024-09-30",
	release_date: "2025-08-07",
	supported_parameters: ["reasoning_effort", "tools"],
	reasoning_config: {
		default_effort: "high",
		default_enabled: false,
		mandatory: false,
		supported_efforts: ["max", "high", "medium", "low"],
		supports_max_tokens: true,
	},
	benchmarks: [{ name: "SWE-Bench", score: 74.9 }],
};

const OTHER_OPENAI: ModelVersionDefinition = {
	name: "other-openai",
	display: "Other",
	icon: "/src/assets/img/OPEN_AI.svg",
};

const getField = (fields: FieldDefinition[], key: string) => {
	const field = fields.find((candidate) => candidate.key === key);
	expect(field, `${key} field should exist`).toBeDefined();
	return field as FieldDefinition;
};

describe("static model metadata defaults", () => {
	it.each(JEV_MODEL_VERSIONS)(
		"does not apply generative-model catalog metadata to $name",
		(model) => {
			expect(getStaticModelMetadataLookup(model)).toBeNull();
			expect(getStaticModelMetadataLookup(model, "gpt-5")).toBeNull();
		},
	);

	it("looks up models using the catalog model key", () => {
		expect(getStaticModelMetadataLookup(GPT_5)).toEqual({
			key: "gpt-5",
			modelId: "gpt-5",
		});
	});

	it("ignores a resolved catalog key for a card that names its own model", () => {
		expect(
			getStaticModelMetadataLookup(GPT_5, "claude-sonnet-4-5"),
		).toEqual({
			key: "gpt-5",
			modelId: "gpt-5",
		});
	});

	it("has nothing to look up for an Other card until an entry resolves", () => {
		expect(getStaticModelMetadataLookup(OTHER_OPENAI)).toBeNull();
		expect(getStaticModelMetadataLookup(OTHER_OPENAI, null)).toBeNull();
		expect(getStaticModelMetadataLookup(OTHER_OPENAI, "   ")).toBeNull();
	});

	it("looks up the resolved catalog entry for an Other card", () => {
		expect(getStaticModelMetadataLookup(OTHER_OPENAI, "gpt-5")).toEqual({
			key: "gpt-5",
			modelId: "gpt-5",
		});
	});

	it("maps GPT-5 metadata into visible defaults and persisted hidden fields", () => {
		const metadataFields = buildModelMetadataFields(
			"OpenAI",
			GPT_5,
			GPT_5_STATIC_METADATA,
		);
		const fields: FieldDefinition[] = [
			{
				key: "CONTEXT_WINDOW",
				label: "Context Window",
				type: "number",
				required: true,
				category: "Settings",
				default: 128000,
				helperText: "Existing field settings are preserved.",
			},
			{
				key: "MAX_TOKENS",
				label: "Max Tokens",
				type: "number",
				required: true,
				category: "Settings",
				default: 64000,
			},
		];
		const advanced: FieldDefinition[] = [];

		mergeModelMetadataFields(fields, advanced, metadataFields);

		expect(getField(fields, "CONTEXT_WINDOW")).toMatchObject({
			default: 400000,
			helperText: "Existing field settings are preserved.",
		});
		expect(getField(fields, "CAPABILITY").default).toBe("TEXT_GENERATION");
		expect(getField(fields, "DESCRIPTION")).toMatchObject({
			type: "textarea",
			category: "General",
			default: GPT_5_STATIC_METADATA.description,
		});
		expect(getField(fields, "INPUT_MODALITIES").default).toEqual([
			"TEXT",
			"IMAGE",
			"PDF",
		]);
		expect(getField(fields, "INPUT_MODALITIES").warningOptions).toEqual([
			"AUDIO",
			"VIDEO",
		]);
		expect(getField(fields, "OUTPUT_MODALITIES").default).toEqual(["TEXT"]);
		expect(getField(fields, "OUTPUT_MODALITIES").warningOptions).toEqual([
			"IMAGE",
			"AUDIO",
			"VIDEO",
			"PDF",
		]);
		expect(getField(fields, "MAX_TOKENS").default).toBe(128000);
		expect(getField(fields, "MAX_INPUT_TOKENS").default).toBe(272000);
		expect(getField(fields, "FAMILY").default).toBe("gpt");
		expect(getField(fields, "ATTACHMENT").default).toBe(true);
		expect(getField(fields, "REASONING").default).toBe(true);
		expect(getField(fields, "TOOL_CALL").default).toBe(true);
		expect(getField(fields, "STRUCTURED_OUTPUT").default).toBe(true);
		expect(getField(fields, "TEMPERATURE").default).toBe(false);
		expect(getField(fields, "KNOWLEDGE_CUTOFF").default).toBe("2024-09-30");
		expect(getField(fields, "RELEASE_DATE").default).toBe("2025-08-07");
		expect(getField(fields, "SUPPORTED_PARAMETERS").default).toBe(
			JSON.stringify(GPT_5_STATIC_METADATA.supported_parameters),
		);
		// A config that names efforts gets the visible editor, holding the
		// config object itself - it is only stringified on submit.
		expect(getField(fields, "REASONING_CONFIG")).toMatchObject({
			type: "reasoning-config",
			default: GPT_5_STATIC_METADATA.reasoning_config,
		});
		// The reasoning editor sits above Built-in Tools on the form.
		const keys = fields.map((field) => field.key);
		expect(keys.indexOf("REASONING_CONFIG")).toBeLessThan(
			keys.indexOf("BUILTIN_TOOLS"),
		);
		expect(getField(fields, "BENCHMARKS").default).toBe(
			JSON.stringify(GPT_5_STATIC_METADATA.benchmarks),
		);
	});

	it("warns on no modality when static metadata is unavailable", () => {
		const fields = buildModelMetadataFields("OpenAI", GPT_5, null);

		expect(
			getField(fields, "INPUT_MODALITIES").warningOptions,
		).toBeUndefined();
		expect(
			getField(fields, "OUTPUT_MODALITIES").warningOptions,
		).toBeUndefined();
		expect(
			fields.some((field) => field.key === "SUPPORTED_PARAMETERS"),
		).toBe(false);
		expect(fields.some((field) => field.key === "REASONING_CONFIG")).toBe(
			false,
		);
		expect(getField(fields, "DESCRIPTION").default).toBe("");
	});

	it.each([
		["meta/llama-3.1-8b-instruct", "META"],
		["nvidia/nemotron", "NVIDIA"],
		["mistralai/mistral-small", "MISTRAL_AI"],
		["poolside/laguna-xs-2.1", "OTHER"],
		["other-nvidia-nim-model", "OTHER"],
	])("keeps the NIM host separate from the maker of %s", (name, maker) => {
		const fields = buildModelMetadataFields(
			"NVIDIA NIM",
			{ name, display: name, icon: "", modelBrand: "NEMO" },
			null,
		);

		expect(getField(fields, "MODEL_PROVIDER").default).toBe(maker);
		expect(getField(fields, "SERVING_PROVIDER").default).toBe("NVIDIA_NIM");
		expect(getField(fields, "INPUT_MODALITIES").default).toEqual(["TEXT"]);
		for (const key of ["REASONING", "TOOL_CALL", "STRUCTURED_OUTPUT"]) {
			expect(fields.some((field) => field.key === key)).toBe(false);
		}
	});

	it.each([
		["xAI", "XAI"],
		["Azure OpenAI", "AZURE_OPENAI"],
		["Google Gemini", "GOOGLE_VERTEX"],
	])("names xAI as the maker of a Grok model on %s", (provider, host) => {
		const fields = buildModelMetadataFields(
			provider,
			{
				name: "grok-4.7",
				display: "Grok 4.7",
				icon: "",
				modelBrand: "GROK",
			},
			null,
		);

		expect(getField(fields, "MODEL_PROVIDER").default).toBe("XAI");
		expect(getField(fields, "SERVING_PROVIDER").default).toBe(host);
	});

	it("starts from the card's own token limits when it has them", () => {
		const fields = buildModelMetadataFields(
			"OpenAI",
			{
				...GPT_5,
				hostTokenLimits: { maxTokens: 1000, contextWindow: 2000 },
			},
			GPT_5_STATIC_METADATA,
		);

		expect(getField(fields, "MAX_TOKENS").default).toBe(1000);
		expect(getField(fields, "CONTEXT_WINDOW").default).toBe(2000);
	});

	it("starts from the card's own input types when it has them", () => {
		const fields = buildModelMetadataFields(
			"Google Gemini",
			{
				name: "mistral-medium-3",
				display: "Mistral Medium 3",
				icon: "",
				modelBrand: "MISTRAL_AI",
				hostInputModalities: ["TEXT", "IMAGE"],
			},
			{ input_modalities: ["text", "image", "pdf"] },
		);

		const input = getField(fields, "INPUT_MODALITIES");
		expect(input.default).toEqual(["TEXT", "IMAGE"]);
		expect(input.warningOptions).toContain("PDF");
		expect(getField(fields, "MODEL_PROVIDER").default).toBe("MISTRAL_AI");
	});

	it("reads a reranking card as a reranking model", () => {
		const fields = buildModelMetadataFields(
			"NVIDIA NIM",
			{
				name: "other-nvidia-nim-reranking-model",
				display: "Other NVIDIA NIM Reranking Model",
				icon: "/src/assets/img/NEMO.png",
				modelType: "reranking",
			},
			null,
		);

		expect(getField(fields, "CAPABILITY").default).toBe("RERANKING");
	});

	it("has a form for every card that can be picked", () => {
		const missing = Object.entries(MODEL_VERSIONS).flatMap(
			([providerName, cards]) => {
				const formTypes = IMPORTABLE_MODELS.providers
					.find(({ name }) => name === providerName)
					?.types.flatMap(({ model_types }) => model_types);
				return cards
					.filter(
						(card) =>
							!card.disable &&
							!formTypes?.includes(
								card.modelType ??
									(card.embedding ? "embedding" : "llm"),
							),
					)
					.map((card) => `${providerName}: ${card.name}`);
			},
		);

		expect(missing).toEqual([]);
	});

	it("uses individual NIM model capabilities without assuming OpenAI features", () => {
		const reasoningConfig = { default_enabled: true, mandatory: false };
		const fields = buildModelMetadataFields("NVIDIA NIM", null, {
			input_modalities: ["text"],
			output_modalities: ["text"],
			reasoning: true,
			tool_call: true,
			structured_output: false,
			temperature: false,
			reasoning_config: reasoningConfig,
			supported_parameters: ["tools", "chat_template_kwargs"],
		});

		expect(getField(fields, "REASONING").default).toBe(true);
		expect(getField(fields, "TOOL_CALL").default).toBe(true);
		expect(getField(fields, "STRUCTURED_OUTPUT").default).toBe(false);
		expect(getField(fields, "TEMPERATURE").default).toBe(false);
		expect(getField(fields, "REASONING_CONFIG").default).toBe(
			JSON.stringify(reasoningConfig),
		);
		expect(getField(fields, "SUPPORTED_PARAMETERS").default).toBe(
			JSON.stringify(["tools", "chat_template_kwargs"]),
		);
	});

	it.each(["OpenAI", "Azure OpenAI"])(
		"preserves %s connection defaults",
		(providerName) => {
			const provider = IMPORTABLE_MODELS.providers.find(
				(candidate) => candidate.name === providerName,
			);
			const fields = provider?.types.find((type) =>
				type.model_types.includes("llm"),
			)?.fields as FieldDefinition[];

			expect(getField(fields, "CHAT_TYPE").default).toBe("responses");
			expect(getField(fields, "CHAT_TYPE").options).toEqual([
				"chat-completion",
				"responses",
			]);
			expect(getField(fields, "INIT_MODEL_ENGINE").default).not.toContain(
				"preserve_reasoning_content",
			);
			expect(
				fields.some((field) => field.key === "CHAT_REASONING_MODE"),
			).toBe(false);
		},
	);
});
