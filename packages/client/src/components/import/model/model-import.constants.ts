// Removed unused import (was: import { link } from "fs");
// biome-ignore-all lint/suspicious/noTemplateCurlyInString: TODO
import type { ReasoningConfig } from "@/components/engine/engine-metadata-display";
import {
	CATALOG_NAME_KEY,
	CATALOG_NAME_PATTERN_RULE,
} from "@/components/import/shared/import-form.constants";
import {
	JEV_CATEGORY_TEXT,
	JEV_MODEL_VERSIONS,
	JEV_PROVIDER,
} from "./jev-model-import.constants";

type FieldType =
	| "text"
	| "hidden"
	| "password"
	| "url"
	| "select"
	| "number"
	| "boolean"
	| "multiselect"
	| "textarea"
	| "file-upload"
	| "builtin-tools"
	| "router-config"
	| "reasoning-config";

type categoryType = "General" | "Credentials" | "Settings";

interface FieldRules {
	pattern: {
		value: RegExp;
		message: string;
	};
	custom_rules: {
		value: string;
		message: string;
	};
}

export interface FieldDefinition {
	key: string;
	label: string;
	type: FieldType;
	required: boolean;
	category: categoryType;
	// optional extras seen in the constants
	value?: string | string[];
	options?: string[];
	/**
	 * Options the model catalog does not list for this field. Still selectable -
	 * choosing one only surfaces an advisory note, since the catalog is
	 * hand-maintained and a deployment can legitimately differ from it.
	 */
	warningOptions?: string[];
	optionLabels?: Record<string, string>;
	disabled?: boolean;
	/**
	 * A "reasoning-config" field carries the model catalog's reasoning config
	 * here, which is both the starting value and the list of efforts on offer.
	 */
	default?:
		| string
		| string[]
		| number
		| boolean
		| RouterConfigFormValue
		| ReasoningConfig;
	rules?: FieldRules;
	helperText?: string;
}

interface ModelTypeDefinition {
	model_types: string[]; // e.g. ["llm"] | ["embedding"] | ["reranking"]
	fields: FieldDefinition[];
	advanced: FieldDefinition[];
}

interface ProviderDefinition {
	name: string;
	types: ModelTypeDefinition[];
}

export interface ImportableModels {
	providers: ProviderDefinition[];
}

interface CategoryText {
	General: string;
	Settings: string;
	Credentials: string;
}

export interface CategoryTexts {
	[provider: string]: CategoryText;
}

export interface ModelFieldOverride {
	key: string;
	remove?: boolean;
	patch?: Partial<FieldDefinition>;
	replace?: FieldDefinition;
}

export interface AppendedModelField {
	field: FieldDefinition;
	insertAfterKey?: string;
}

export interface ModelFormConfig {
	fieldOverrides?: ModelFieldOverride[];
	appendFields?: AppendedModelField[];
	advancedFieldOverrides?: ModelFieldOverride[];
	appendAdvancedFields?: AppendedModelField[];
}

export interface ModelVersionDefinition {
	name: string;
	display: string;
	icon: string;
	modelBrand?: string;
	description?: string;
	link?: string;
	embedding?: boolean;
	disable?: boolean;
	audio?: boolean;
	image?: boolean;
	/** Selects the provider's form schema; older cards infer it from embedding. */
	modelType?: "llm" | "embedding" | "reranking" | "evaluation";
	/**
	 * Skip generative-model metadata lookups and fields for engines such as
	 * model routers and TypeSafe evaluations, where they do not apply.
	 */
	skipCatalogMetadata?: boolean;
	/**
	 * The token limits the form starts with, in place of the model catalog's. The
	 * catalog holds one pair per model, and some hosts allow less.
	 */
	hostTokenLimits?: { maxTokens: number; contextWindow: number };
	/**
	 * What the model takes as input on this host, in place of the model catalog's
	 * list. The platform sends any other document as its text.
	 */
	hostInputModalities?: string[];
	formConfig?: ModelFormConfig;
}

export type ModelVersionsByProvider = Record<string, ModelVersionDefinition[]>;
export const UNKNOWN_MODEL_BRAND = "HUGGINGFACE";

const OTHER_MODEL_FORM_CONFIG_BY_PROVIDER: Record<string, ModelFormConfig> = {
	OpenAI: {
		fieldOverrides: [
			{
				key: "MODEL",
				patch: { default: "", value: "", disabled: false },
			},
			{
				key: "INIT_MODEL_ENGINE",
				patch: { disabled: false },
			},
		],
	},
	"Google Gemini": {
		fieldOverrides: [
			{
				key: "MODEL",
				patch: { default: "", value: "", disabled: false },
			},
			{
				key: "INIT_MODEL_ENGINE",
				patch: { disabled: false },
			},
		],
	},
	"Azure OpenAI": {
		fieldOverrides: [
			{
				key: "MODEL",
				patch: { default: "", value: "", disabled: false },
			},
			{
				key: "INIT_MODEL_ENGINE",
				patch: { disabled: false },
			},
		],
	},
	Anthropic: {
		fieldOverrides: [
			{
				key: "MODEL",
				patch: { default: "", value: "", disabled: false },
			},
			{
				key: "INIT_MODEL_ENGINE",
				patch: { disabled: false },
			},
		],
	},
	"AWS Bedrock": {
		fieldOverrides: [
			{
				key: "MODEL",
				patch: { default: "", value: "", disabled: false },
			},
			{
				key: "AWS_REGION",
				patch: { default: "us-east-1" },
			},
			{
				key: "INIT_MODEL_ENGINE",
				patch: { disabled: false },
			},
		],
	},
	"NVIDIA NIM": {
		fieldOverrides: [
			{
				key: "MODEL",
				patch: { default: "", value: "", disabled: false },
			},
			{
				key: "INIT_MODEL_ENGINE",
				patch: { disabled: false },
			},
		],
	},
	"Self Hosted": {
		fieldOverrides: [
			{
				key: "MODEL",
				patch: { default: "", value: "", disabled: false },
			},
			{
				key: "INIT_MODEL_ENGINE",
				patch: { disabled: false },
			},
		],
	},
	Perplexity: {
		fieldOverrides: [
			{
				key: "MODEL",
				patch: { default: "", value: "", disabled: false },
			},
			{
				key: "INIT_MODEL_ENGINE",
				patch: { disabled: false },
			},
		],
	},
	xAI: {
		fieldOverrides: [
			{
				key: "MODEL",
				patch: { default: "", value: "", disabled: false },
			},
			{
				key: "INIT_MODEL_ENGINE",
				patch: { disabled: false },
			},
		],
	},
	Embedded: {
		fieldOverrides: [
			{
				key: "MODEL",
				patch: { default: "", value: "", disabled: false },
			},
			{
				key: "INIT_MODEL_ENGINE",
				patch: { disabled: false },
			},
		],
	},
};

// Structured editor value for the Model Router's routing configuration. The
// router-config field holds this object in form state; on submit it is
// serialized to the minified JSON the backend writes to router.json. The `id`
// fields only exist for stable React list keys and are never serialized.
export interface RouterRouteFormValue {
	id: string;
	name: string;
	engine_id: string;
	/** Comma-separated in the editor; split into an array on serialize. */
	keywords: string;
	/** Percent of traffic in weighted mode; the editor requires the routes to total 100. */
	weight: number;
	/** What the classifier reads; required in llm and typesafe modes. */
	description: string;
}

export interface RouterEngineRefFormValue {
	id: string;
	engine_id: string;
}

export interface RouterConfigFormValue {
	mode: "keyword" | "llm" | "typesafe" | "weighted";
	sticky: boolean;
	default_route: string;
	classifier_engine: string;
	embeddings_engine: string;
	fallbacks: RouterEngineRefFormValue[];
	routes: RouterRouteFormValue[];
}

let routerFieldIdSeed = 0;
const nextRouterFieldId = () => {
	routerFieldIdSeed += 1;
	return `router-field-${routerFieldIdSeed}`;
};

export const createRouterRoute = (): RouterRouteFormValue => ({
	id: nextRouterFieldId(),
	name: "",
	engine_id: "",
	keywords: "",
	weight: 0,
	description: "",
});

export const createRouterEngineRef = (): RouterEngineRefFormValue => ({
	id: nextRouterFieldId(),
	engine_id: "",
});

export const createDefaultRouterConfigValue = (): RouterConfigFormValue => ({
	mode: "keyword",
	sticky: false,
	default_route: "",
	classifier_engine: "",
	embeddings_engine: "",
	fallbacks: [],
	routes: [createRouterRoute()],
});

export const IMPORTABLE_MODELS = {
	categoryTexts: {
		Jev: JEV_CATEGORY_TEXT,
		Anthropic: {
			General:
				"Connect directly to Anthropic-hosted Claude models for native provider configuration and branding.",
			Settings:
				"Set model parameters like max tokens and context window to tune Claude behavior for your workload.",
			Credentials:
				"Enter your Anthropic API key to securely authenticate requests to Anthropic endpoints.",
		},
		"AWS Bedrock": {
			General:
				"Use AWS Bedrock to access and deploy foundational models with full AWS ecosystem integration and managed security.",
			Settings:
				"Specify your AWS region, model ID, and inference configuration parameters to customize model behavior and performance.",
			Credentials:
				"Enter your AWS access key, secret key, and session token (if required) to securely authenticate with AWS Bedrock.",
		},
		"Azure OpenAI": {
			General:
				"Connect your Azure OpenAI instance for enterprise-grade security, scalability, and integration within the Azure ecosystem.",
			Settings:
				"Provide your Azure resource name, deployment ID, and API version to configure the Azure OpenAI endpoint correctly.",
			Credentials:
				"Enter your Azure API key and endpoint URL to securely authenticate your Azure OpenAI connection.",
		},
		"Google Gemini": {
			General:
				"Integrate with Google Gemini for scalable, production-ready machine learning workflows with Google Cloud infrastructure.",
			Settings:
				"Set your project ID, model name, and region to correctly route API calls within your Vertex AI environment.",
			Credentials:
				"Upload or reference your Google service account key to securely authenticate with Vertex AI endpoints.",
		},
		"NVIDIA NIM": {
			General:
				"Leverage NVIDIA NIM for high-performance model inference optimized for GPU acceleration and enterprise deployment.",
			Settings:
				"Configure your model container, runtime parameters, and deployment endpoint to align with your NIM environment.",
			Credentials:
				"Provide your NVIDIA API token or authentication file to securely connect and access NVIDIA NIM services.",
		},
		OpenAI: {
			General:
				"Choose between hosted OpenAI services for managed reliability, or custom-deployed environments for greater control over API usage and performance.",
			Settings:
				"Configure your model type, deployment parameters, and response behavior to align with your specific OpenAI integration.",
			Credentials:
				"Enter your OpenAI API key to securely authenticate and enable access to the OpenAI endpoints.",
		},
		"Self Hosted": {
			General:
				"Integrate with any OpenAI-compatible API endpoint for self-hosted or third-party model services.",
			Settings:
				"Define your base URL, model route, and API parameters to ensure compatibility with OpenAI’s API schema.",
			Credentials:
				"Enter your API key or authentication header details to securely connect with the compatible API service.",
		},
		Perplexity: {
			General:
				"Connect to Perplexity-hosted Sonar models for search-grounded and reasoning-focused chat workflows.",
			Settings:
				"Set your model, token limits, and init configuration for OpenAI-compatible Perplexity API usage.",
			Credentials:
				"Enter your Perplexity API key and verify the fixed endpoint for secure access to Perplexity models.",
		},
		xAI: {
			General:
				"Connect to xAI-hosted Grok models for chat, coding, reasoning, and agent workflows.",
			Settings:
				"Set your model, token limits, and init configuration for OpenAI-compatible xAI API usage.",
			Credentials:
				"Enter your xAI API key and endpoint to securely connect to Grok models.",
		},
		"Model Router": {
			General:
				"Create a single catalog entry that routes each request to one of your existing model engines.",
			Settings:
				"Choose how requests are routed - keyword, LLM classifier, or weighted - and pick which engines serve, classify, and back up each route. Saved as router.json in the engine's assets folder.",
			Credentials:
				"No credentials needed - the router delegates to model engines that are already configured.",
		},
	},

	providers: [
		JEV_PROVIDER,
		{
			name: "Anthropic",
			types: [
				{
					model_types: ["llm"],
					fields: [
						{
							key: CATALOG_NAME_KEY,
							label: "Catalog Name",
							type: "text",
							required: true,
							category: "General",
							rules: {
								pattern: CATALOG_NAME_PATTERN_RULE,
								custom_rules: {
									value: 'CheckEngineName ( "[VALUE]") ;',
									message:
										"This Catalog name has already been used, please try another.",
								},
							},
						},
						{
							key: "MODEL_TYPE",
							label: "Model Type",
							type: "hidden",
							disabled: true,
							required: true,
							default: "ANTHROPIC",
							category: "General",
						},
						{
							key: "MODEL_BRAND",
							label: "Model Brand",
							type: "hidden",
							disabled: true,
							required: true,
							default: "CLAUDE",
							category: "General",
						},
						{
							key: "MODEL",
							label: "Model ID",
							type: "text",
							disabled: true,
							required: true,
							category: "General",
						},
						{
							key: "PROVIDER",
							label: "Provider",
							type: "text",
							required: true,
							disabled: true,
							default: "anthropic",
							value: "anthropic",
							category: "General",
						},
						{
							key: "VAR_NAME",
							label: "Variable Name",
							type: "hidden",
							required: true,
							disabled: true,
							value: "myModel",
							category: "General",
						},
						{
							key: "API_KEY",
							label: "API Key",
							type: "password",
							required: true,
							category: "Credentials",
							helperText:
								"https://console.anthropic.com/settings/keys",
						},
						{
							key: "MAX_TOKENS",
							label: "Max Tokens (Max Completion Tokens)",
							type: "number",
							required: true,
							default: 64000,
							rules: {
								pattern: {
									value: /^[1-9]\d*$/,
									message:
										"Max Token must be a positive integer",
								},
							},
							category: "Settings",
						},
						{
							key: "CONTEXT_WINDOW",
							label: "Context Window",
							type: "number",
							required: true,
							default: 200000,
							rules: {
								pattern: {
									value: /^[1-9]\d*$/,
									message:
										"Context Window must be a positive integer",
								},
							},
							category: "Settings",
						},
						{
							key: "KEEP_INPUT_OUTPUT",
							label: "Record Questions and Responses",
							type: "select",
							options: ["true", "false"],
							required: true,
							default: "true",
							category: "Settings",
						},
						{
							key: "KEEP_CONVERSATION_HISTORY",
							label: "Keep Conversation History",
							type: "select",
							options: ["true", "false"],
							required: true,
							default: "true",
							category: "Settings",
						},
						{
							key: "INIT_MODEL_ENGINE",
							label: "Init Script",
							type: "text",
							required: true,
							disabled: true,
							default:
								"import genai_client;${VAR_NAME} = genai_client.AnthropicClient(model_name = '${MODEL}', api_key = '${API_KEY}', provider = '${PROVIDER}')",
							category: "Settings",
						},
					],
				},
			],
		},
		{
			name: "AWS Bedrock",
			types: [
				{
					model_types: ["llm"],
					fields: [
						{
							key: CATALOG_NAME_KEY,
							label: "Catalog Name",
							type: "text",
							required: true,
							category: "General",
							rules: {
								pattern: CATALOG_NAME_PATTERN_RULE,
								custom_rules: {
									value: 'CheckEngineName ( "[VALUE]") ;',
									message:
										"This Catalog name has already been used, please try another.",
								},
							},
						},
						{
							key: "MODEL_TYPE",
							label: "Model Type",
							type: "hidden",
							disabled: true,
							required: true,
							default: "BEDROCK",
							category: "General",
						},
						{
							key: "MODEL_BRAND",
							label: "Model Brand",
							type: "hidden",
							disabled: true,
							required: true,
							default: "BEDROCK",
							category: "General",
						},
						{
							key: "MODEL",
							label: "Model ID",
							type: "text",
							disabled: true,
							required: true,
							category: "General",
						},
						{
							key: "VAR_NAME",
							label: "Variable Name",
							type: "hidden",
							required: true,
							disabled: true,
							value: "myModel",
							category: "General",
						},
						{
							key: "AWS_REGION",
							label: "Region",
							type: "text",
							required: true,
							default: "us-east-1",
							category: "Credentials",
						},
						{
							key: "AWS_ACCESS_KEY",
							label: "AWS Access Key",
							type: "password",
							required: true,
							category: "Credentials",
						},
						{
							key: "AWS_SECRET_KEY",
							label: "AWS Secret Access Key",
							type: "password",
							required: true,
							category: "Credentials",
						},
						{
							key: "CONTEXT_WINDOW",
							label: "Context Window",
							type: "number",
							required: true,
							rules: {
								pattern: {
									value: /^[1-9]\d*$/,
									message:
										"Context Window must be a positive integer",
								},
							},
							category: "Settings",
						},
						{
							key: "MAX_TOKENS",
							label: "Max Completion Tokens",
							type: "number",
							required: true,
							rules: {
								pattern: {
									value: /^[1-9]\d*$/,
									message:
										"Max Token must be a positive integer",
								},
							},
							category: "Settings",
						},
						{
							key: "KEEP_INPUT_OUTPUT",
							label: "Record Questions and Responses",
							type: "select",
							options: ["true", "false"],
							required: true,
							default: "true",
							category: "Settings",
						},
						{
							key: "KEEP_CONVERSATION_HISTORY",
							label: "Keep Conversation History",
							type: "select",
							options: ["true", "false"],
							required: true,
							default: "true",
							category: "Settings",
						},
						{
							key: "INIT_MODEL_ENGINE",
							label: "Init Script",
							type: "text",
							required: true,
							disabled: true,
							default:
								"import genai_client;${VAR_NAME} = genai_client.BedrockClient(modelId = '${MODEL}', region='${AWS_REGION}', access_key = '${AWS_ACCESS_KEY}', secret_key = '${AWS_SECRET_KEY}')",
							category: "Settings",
						},
					],
					advanced: [],
				},
				{
					model_types: ["embedding"],
					fields: [
						{
							key: CATALOG_NAME_KEY,
							label: "Catalog Name",
							type: "text",
							required: true,
							category: "General",
							rules: {
								pattern: CATALOG_NAME_PATTERN_RULE,
								custom_rules: {
									value: 'CheckEngineName ( "[VALUE]") ;',
									message:
										"This Catalog name has already been used, please try another.",
								},
							},
						},
						{
							key: "TAG",
							label: "Tag",
							type: "text",
							disabled: true,
							required: true,
							value: "embeddings",
							category: "General",
						},
						{
							key: "MODEL_TYPE",
							label: "Model Type",
							type: "hidden",
							disabled: true,
							required: true,
							default: "BEDROCK",
							category: "General",
						},
						{
							key: "MODEL_BRAND",
							label: "Model Brand",
							type: "hidden",
							disabled: true,
							required: true,
							default: "BEDROCK",
							category: "General",
						},
						{
							key: "MODEL",
							label: "Model",
							type: "text",
							disabled: true,
							required: true,
							category: "General",
						},
						{
							key: "VAR_NAME",
							label: "Variable Name",
							type: "hidden",
							required: true,
							disabled: true,
							value: "myModel",
							category: "General",
						},
						{
							key: "AWS_REGION",
							label: "Aws Region",
							type: "text",
							required: true,
							default: "us-east-1",
							category: "Credentials",
						},
						{
							key: "AWS_ACCESS_KEY",
							label: "AWS Access Key",
							type: "text",
							required: true,
							category: "Credentials",
						},
						{
							key: "AWS_SECRET_KEY",
							label: "AWS Secret Key",
							type: "password",
							required: true,
							category: "Credentials",
						},
						{
							key: "KEEP_INPUT_OUTPUT",
							label: "Record Questions and Responses",
							type: "select",
							options: ["true", "false"],
							required: true,
							default: "true",
							category: "Settings",
						},
						{
							key: "KEEP_CONVERSATION_HISTORY",
							label: "Keep Conversation History",
							type: "select",
							options: ["true", "false"],
							required: true,
							default: "true",
							category: "Settings",
						},
						{
							key: "INIT_MODEL_ENGINE",
							label: "Init Script",
							type: "text",
							required: true,
							disabled: true,
							default:
								"import genai_client;${VAR_NAME} = genai_client.BedrockEmbedder(modelId = '${MODEL}', region='${AWS_REGION}', access_key = '${AWS_ACCESS_KEY}', secret_key = '${AWS_SECRET_KEY}')",
							category: "Settings",
						},
					],
				},
				{
					model_types: ["reranking"],
					fields: [
						{
							key: CATALOG_NAME_KEY,
							label: "Catalog Name",
							type: "text",
							required: true,
							category: "General",
							rules: {
								pattern: CATALOG_NAME_PATTERN_RULE,
								custom_rules: {
									value: 'CheckEngineName ( "[VALUE]") ;',
									message:
										"This Catalog name has already been used, please try another.",
								},
							},
						},
						{
							key: "MODEL_TYPE",
							label: "Model Type",
							type: "hidden",
							disabled: true,
							required: true,
							default: "RERANK",
							category: "General",
						},
						{
							key: "MODEL_BRAND",
							label: "Model Brand",
							type: "hidden",
							disabled: true,
							required: true,
							default: "BEDROCK",
							category: "General",
						},
						{
							key: "MODEL",
							label: "Model ID",
							type: "text",
							disabled: true,
							required: true,
							category: "General",
						},
						{
							key: "VAR_NAME",
							label: "Variable Name",
							type: "hidden",
							required: true,
							disabled: true,
							value: "myModel",
							category: "General",
						},
						{
							key: "AWS_REGION",
							label: "Region",
							type: "text",
							required: true,
							default: "us-west-2",
							category: "Credentials",
							helperText:
								"Use a region where Bedrock offers this reranking model, such as us-west-2.",
						},
						{
							key: "AWS_ACCESS_KEY",
							label: "AWS Access Key",
							type: "password",
							required: true,
							category: "Credentials",
						},
						{
							key: "AWS_SECRET_KEY",
							label: "AWS Secret Access Key",
							type: "password",
							required: true,
							category: "Credentials",
						},
						{
							key: "KEEP_INPUT_OUTPUT",
							label: "Record Questions and Responses",
							type: "select",
							options: ["true", "false"],
							required: true,
							default: "true",
							category: "Settings",
						},
						{
							key: "INIT_MODEL_ENGINE",
							label: "Init Script",
							type: "text",
							required: true,
							disabled: true,
							default:
								"import genai_client;${VAR_NAME} = genai_client.BedrockReranker(modelId = '${MODEL}', region='${AWS_REGION}', access_key = '${AWS_ACCESS_KEY}', secret_key = '${AWS_SECRET_KEY}')",
							category: "Settings",
						},
					],
					advanced: [],
				},
			],
		},
		{
			name: "Azure OpenAI",
			types: [
				{
					model_types: ["llm"],
					fields: [
						{
							key: CATALOG_NAME_KEY,
							label: "Catalog Name",
							type: "text",
							required: true,
							rules: {
								required: true,
								pattern: CATALOG_NAME_PATTERN_RULE,
								custom_rules: {
									value: 'CheckEngineName ( "[VALUE]") ;',
									message:
										"This Catalog name has already been used, please try another.",
								},
							},
							category: "General",
						},
						{
							key: "MODEL_TYPE",
							label: "Model Type",
							type: "hidden",
							disabled: true,
							required: true,
							default: "AZURE_OPEN_AI",
							category: "General",
						},
						{
							key: "MODEL_BRAND",
							label: "Model Brand",
							type: "hidden",
							disabled: true,
							required: true,
							default: "AZURE_OPEN_AI",
							category: "General",
						},
						{
							key: "MODEL",
							label: "Model",
							type: "text",
							disabled: false,
							required: true,
							category: "General",
						},
						{
							key: "VAR_NAME",
							label: "Variable Name",
							type: "hidden",
							required: true,
							disabled: true,
							value: "myModel",
							category: "General",
						},
						{
							key: "CHAT_TYPE",
							label: "Chat Type",
							type: "select",
							options: ["chat-completion", "responses"],
							required: true,
							default: "responses",
							category: "General",
						},
						{
							key: "ENDPOINT",
							label: "Azure Endpoint",
							type: "url",
							required: true,
							category: "Credentials",
						},
						{
							key: "OPEN_AI_KEY",
							label: "Azure Open AI Key",
							type: "password",
							required: true,
							category: "Credentials",
						},
						{
							key: "API_VERSION",
							label: "API Version",
							type: "text",
							required: true,
							category: "Credentials",
						},
						{
							key: "MAX_TOKENS",
							label: "Max Tokens (Max Completion Tokens)",
							type: "number",
							required: true,
							default: 16400,
							rules: {
								pattern: {
									value: /^[1-9]\d*$/,
									message:
										"Max Token must be a positive integer",
								},
							},
							category: "Settings",
						},
						{
							key: "CONTEXT_WINDOW",
							label: "Context Window",
							type: "number",
							required: true,
							default: 128000,
							rules: {
								pattern: {
									value: /^[1-9]\d*$/,
									message:
										"Context Window must be a positive integer",
								},
							},
							category: "Settings",
						},
						{
							key: "KEEP_INPUT_OUTPUT",
							label: "Record Questions and Responses",
							type: "select",
							options: ["true", "false"],
							required: true,
							default: "true",
							category: "Settings",
						},
						{
							key: "KEEP_CONVERSATION_HISTORY",
							label: "Keep Conversation History",
							type: "select",
							options: ["true", "false"],
							required: true,
							default: "true",
							category: "Settings",
						},
						{
							key: "INIT_MODEL_ENGINE",
							label: "Init Script",
							type: "text",
							required: true,
							disabled: true,
							default:
								"import genai_client;${VAR_NAME} = genai_client.AzureOpenAiClient(api_key = '${OPEN_AI_KEY}', endpoint = '${ENDPOINT}', model_name = '${MODEL}', chat_type = '${CHAT_TYPE}', api_version = '${API_VERSION}')",
							category: "Settings",
						},
					],
				},
				{
					model_types: ["embedding"],
					fields: [
						{
							key: CATALOG_NAME_KEY,
							label: "Catalog Name",
							type: "text",
							required: true,
							category: "General",
							rules: {
								pattern: CATALOG_NAME_PATTERN_RULE,
								custom_rules: {
									value: 'CheckEngineName ( "[VALUE]") ;',
									message:
										"This Catalog name has already been used, please try another.",
								},
							},
						},
						{
							key: "TAG",
							label: "Tag",
							type: "text",
							disabled: true,
							required: true,
							value: "embeddings",
							category: "General",
						},
						{
							key: "MODEL_TYPE",
							label: "Model Type",
							type: "hidden",
							disabled: true,
							required: true,
							default: "AZURE_OPEN_AI",
							category: "General",
						},
						{
							key: "MODEL_BRAND",
							label: "Model Brand",
							type: "hidden",
							disabled: true,
							required: true,
							default: "AZURE_OPEN_AI",
							category: "General",
						},
						{
							key: "MODEL",
							label: "Model",
							type: "select",
							options: [
								"text-embedding-3-small",
								"text-embedding-3-large",
								"text-embedding-ada-002",
							],
							required: true,
							default: "text-embedding-3-small",
							category: "General",
							disabled: false,
						},
						{
							key: "VAR_NAME",
							label: "Variable Name",
							type: "hidden",
							required: true,
							disabled: true,
							value: "myModel",
							category: "General",
						},
						{
							key: "ENDPOINT",
							label: "Azure Endpoint",
							type: "url",
							category: "Credentials",
							required: true,
						},
						{
							key: "OPEN_AI_KEY",
							label: "Azure Open AI API Key",
							type: "password",
							required: true,
							category: "Credentials",
						},
						{
							key: "API_VERSION",
							label: "API Version",
							type: "text",
							required: true,
							category: "Credentials",
						},
						{
							key: "INIT_MODEL_ENGINE",
							label: "Init Script",
							type: "text",
							required: true,
							disabled: true,
							default:
								"from genai_client import AzureOpenAiEmbedder;${VAR_NAME} = AzureOpenAiEmbedder(model_name = '${MODEL}', endpoint = '${ENDPOINT}', api_key = '${OPEN_AI_KEY}', api_version = '${API_VERSION}')",
							category: "Settings",
						},
					],
				},
			],
		},
		{
			name: "Embedded",
			types: [
				{
					model_types: ["llm"],
					fields: [
						{
							key: CATALOG_NAME_KEY,
							label: "Catalog Name",
							type: "text",
							required: true,
							category: "General",
							rules: {
								pattern: CATALOG_NAME_PATTERN_RULE,
								custom_rules: {
									value: 'CheckEngineName ( "[VALUE]") ;',
									message:
										"This Catalog name has already been used, please try another.",
								},
							},
						},
						{
							key: "MODEL_TYPE",
							label: "Model Type",
							type: "hidden",
							disabled: true,
							required: true,
							default: "EMBEDDED",
							category: "General",
						},
						{
							key: "MODEL_BRAND",
							label: "Model Brand",
							type: "hidden",
							disabled: true,
							required: true,
							default: "OPEN_AI",
							category: "General",
						},
						{
							key: "MODEL",
							label: "Model Name",
							type: "text",
							disabled: false,
							required: true,
							value: "",
							category: "General",
						},
						{
							key: "TYPE",
							label: "Type",
							type: "select",
							options: ["Embedded"],
							required: true,
							default: "Embedded",
							category: "General",
						},
						{
							key: "VAR_NAME",
							label: "Variable Name",
							type: "hidden",
							required: true,
							disabled: true,
							value: "myModel",
							category: "General",
						},
						{
							key: "CHAT_TYPE",
							label: "Completion Type",
							type: "select",
							options: ["chat-completion", "completion"],
							required: true,
							default: "chat-completion",
							category: "General",
						},
						{
							key: "Endpoint",
							label: "Endpoint",
							type: "text",
							required: true,
							category: "Credentials",
						},
						{
							key: "MAX_TOKENS",
							label: "Max Completion Tokens",
							type: "number",
							required: true,
							rules: {
								pattern: {
									value: /^[1-9]\d*$/,
									message:
										"Max Token must be a positive integer",
								},
							},
							category: "Settings",
						},
						{
							key: "KEEP_INPUT_OUTPUT",
							label: "Record Questions and Responses",
							type: "select",
							options: ["true", "false"],
							required: true,
							default: "true",
							category: "Settings",
						},
						{
							key: "KEEP_CONVERSATION_HISTORY",
							label: "Keep Conversation History",
							type: "select",
							options: ["true", "false"],
							required: true,
							default: "true",
							category: "Settings",
						},
						{
							key: "INIT_MODEL_ENGINE",
							label: "Init Script",
							type: "text",
							category: "Settings",
							default:
								"import genai_client;${VAR_NAME} = genai_client.OpenAiClient(endpoint = 'https://integrate.api.nvidia.com/v1', model_name='${MODEL_TYPE}', chat_type = '${CHAT_TYPE}', api_key='${OPEN_AI_KEY}', template={ \"mixtral.default.nocontext\":\"[INST] $question [/INST]\"}, template_name='mixtral.default.nocontext')",
							required: true,
							disabled: true,
						},
					],
				},
				{
					model_types: ["embedding"],
					fields: [
						{
							key: CATALOG_NAME_KEY,
							label: "Catalog Name",
							type: "text",
							required: true,
							category: "General",
							rules: {
								required: true,
								pattern: CATALOG_NAME_PATTERN_RULE,
								custom_rules: {
									value: 'CheckEngineName ( "[VALUE]") ;',
									message:
										"This Catalog name has already been used, please try another.",
								},
							},
						},
						{
							key: "MODEL_TYPE",
							label: "Model Type",
							type: "hidden",
							disabled: true,
							required: true,
							default: "OPEN_AI",
							category: "General",
						},
						{
							key: "MODEL_BRAND",
							label: "Model Brand",
							type: "hidden",
							disabled: true,
							required: true,
							default: "OPEN_AI",
							category: "General",
						},
						{
							key: "MODEL",
							label: "Model Name",
							type: "text",
							disabled: true,
							required: true,
							category: "General",
						},
						{
							key: "API_KEY",
							label: "API Key",
							type: "password",
							required: true,
							category: "Credentials",
						},
						{
							key: "ENDPOINT",
							label: "Endpoint",
							type: "url",
							required: true,
							category: "Credentials",
						},
						{
							key: "KEEP_INPUT_OUTPUT",
							label: "Record Questions and Responses",
							type: "select",
							options: ["true", "false"],
							required: true,
							default: "true",
							category: "Settings",
						},
					],
				},
				{
					model_types: ["reranking"],
					fields: [
						{
							key: CATALOG_NAME_KEY,
							label: "Catalog Name",
							type: "text",
							required: true,
							category: "General",
							rules: {
								pattern: CATALOG_NAME_PATTERN_RULE,
								custom_rules: {
									value: 'CheckEngineName ( "[VALUE]") ;',
									message:
										"This Catalog name has already been used, please try another.",
								},
							},
						},
						{
							key: "MODEL_TYPE",
							label: "Model Type",
							type: "hidden",
							disabled: true,
							required: true,
							default: "RERANK",
							category: "General",
						},
						{
							key: "MODEL_BRAND",
							label: "Model Brand",
							type: "hidden",
							disabled: true,
							required: true,
							default: "HUGGINGFACE",
							category: "General",
						},
						{
							key: "MODEL",
							label: "Model Name",
							type: "text",
							disabled: true,
							required: true,
							category: "General",
						},
						{
							key: "VAR_NAME",
							label: "Variable Name",
							type: "hidden",
							required: true,
							disabled: true,
							value: "myModel",
							category: "General",
						},
						{
							key: "KEEP_INPUT_OUTPUT",
							label: "Record Questions and Responses",
							type: "select",
							options: ["true", "false"],
							required: true,
							default: "true",
							category: "Settings",
						},
						{
							key: "INIT_MODEL_ENGINE",
							label: "Init Script",
							type: "text",
							required: true,
							disabled: true,
							default:
								"import genai_client;${VAR_NAME} = genai_client.LocalReranker(model_name='${MODEL}')",
							category: "Settings",
						},
					],
					advanced: [],
				},
			],
		},
		{
			name: "Google Gemini",
			types: [
				{
					model_types: ["llm"],
					fields: [
						{
							key: CATALOG_NAME_KEY,
							label: "Catalog Name",
							type: "text",
							required: true,
							category: "General",
							rules: {
								pattern: CATALOG_NAME_PATTERN_RULE,
								custom_rules: {
									value: 'CheckEngineName ( "[VALUE]") ;',
									message:
										"This Catalog name has already been used, please try another.",
								},
							},
						},
						{
							key: "MODEL_TYPE",
							label: "Model Type",
							type: "hidden",
							disabled: true,
							required: true,
							default: "VERTEX",
							category: "General",
						},
						{
							key: "MODEL_BRAND",
							label: "Model Brand",
							type: "hidden",
							disabled: true,
							required: true,
							default: "GEMINI",
							category: "General",
						},
						{
							key: "MODEL",
							label: "Model",
							type: "text",
							disabled: true,
							required: true,
							category: "General",
						},
						{
							key: "VAR_NAME",
							label: "Variable Name",
							type: "hidden",
							required: true,
							disabled: true,
							value: "myModel",
							category: "General",
						},
						{
							key: "PROJECT",
							label: "Project",
							type: "text",
							required: true,
							category: "Credentials",
						},
						{
							key: "GCP_REGION",
							label: "GCP Region",
							type: "text",
							required: true,
							category: "Credentials",
						},
						{
							key: "SERVICE_ACCOUNT_CREDENTIALS",
							label: "Service Account Credentials",
							type: "text",
							required: true,
							category: "Credentials",
						},
						{
							key: "MAX_TOKENS",
							label: "Max Tokens (Max Completion Tokens)",
							type: "number",
							required: true,
							default: 65500,
							rules: {
								pattern: {
									value: /^[1-9]\d*$/,
									message:
										"Max Token must be a positive integer",
								},
							},
							category: "Settings",
						},
						{
							key: "CONTEXT_WINDOW",
							label: "Context Window",
							type: "number",
							required: true,
							default: 128000,
							rules: {
								pattern: {
									value: /^[1-9]\d*$/,
									message:
										"Context Window must be a positive integer",
								},
							},
							category: "Settings",
						},
						{
							key: "KEEP_INPUT_OUTPUT",
							label: "Record Questions and Responses",
							type: "select",
							options: ["true", "false"],
							required: true,
							default: "true",
							category: "Settings",
						},
						{
							key: "KEEP_CONVERSATION_HISTORY",
							label: "Keep Conversation History",
							type: "select",
							options: ["true", "false"],
							required: true,
							default: "true",
							category: "Settings",
						},
						{
							key: "INIT_MODEL_ENGINE",
							label: "Init Script",
							type: "text",
							required: true,
							disabled: true,
							default:
								"import genai_client;${VAR_NAME} = genai_client.GoogleGenAiTextClient(model_name = '${MODEL}', region='${GCP_REGION}', project='${PROJECT}', service_account_credentials = ${SERVICE_ACCOUNT_CREDENTIALS}, generation_api='${GENERATION_API}')",
							category: "Settings",
						},
						{
							key: "GENERATION_API",
							label: "Generation API",
							type: "select",
							options: ["interactions", "generate_content"],
							optionLabels: {
								generate_content: "GenerateContent",
								interactions: "Interactions",
							},
							required: true,
							default: "generate_content",
							helperText:
								"Interactions applies to new Gemini conversations and requires a global, us, or eu location. Existing conversations keep their API.",
							category: "Settings",
						},
					],
				},
				{
					model_types: ["embedding"],
					fields: [
						{
							key: CATALOG_NAME_KEY,
							label: "Catalog Name",
							type: "text",
							required: true,
							category: "General",
							rules: {
								pattern: CATALOG_NAME_PATTERN_RULE,
								custom_rules: {
									value: 'CheckEngineName ( "[VALUE]") ;',
									message:
										"This Catalog name has already been used, please try another.",
								},
							},
						},
						{
							key: "MODEL_TYPE",
							label: "Model Type",
							type: "hidden",
							disabled: true,
							required: true,
							default: "VERTEX",
							category: "General",
						},
						{
							key: "MODEL_BRAND",
							label: "Model Brand",
							type: "hidden",
							disabled: true,
							required: true,
							default: "GEMINI",
							category: "General",
						},
						{
							key: "MODEL",
							label: "Model Name",
							type: "text",
							disabled: true,
							required: true,
							category: "General",
						},
						{
							key: "VAR_NAME",
							label: "Variable Name",
							type: "hidden",
							required: true,
							disabled: true,
							value: "myModel",
							category: "General",
						},
						{
							key: "PROJECT",
							label: "Project",
							type: "text",
							required: true,
							category: "Credentials",
						},
						{
							key: "GCP_REGION",
							label: "GCP Region",
							type: "text",
							required: true,
							category: "Credentials",
						},
						{
							key: "SERVICE_ACCOUNT_CREDENTIALS",
							label: "Service Account (JSON)",
							type: "text",
							required: true,
							category: "Credentials",
						},
						{
							key: "KEEP_INPUT_OUTPUT",
							label: "Record Questions and Responses",
							type: "select",
							options: ["true", "false"],
							required: true,
							default: "true",
							category: "Settings",
						},
						{
							key: "INIT_MODEL_ENGINE",
							label: "Init Script",
							type: "text",
							required: true,
							disabled: true,
							default:
								"import genai_client;${VAR_NAME} = genai_client.GoogleGenAiEmbedder(model_name = '${MODEL}', region='${GCP_REGION}', project='${PROJECT}', service_account_credentials = ${SERVICE_ACCOUNT_CREDENTIALS})",
							category: "Settings",
						},
					],
				},
			],
		},
		{
			name: "NVIDIA NIM",
			types: [
				{
					model_types: ["llm"],
					fields: [
						{
							key: CATALOG_NAME_KEY,
							label: "Catalog Name",
							type: "text",
							required: true,
							category: "General",
							rules: {
								pattern: CATALOG_NAME_PATTERN_RULE,
								custom_rules: {
									value: 'CheckEngineName ( "[VALUE]") ;',
									message:
										"This Catalog name has already been used, please try another.",
								},
							},
						},
						{
							key: "MODEL_TYPE",
							label: "Model Type",
							type: "hidden",
							disabled: true,
							required: true,
							default: "OPEN_AI",
							category: "General",
						},
						{
							key: "MODEL_BRAND",
							label: "Model Brand",
							type: "hidden",
							disabled: true,
							required: true,
							default: "NEMO",
							category: "General",
						},
						{
							key: "MODEL",
							label: "Model Name",
							type: "text",
							disabled: true,
							required: true,
							category: "General",
						},
						{
							key: "VAR_NAME",
							label: "Variable Name",
							type: "hidden",
							required: true,
							disabled: true,
							value: "myModel",
							category: "General",
						},
						{
							key: "CHAT_TYPE",
							label: "Completion Type",
							type: "select",
							options: [
								"chat-completion",
								"completions",
								"responses",
							],
							required: true,
							default: "chat-completion",
							category: "General",
							helperText:
								"Choose an API supported by your model and deployment. The hosted NVIDIA API uses chat completions; Responses requires a compatible self-hosted NIM version.",
						},
						{
							key: "CHAT_REASONING_MODE",
							label: "Chat Reasoning Control",
							type: "select",
							required: false,
							default: "reasoning_effort",
							options: [
								"reasoning_effort",
								"chat_template",
								"none",
							],
							optionLabels: {
								reasoning_effort: "Reasoning effort",
								chat_template:
									"Chat template (enable_thinking)",
								none: "No reasoning parameter",
							},
							category: "Settings",
							helperText:
								"For chat completions, use reasoning_effort if supported, chat template for enable_thinking models such as Laguna, or no parameter when the endpoint controls reasoning.",
						},
						{
							key: "ENDPOINT",
							label: "API Base URL",
							type: "url",
							required: true,
							default: "https://integrate.api.nvidia.com/v1",
							category: "Credentials",
							helperText:
								"Use the hosted NVIDIA endpoint or your self-hosted NIM base URL, including /v1.",
						},
						{
							key: "OPEN_AI_KEY",
							label: "API Key",
							type: "password",
							required: true,
							category: "Credentials",
							helperText:
								"Use your NVIDIA API key for the hosted service. For a self-hosted endpoint without authentication, enter EMPTY.",
						},
						{
							key: "MAX_TOKENS",
							label: "Max Completion Tokens",
							type: "number",
							required: true,
							default: 16400,
							rules: {
								pattern: {
									value: /^[1-9]\d*$/,
									message:
										"Max Token must be a positive integer",
								},
							},
							category: "Settings",
						},
						{
							key: "MAX_INPUT_TOKENS",
							label: "Max Input Tokens",
							type: "number",
							required: true,
							default: 128000,
							rules: {
								pattern: {
									value: /^[1-9]\d*$/,
									message:
										"Max Input Tokens must be a positive integer",
								},
							},
							category: "Settings",
						},
						{
							key: "CONTEXT_WINDOW",
							label: "Context Window",
							type: "number",
							required: true,
							default: 128000,
							rules: {
								pattern: {
									value: /^[1-9]\d*$/,
									message:
										"Context Window must be a positive integer",
								},
							},
							category: "Settings",
						},
						{
							key: "KEEP_INPUT_OUTPUT",
							label: "Record Questions and Responses",
							type: "select",
							options: ["true", "false"],
							required: true,
							default: "true",
							category: "Settings",
						},
						{
							key: "KEEP_CONVERSATION_HISTORY",
							label: "Keep Conversation History",
							type: "select",
							options: ["true", "false"],
							required: true,
							default: "true",
							category: "Settings",
						},
						{
							key: "INIT_MODEL_ENGINE",
							label: "Init Script",
							type: "text",
							category: "Settings",
							default:
								"import genai_client;${VAR_NAME} = genai_client.OpenAiClient(endpoint = '${ENDPOINT}', model_name='${MODEL}', chat_type = '${CHAT_TYPE}', api_key='${OPEN_AI_KEY}', preserve_reasoning_content=True, chat_reasoning_mode='${CHAT_REASONING_MODE}')",
							required: true,
							disabled: true,
						},
					],
				},
				{
					model_types: ["embedding"],
					fields: [
						{
							key: CATALOG_NAME_KEY,
							label: "Catalog Name",
							type: "text",
							required: true,
							category: "General",
							rules: {
								pattern: CATALOG_NAME_PATTERN_RULE,
								custom_rules: {
									value: 'CheckEngineName ( "[VALUE]") ;',
									message:
										"This Catalog name has already been used, please try another.",
								},
							},
						},
						{
							key: "MODEL_TYPE",
							label: "Model Type",
							type: "hidden",
							disabled: true,
							required: true,
							default: "OPEN_AI",
							category: "General",
						},
						{
							key: "MODEL_BRAND",
							label: "Model Brand",
							type: "hidden",
							disabled: true,
							required: true,
							default: "NEMO",
							category: "General",
						},
						{
							key: "MODEL",
							label: "Model Name",
							type: "text",
							disabled: true,
							required: true,
							category: "General",
						},
						{
							key: "VAR_NAME",
							label: "Variable Name",
							type: "hidden",
							required: true,
							disabled: true,
							value: "myModel",
							category: "General",
						},
						{
							key: "ENDPOINT",
							label: "API Base URL",
							type: "url",
							required: true,
							default: "https://integrate.api.nvidia.com/v1",
							category: "Credentials",
							helperText:
								"Use the hosted NVIDIA endpoint or your self-hosted NIM base URL, including /v1.",
						},
						{
							key: "API_KEY",
							label: "API Key",
							type: "password",
							required: true,
							category: "Credentials",
							helperText:
								"Use your NVIDIA API key for the hosted service. For a self-hosted endpoint without authentication, enter EMPTY.",
						},
						{
							key: "KEEP_INPUT_OUTPUT",
							label: "Record Questions and Responses",
							type: "select",
							options: ["true", "false"],
							required: true,
							default: "true",
							category: "Settings",
						},
						{
							key: "KEEP_CONVERSATION_HISTORY",
							label: "Keep Conversation History",
							type: "select",
							options: ["true", "false"],
							required: true,
							default: "true",
							category: "Settings",
						},
						{
							key: "INIT_MODEL_ENGINE",
							label: "Init Script",
							type: "text",
							required: true,
							disabled: true,
							default:
								"import genai_client;${VAR_NAME} = genai_client.NvidiaEmbedder(model_name='${MODEL}', api_key='${API_KEY}', base_url='${ENDPOINT}')",
							category: "Settings",
						},
					],
				},
				{
					model_types: ["reranking"],
					fields: [
						{
							key: CATALOG_NAME_KEY,
							label: "Catalog Name",
							type: "text",
							required: true,
							category: "General",
							rules: {
								pattern: CATALOG_NAME_PATTERN_RULE,
								custom_rules: {
									value: 'CheckEngineName ( "[VALUE]") ;',
									message:
										"This Catalog name has already been used, please try another.",
								},
							},
						},
						{
							key: "MODEL_TYPE",
							label: "Model Type",
							type: "hidden",
							disabled: true,
							required: true,
							default: "RERANK",
							category: "General",
						},
						{
							key: "MODEL_BRAND",
							label: "Model Brand",
							type: "hidden",
							disabled: true,
							required: true,
							default: "NEMO",
							category: "General",
						},
						{
							key: "MODEL",
							label: "Model Name",
							type: "text",
							disabled: true,
							required: true,
							category: "General",
						},
						{
							key: "VAR_NAME",
							label: "Variable Name",
							type: "hidden",
							required: true,
							disabled: true,
							value: "myModel",
							category: "General",
						},
						{
							key: "ENDPOINT",
							label: "Reranking URL",
							type: "url",
							required: true,
							default:
								"https://ai.api.nvidia.com/v1/retrieval/nvidia/nemotron-3.5-rerank-8b/reranking",
							category: "Credentials",
							helperText:
								"Use the model's hosted NVIDIA reranking URL or your self-hosted NIM base URL, including /v1.",
						},
						{
							key: "API_KEY",
							label: "API Key",
							type: "password",
							required: true,
							category: "Credentials",
							helperText:
								"Use your NVIDIA API key for the hosted service. For a self-hosted endpoint without authentication, enter EMPTY.",
						},
						{
							key: "KEEP_INPUT_OUTPUT",
							label: "Record Questions and Responses",
							type: "select",
							options: ["true", "false"],
							required: true,
							default: "true",
							category: "Settings",
						},
						{
							key: "INIT_MODEL_ENGINE",
							label: "Init Script",
							type: "text",
							required: true,
							disabled: true,
							default:
								"import genai_client;${VAR_NAME} = genai_client.NvidiaReranker(model_name='${MODEL}', api_key='${API_KEY}', endpoint='${ENDPOINT}')",
							category: "Settings",
						},
					],
					advanced: [],
				},
			],
		},
		{
			name: "OpenAI",
			types: [
				{
					model_types: ["llm"],
					fields: [
						{
							key: CATALOG_NAME_KEY,
							label: "Catalog Name",
							type: "text",
							required: true,
							category: "General",
							rules: {
								pattern: CATALOG_NAME_PATTERN_RULE,
								custom_rules: {
									value: 'CheckEngineName ( "[VALUE]") ;',
									message:
										"This Catalog name has already been used, please try another.",
								},
							},
						},
						{
							key: "MODEL_TYPE",
							label: "Model Type",
							type: "hidden",
							disabled: true,
							required: true,
							default: "OPEN_AI",
							category: "General",
						},
						{
							key: "MODEL_BRAND",
							label: "Model Brand",
							type: "hidden",
							disabled: true,
							required: true,
							default: "OPEN_AI",
							category: "General",
						},
						{
							key: "MODEL",
							label: "Model",
							type: "text",
							disabled: true,
							required: true,
							category: "General",
						},
						{
							key: "VAR_NAME",
							label: "Variable Name",
							type: "hidden",
							required: true,
							disabled: true,
							value: "myModel",
							category: "General",
						},
						{
							key: "CHAT_TYPE",
							label: "Chat Type",
							type: "select",
							options: ["chat-completion", "responses"],
							required: true,
							default: "responses",
							category: "General",
						},
						{
							key: "OPEN_AI_KEY",
							label: "Open AI Key",
							type: "password",
							required: true,
							category: "Credentials",
							helperText: "https://platform.openai.com/api-keys",
						},
						{
							key: "MAX_TOKENS",
							label: "Max Tokens (Max Completion Tokens)",
							type: "number",
							required: true,
							default: 16400,
							rules: {
								pattern: {
									value: /^[1-9]\d*$/,
									message:
										"Max Token must be a positive integer",
								},
							},
							category: "Settings",
						},
						{
							key: "CONTEXT_WINDOW",
							label: "Context Window",
							type: "number",
							required: true,
							default: 128000,
							rules: {
								pattern: {
									value: /^[1-9]\d*$/,
									message:
										"Context Window must be a positive integer",
								},
							},
							category: "Settings",
						},
						{
							key: "KEEP_INPUT_OUTPUT",
							label: "Record Questions and Responses",
							type: "select",
							options: ["true", "false"],
							required: true,
							default: "true",
							category: "Settings",
						},
						{
							key: "KEEP_CONVERSATION_HISTORY",
							label: "Keep Conversation History",
							type: "select",
							options: ["true", "false"],
							required: true,
							default: "true",
							category: "Settings",
						},
						{
							key: "INIT_MODEL_ENGINE",
							label: "Init Script",
							type: "text",
							required: true,
							disabled: true,
							default:
								"import genai_client;${VAR_NAME} = genai_client.OpenAiClient(model_name = '${MODEL}', api_key = '${OPEN_AI_KEY}', chat_type = '${CHAT_TYPE}')",
							category: "Settings",
						},
					],
				},
				{
					model_types: ["embedding"],
					fields: [
						{
							key: CATALOG_NAME_KEY,
							label: "Catalog Name",
							type: "text",
							required: true,
							category: "General",
							rules: {
								pattern: CATALOG_NAME_PATTERN_RULE,
								custom_rules: {
									value: 'CheckEngineName ( "[VALUE]") ;',
									message:
										"This Catalog name has already been used, please try another.",
								},
							},
						},
						{
							key: "TAG",
							label: "Tag",
							type: "text",
							disabled: true,
							required: true,
							value: "embeddings",
							category: "General",
						},
						{
							key: "MODEL_TYPE",
							label: "Model Type",
							type: "hidden",
							disabled: true,
							required: true,
							default: "OPEN_AI",
							category: "General",
						},
						{
							key: "MODEL_BRAND",
							label: "Model Brand",
							type: "hidden",
							disabled: true,
							required: true,
							default: "OPEN_AI",
							category: "General",
						},
						{
							key: "MODEL",
							label: "Model",
							type: "text",
							disabled: true,
							required: true,
							category: "General",
						},
						{
							key: "VAR_NAME",
							label: "Variable Name",
							type: "hidden",
							required: true,
							disabled: true,
							value: "myModel",
							category: "General",
						},
						{
							key: "OPEN_AI_KEY",
							label: "OpenAI API Key",
							type: "password",
							required: true,
							category: "Credentials",
						},
						{
							key: "KEEP_INPUT_OUTPUT",
							label: "Record Questions and Responses",
							type: "select",
							options: ["true", "false"],
							required: true,
							default: "true",
							category: "Settings",
						},
						{
							key: "MAX_TOKENS",
							label: "Max Tokens",
							type: "number",
							required: true,
							rules: {
								pattern: {
									value: /^[1-9]\d*$/,
									message:
										"Max Token must be a positive integer",
								},
							},
							category: "Settings",
						},
						{
							key: "INIT_MODEL_ENGINE",
							label: "Init Script",
							type: "text",
							required: true,
							disabled: true,
							default:
								"from genai_client import OpenAiEmbedder;${VAR_NAME} = OpenAiEmbedder(model_name = '${MODEL}', api_key = '${OPEN_AI_KEY}')",
							category: "Settings",
						},
					],
				},
			],
		},
		{
			name: "Self Hosted",
			types: [
				{
					model_types: ["llm"],
					fields: [
						{
							key: CATALOG_NAME_KEY,
							label: "Catalog Name",
							type: "text",
							required: true,
							category: "General",
							rules: {
								pattern: CATALOG_NAME_PATTERN_RULE,
								custom_rules: {
									value: 'CheckEngineName ( "[VALUE]") ;',
									message:
										"This Catalog name has already been used, please try another.",
								},
							},
						},
						{
							key: "MODEL_TYPE",
							label: "Model Type",
							type: "hidden",
							disabled: true,
							required: true,
							default: "TEXT_GENERATION",
							category: "General",
						},
						{
							key: "MODEL_BRAND",
							label: "Model Brand",
							type: "hidden",
							disabled: true,
							required: true,
							default: "OPEN_AI",
							category: "General",
						},
						{
							key: "MODEL",
							label: "Model Name",
							type: "text",
							disabled: false,
							required: true,
							category: "General",
						},
						{
							key: "VAR_NAME",
							label: "Variable Name",
							type: "hidden",
							required: true,
							disabled: true,
							value: "myModel",
							category: "General",
						},
						{
							key: "ENDPOINT",
							label: "Endpoint",
							type: "url",
							required: true,
							category: "Credentials",
						},
						{
							key: "OPEN_AI_KEY",
							label: "API Key",
							type: "password",
							required: true,
							category: "Credentials",
						},
						{
							key: "MAX_TOKENS",
							label: "Max Completion Tokens",
							type: "number",
							required: true,
							rules: {
								pattern: {
									value: /^[1-9]\d*$/,
									message:
										"Max Token must be a positive integer",
								},
							},
							category: "Settings",
						},
						{
							key: "CONTEXT_WINDOW",
							label: "Context Window",
							type: "number",
							required: true,
							rules: {
								pattern: {
									value: /^[1-9]\d*$/,
									message:
										"Context Window must be a positive integer",
								},
							},
							category: "Settings",
						},
						{
							key: "KEEP_INPUT_OUTPUT",
							label: "Record Questions and Responses",
							type: "select",
							options: ["true", "false"],
							required: true,
							default: "true",
							category: "Settings",
						},
						{
							key: "KEEP_CONVERSATION_HISTORY",
							label: "Keep Conversation History",
							type: "select",
							options: ["true", "false"],
							required: true,
							default: "true",
							category: "Settings",
						},
						{
							key: "INIT_MODEL_ENGINE",
							label: "Init Script",
							type: "text",
							required: true,
							disabled: true,
							helperText:
								"Note: Self Hosted is connected using the OpenAI specification.",
							default:
								"import genai_client;${VAR_NAME} = genai_client.OpenAiClient(endpoint = '${ENDPOINT}', model_name = '${MODEL}', api_key = '${OPEN_AI_KEY}')",
							category: "Settings",
						},
					],
				},
				{
					model_types: ["embedding"],
					fields: [
						{
							key: CATALOG_NAME_KEY,
							label: "Catalog Name",
							type: "text",
							required: true,
							category: "General",
							rules: {
								pattern: CATALOG_NAME_PATTERN_RULE,
								custom_rules: {
									value: 'CheckEngineName ( "[VALUE]") ;',
									message:
										"This Catalog name has already been used, please try another.",
								},
							},
						},
						{
							key: "MODEL_TYPE",
							label: "Model Type",
							type: "hidden",
							disabled: true,
							required: true,
							default: "OPEN_AI",
							category: "General",
						},
						{
							key: "MODEL_BRAND",
							label: "Model Brand",
							type: "hidden",
							disabled: true,
							required: true,
							default: "OPEN_AI",
							category: "General",
						},
						{
							key: "DEPLOYMENT_TYPE",
							label: "Deployment Type",
							type: "select",
							options: ["vLLM", "TGI"],
							required: true,
							default: "vLLM",
							category: "General",
						},
						{
							key: "MODEL",
							label: "Model Name",
							type: "text",
							disabled: false,
							required: true,
							category: "General",
						},
						{
							key: "ENDPOINT",
							label: "Endpoint",
							type: "url",
							required: true,
							category: "Credentials",
						},
						{
							key: "KEEP_INPUT_OUTPUT",
							label: "Record Questions and Responses",
							type: "select",
							options: ["true", "false"],
							required: true,
							default: "true",
							category: "Settings",
						},
					],
				},
			],
		},
		{
			name: "Perplexity",
			types: [
				{
					model_types: ["llm"],
					fields: [
						{
							key: CATALOG_NAME_KEY,
							label: "Catalog Name",
							type: "text",
							required: true,
							category: "General",
							rules: {
								pattern: CATALOG_NAME_PATTERN_RULE,
								custom_rules: {
									value: 'CheckEngineName ( "[VALUE]") ;',
									message:
										"This Catalog name has already been used, please try another.",
								},
							},
						},
						{
							key: "MODEL_TYPE",
							label: "Model Type",
							type: "hidden",
							disabled: true,
							required: true,
							default: "OPEN_AI",
							category: "General",
						},
						{
							key: "MODEL_BRAND",
							label: "Model Brand",
							type: "hidden",
							disabled: true,
							required: true,
							default: "PERPLEXITY",
							category: "General",
						},
						{
							key: "MODEL",
							label: "Model ID",
							type: "text",
							disabled: true,
							required: true,
							category: "General",
						},
						{
							key: "VAR_NAME",
							label: "Variable Name",
							type: "hidden",
							required: true,
							disabled: true,
							value: "myModel",
							category: "General",
						},
						{
							key: "OPEN_AI_KEY",
							label: "Perplexity API Key",
							type: "password",
							required: true,
							category: "Credentials",
						},
						{
							key: "ENDPOINT",
							label: "Endpoint",
							type: "url",
							required: true,
							disabled: true,
							default: "https://api.perplexity.ai",
							value: "https://api.perplexity.ai",
							category: "Credentials",
						},
						{
							key: "MAX_TOKENS",
							label: "Max Completion Tokens",
							type: "number",
							required: true,
							default: 16400,
							rules: {
								pattern: {
									value: /^[1-9]\d*$/,
									message:
										"Max Token must be a positive integer",
								},
							},
							category: "Settings",
						},
						{
							key: "CONTEXT_WINDOW",
							label: "Context Window",
							type: "number",
							required: true,
							default: 128000,
							rules: {
								pattern: {
									value: /^[1-9]\d*$/,
									message:
										"Context Window must be a positive integer",
								},
							},
							category: "Settings",
						},
						{
							key: "KEEP_INPUT_OUTPUT",
							label: "Record Questions and Responses",
							type: "select",
							options: ["true", "false"],
							required: true,
							default: "true",
							category: "Settings",
						},
						{
							key: "KEEP_CONVERSATION_HISTORY",
							label: "Keep Conversation History",
							type: "select",
							options: ["true", "false"],
							required: true,
							default: "true",
							category: "Settings",
						},
						{
							key: "INIT_MODEL_ENGINE",
							label: "Init Script",
							type: "text",
							required: true,
							disabled: true,
							helperText:
								"Note: Perplexity is connected using the OpenAI specification.",
							default:
								"import genai_client;${VAR_NAME} = genai_client.OpenAiClient(endpoint = '${ENDPOINT}', model_name='${MODEL}', chat_type = 'chat-completion', api_key='${OPEN_AI_KEY}')",
							category: "Settings",
						},
					],
				},
			],
		},
		{
			name: "xAI",
			types: [
				{
					model_types: ["llm"],
					fields: [
						{
							key: CATALOG_NAME_KEY,
							label: "Catalog Name",
							type: "text",
							required: true,
							category: "General",
							rules: {
								pattern: CATALOG_NAME_PATTERN_RULE,
								custom_rules: {
									value: 'CheckEngineName ( "[VALUE]") ;',
									message:
										"This Catalog name has already been used, please try another.",
								},
							},
						},
						{
							key: "MODEL_TYPE",
							label: "Model Type",
							type: "hidden",
							disabled: true,
							required: true,
							default: "OPEN_AI",
							category: "General",
						},
						{
							key: "MODEL_BRAND",
							label: "Model Brand",
							type: "hidden",
							disabled: true,
							required: true,
							default: "GROK",
							category: "General",
						},
						{
							key: "MODEL",
							label: "Model ID",
							type: "text",
							disabled: true,
							required: true,
							category: "General",
						},
						{
							key: "VAR_NAME",
							label: "Variable Name",
							type: "hidden",
							required: true,
							disabled: true,
							value: "myModel",
							category: "General",
						},
						{
							key: "CHAT_TYPE",
							label: "Chat Type",
							type: "select",
							options: ["chat-completion", "responses"],
							required: true,
							default: "responses",
							category: "General",
						},
						{
							key: "OPEN_AI_KEY",
							label: "xAI API Key",
							type: "password",
							required: true,
							category: "Credentials",
							helperText: "https://console.x.ai",
						},
						{
							key: "ENDPOINT",
							label: "Endpoint",
							type: "url",
							required: true,
							default: "https://api.x.ai/v1",
							category: "Credentials",
							helperText:
								"For models that xAI offers in its US region, https://us.api.x.ai/v1 keeps requests in the United States.",
						},
						{
							key: "MAX_TOKENS",
							label: "Max Tokens (Max Completion Tokens)",
							type: "number",
							required: true,
							default: 128000,
							rules: {
								pattern: {
									value: /^[1-9]\d*$/,
									message:
										"Max Token must be a positive integer",
								},
							},
							category: "Settings",
						},
						{
							key: "CONTEXT_WINDOW",
							label: "Context Window",
							type: "number",
							required: true,
							default: 500000,
							rules: {
								pattern: {
									value: /^[1-9]\d*$/,
									message:
										"Context Window must be a positive integer",
								},
							},
							category: "Settings",
						},
						{
							key: "KEEP_INPUT_OUTPUT",
							label: "Record Questions and Responses",
							type: "select",
							options: ["true", "false"],
							required: true,
							default: "true",
							category: "Settings",
						},
						{
							key: "KEEP_CONVERSATION_HISTORY",
							label: "Keep Conversation History",
							type: "select",
							options: ["true", "false"],
							required: true,
							default: "true",
							category: "Settings",
						},
						{
							key: "INIT_MODEL_ENGINE",
							label: "Init Script",
							type: "text",
							required: true,
							disabled: true,
							helperText:
								"Note: xAI is connected using the OpenAI specification.",
							default:
								"import genai_client;${VAR_NAME} = genai_client.OpenAiClient(endpoint = '${ENDPOINT}', model_name = '${MODEL}', api_key = '${OPEN_AI_KEY}', chat_type = '${CHAT_TYPE}')",
							category: "Settings",
						},
					],
				},
			],
		},
		{
			name: "Model Router",
			types: [
				{
					model_types: ["llm"],
					fields: [
						{
							key: CATALOG_NAME_KEY,
							label: "Catalog Name",
							type: "text",
							required: true,
							category: "General",
							rules: {
								pattern: CATALOG_NAME_PATTERN_RULE,
								custom_rules: {
									value: 'CheckEngineName ( "[VALUE]") ;',
									message:
										"This Catalog name has already been used, please try another.",
								},
							},
						},
						{
							key: "DESCRIPTION",
							label: "Description",
							type: "textarea",
							required: false,
							category: "General",
							helperText:
								"Optional catalog description shown to users browsing this model.",
						},
						{
							key: "MODEL_TYPE",
							label: "Model Type",
							type: "hidden",
							disabled: true,
							required: true,
							default: "MODEL_ROUTER",
							category: "General",
						},
						{
							key: "MODEL",
							label: "Model Name",
							type: "hidden",
							disabled: true,
							required: true,
							default: "model-router",
							category: "General",
						},
						{
							key: "ROUTER_CONFIG_JSON",
							label: "Routing",
							type: "router-config",
							required: true,
							default: createDefaultRouterConfigValue(),
							helperText:
								"Saved as router.json in the engine's assets folder.",
							category: "Settings",
						},
						{
							key: "KEEP_INPUT_OUTPUT",
							label: "Record Questions and Responses",
							type: "select",
							options: ["true", "false"],
							required: true,
							default: "true",
							category: "Settings",
						},
						{
							key: "KEEP_CONVERSATION_HISTORY",
							label: "Keep Conversation History",
							type: "select",
							options: ["true", "false"],
							required: true,
							default: "true",
							category: "Settings",
						},
					],
					advanced: [],
				},
			],
		},
	],
};

// https://platform.openai.com/docs/models
// https://console.cloud.google.com/vertex-ai/model-garden
// https://aws.amazon.com/bedrock/model-choice/
// https://build.nvidia.com/models
interface AnthropicProviderFormConfigOptions {
	initModelEngine: string;
	provider: string;
	providerFieldType?: FieldType;
	replaceOpenAiKeyWithApiKey?: boolean;
	removeApiVersion?: boolean;
	removeChatType?: boolean;
	useCustomModelInput?: boolean;
}

const buildAnthropicProviderFormConfig = ({
	initModelEngine,
	provider,
	providerFieldType = "hidden",
	replaceOpenAiKeyWithApiKey = false,
	removeApiVersion = false,
	removeChatType = false,
	useCustomModelInput = false,
}: AnthropicProviderFormConfigOptions): ModelFormConfig => ({
	fieldOverrides: [
		...(useCustomModelInput
			? [
					{
						key: "MODEL",
						patch: {
							default: "",
							value: "",
							disabled: false,
							helperText:
								"Enter your Azure deployment name for this model.",
						},
					} satisfies ModelFieldOverride,
				]
			: []),
		...(replaceOpenAiKeyWithApiKey
			? [
					{
						key: "OPEN_AI_KEY",
						replace: {
							key: "API_KEY",
							label: "API Key",
							type: "password",
							required: true,
							category: "Credentials",
						},
					} satisfies ModelFieldOverride,
				]
			: []),
		...(removeApiVersion
			? [
					{
						key: "API_VERSION",
						remove: true,
					} satisfies ModelFieldOverride,
				]
			: []),
		...(removeChatType
			? [{ key: "CHAT_TYPE", remove: true } satisfies ModelFieldOverride]
			: []),
		{
			key: "INIT_MODEL_ENGINE",
			patch: {
				default: initModelEngine,
				value: initModelEngine,
				disabled: true,
			},
		},
	],
	appendFields: [
		{
			insertAfterKey: "MODEL",
			field: {
				key: "PROVIDER",
				label: "Provider",
				type: providerFieldType,
				required: true,
				disabled: true,
				default: provider,
				value: provider,
				category: "General",
			},
		},
	],
});

const AWS_BEDROCK_ANTHROPIC_INIT_MODEL_ENGINE =
	"import genai_client;${VAR_NAME} = genai_client.AnthropicClient(model_name = '${MODEL}', provider = '${PROVIDER}', aws_region='${AWS_REGION}', aws_access_key='${AWS_ACCESS_KEY}', aws_secret_key='${AWS_SECRET_KEY}')";

const AZURE_ANTHROPIC_INIT_MODEL_ENGINE =
	"import genai_client;${VAR_NAME} = genai_client.AnthropicClient(model_name = '${MODEL}', provider = '${PROVIDER}', endpoint = '${ENDPOINT}', api_key = '${API_KEY}')";

const GOOGLE_ANTHROPIC_INIT_MODEL_ENGINE =
	"import genai_client;${VAR_NAME} = genai_client.AnthropicClient(model_name = '${MODEL}', provider = '${PROVIDER}', region='${GCP_REGION}', project='${PROJECT}', service_account_credentials = ${SERVICE_ACCOUNT_CREDENTIALS})";

export const AWS_BEDROCK_ANTHROPIC_FORM_CONFIG =
	buildAnthropicProviderFormConfig({
		initModelEngine: AWS_BEDROCK_ANTHROPIC_INIT_MODEL_ENGINE,
		provider: "bedrock",
		providerFieldType: "text",
	});

const AZURE_ANTHROPIC_FORM_CONFIG = buildAnthropicProviderFormConfig({
	initModelEngine: AZURE_ANTHROPIC_INIT_MODEL_ENGINE,
	provider: "azure",
	providerFieldType: "text",
	replaceOpenAiKeyWithApiKey: true,
	removeApiVersion: true,
	removeChatType: true,
	useCustomModelInput: true,
});

export const GOOGLE_ANTHROPIC_FORM_CONFIG = buildAnthropicProviderFormConfig({
	initModelEngine: GOOGLE_ANTHROPIC_INIT_MODEL_ENGINE,
	provider: "google",
	providerFieldType: "text",
});

const AZURE_GROK_INIT_MODEL_ENGINE =
	"import genai_client;${VAR_NAME} = genai_client.AzureOpenAiClient(api_key = '${OPEN_AI_KEY}', endpoint = '${ENDPOINT}', model_name = '${MODEL}', chat_type = '${CHAT_TYPE}')";

/**
 * A Grok deployment on Microsoft Foundry. Foundry serves it from its OpenAI v1
 * endpoint, which takes the deployment name as the model and no API version.
 */
const AZURE_GROK_FORM_CONFIG: ModelFormConfig = {
	fieldOverrides: [
		{
			key: "MODEL",
			patch: {
				label: "Model (Deployment Name)",
				default: "",
				value: "",
				disabled: false,
				helperText:
					"Enter your Foundry deployment name for this model.",
			},
		},
		{
			key: "ENDPOINT",
			patch: {
				label: "Foundry Endpoint",
				helperText:
					"Enter the endpoint of your Foundry resource or project, ending in /openai/v1.",
			},
		},
		{
			key: "OPEN_AI_KEY",
			patch: { label: "Foundry API Key" },
		},
		{
			key: "API_VERSION",
			remove: true,
		},
		{
			key: "INIT_MODEL_ENGINE",
			patch: {
				default: AZURE_GROK_INIT_MODEL_ENGINE,
				value: AZURE_GROK_INIT_MODEL_ENGINE,
			},
		},
	],
};

/**
 * A partner model on Google Cloud that runs through OpenAiClient rather than the
 * Gemini client. It signs in with the same service account.
 */
const buildGooglePartnerFormConfig = ({
	initModelEngine,
	region,
	regionHelperText,
}: {
	initModelEngine: string;
	region: string;
	regionHelperText: string;
}): ModelFormConfig => ({
	fieldOverrides: [
		{
			key: "GCP_REGION",
			patch: {
				default: region,
				helperText: regionHelperText,
			},
		},
		// the choice between Gemini's own two APIs
		{
			key: "GENERATION_API",
			remove: true,
		},
		{
			key: "INIT_MODEL_ENGINE",
			patch: {
				default: initModelEngine,
				value: initModelEngine,
				disabled: true,
			},
		},
	],
	appendFields: [
		{
			insertAfterKey: "MODEL",
			field: {
				key: "PROVIDER",
				label: "Provider",
				type: "text",
				required: true,
				disabled: true,
				default: "google",
				value: "google",
				category: "General",
			},
		},
	],
});

/**
 * A Grok model on Google Cloud, which Google serves in the OpenAI format. The
 * Responses API is the one that takes a reasoning effort for Grok there.
 */
export const GOOGLE_GROK_FORM_CONFIG = buildGooglePartnerFormConfig({
	initModelEngine:
		"import genai_client;${VAR_NAME} = genai_client.OpenAiClient(model_name = '${MODEL}', provider = '${PROVIDER}', region='${GCP_REGION}', project='${PROJECT}', service_account_credentials = ${SERVICE_ACCOUNT_CREDENTIALS}, chat_type = 'responses')",
	region: "global",
	regionHelperText:
		"Google serves Grok from global. Grok 4.6 and 4.7 are also served from us, which keeps requests in the United States.",
});

/**
 * A Mistral model on Google Cloud, which Google serves from Mistral's own address
 * in Mistral's version of Chat Completions. Its models there have no reasoning
 * setting.
 */
export const GOOGLE_MISTRAL_FORM_CONFIG = buildGooglePartnerFormConfig({
	initModelEngine:
		"import genai_client;${VAR_NAME} = genai_client.OpenAiClient(model_name = '${MODEL}', provider = '${PROVIDER}', publisher = 'mistralai', region='${GCP_REGION}', project='${PROJECT}', service_account_credentials = ${SERVICE_ACCOUNT_CREDENTIALS}, chat_type = 'chat-completion', chat_reasoning_mode = 'none')",
	region: "us-central1",
	regionHelperText:
		"Google serves Mistral from us-central1 and europe-west4.",
});

export const withModelTokenLimits = (
	baseFormConfig: ModelFormConfig | undefined,
	maxTokens: number,
	contextWindow: number,
): ModelFormConfig => {
	const existingFieldOverrides = (
		baseFormConfig?.fieldOverrides ?? []
	).filter(
		(override) =>
			override.key !== "MAX_TOKENS" && override.key !== "CONTEXT_WINDOW",
	);

	return {
		...(baseFormConfig ?? {}),
		fieldOverrides: [
			...existingFieldOverrides,
			{
				key: "MAX_TOKENS",
				patch: { default: maxTokens },
			},
			{
				key: "CONTEXT_WINDOW",
				patch: { default: contextWindow },
			},
		],
	};
};
export const MODEL_VERSIONS: ModelVersionsByProvider = {
	Jev: JEV_MODEL_VERSIONS,
	"Model Router": [
		{
			name: "model-router",
			display: "Model Router",
			icon: "/src/assets/img/model_routing.svg",
			modelBrand: "SEMOSS",
			embedding: false,
			skipCatalogMetadata: true,
			description:
				"Route requests across your existing model engines by keyword, LLM classification, or weighted round-robin - with failover and sticky conversations.",
		},
	],
	Anthropic: [
		{
			name: "other-anthropic-model",
			display: "Other Anthropic Model",
			icon: "/src/assets/img/CLAUDE_AI.svg",
			modelBrand: "CLAUDE",
			embedding: false,
			link: "https://docs.anthropic.com/en/docs/models-overview",
			description:
				"Configure any Anthropic Claude model not listed above by entering your preferred model ID and custom init script.",
			formConfig: OTHER_MODEL_FORM_CONFIG_BY_PROVIDER.Anthropic,
		},
	],
	"AWS Bedrock": [
		{
			name: "anthropic.claude-haiku-4-5-20251001-v1:0",
			display: "Claude Haiku 4.5 (Bedrock)",
			icon: "/src/assets/img/CLAUDE_AI.svg",
			modelBrand: "CLAUDE",
			embedding: false,
			link: "https://docs.anthropic.com/en/docs/models-overview",
			description:
				"Fast Claude model with near-frontier intelligence served through AWS Bedrock.",
			formConfig: withModelTokenLimits(
				AWS_BEDROCK_ANTHROPIC_FORM_CONFIG,
				64000,
				200000,
			),
		},
		{
			name: "anthropic.claude-sonnet-4-5-20250929-v1:0",
			display: "Claude Sonnet 4.5 (Bedrock)",
			icon: "/src/assets/img/CLAUDE_AI.svg",
			modelBrand: "CLAUDE",
			embedding: false,
			link: "https://docs.anthropic.com/en/docs/models-overview",
			description:
				"High-capability Claude model for advanced reasoning and coding on AWS Bedrock.",
			formConfig: withModelTokenLimits(
				AWS_BEDROCK_ANTHROPIC_FORM_CONFIG,
				64000,
				200000,
			),
		},
		{
			name: "anthropic.claude-sonnet-4-6",
			display: "Claude Sonnet 4.6 (Bedrock)",
			icon: "/src/assets/img/CLAUDE_AI.svg",
			modelBrand: "CLAUDE",
			embedding: false,
			link: "https://docs.anthropic.com/en/docs/models-overview",
			description:
				"Balanced Claude model on Bedrock for strong reasoning, coding, and high-throughput production use cases.",
			formConfig: withModelTokenLimits(
				AWS_BEDROCK_ANTHROPIC_FORM_CONFIG,
				64000,
				1000000,
			),
		},
		{
			name: "anthropic.claude-opus-4-6-v1",
			display: "Claude Opus 4.6 (Bedrock)",
			icon: "/src/assets/img/CLAUDE_AI.svg",
			modelBrand: "CLAUDE",
			embedding: false,
			link: "https://docs.anthropic.com/en/docs/models-overview",
			description:
				"Most intelligent Claude model hosted on Bedrock for complex reasoning and coding tasks.",
			formConfig: withModelTokenLimits(
				AWS_BEDROCK_ANTHROPIC_FORM_CONFIG,
				128000,
				1000000,
			),
		},
		{
			name: "anthropic.claude-opus-4-7",
			display: "Claude Opus 4.7 (Bedrock)",
			icon: "/src/assets/img/CLAUDE_AI.svg",
			modelBrand: "CLAUDE",
			embedding: false,
			link: "https://docs.aws.amazon.com/bedrock/latest/userguide/model-card-anthropic-claude-opus-4-7.html",
			description:
				"Frontier Claude Opus model on Bedrock with advanced software engineering, superior vision, and long-running agentic capabilities.",
			formConfig: withModelTokenLimits(
				AWS_BEDROCK_ANTHROPIC_FORM_CONFIG,
				128000,
				1000000,
			),
		},
		{
			name: "amazon.nova-2-multimodal-embeddings-v1:0",
			display: "Amazon Nova 2 Multimodal Embeddings",
			icon: "/src/assets/img/BEDROCK.svg",
			embedding: true,
			link: "https://docs.aws.amazon.com/bedrock/latest/userguide/model-ids.html",
			description:
				"Amazon Nova embedding model for semantic search across text, images, and video.",
		},
		{
			name: "amazon.nova-2-sonic-v1:0",
			display: "Amazon Nova 2 Sonic",
			icon: "/src/assets/img/BEDROCK.svg",
			embedding: false,
			audio: true,
			disable: true,
			link: "https://docs.aws.amazon.com/bedrock/latest/userguide/model-ids.html",
			description:
				"Amazon Nova 2 Sonic model for speech and text interaction workflows on Bedrock.",
			formConfig: withModelTokenLimits(undefined, 65000, 1000000),
		},
		{
			name: "amazon.nova-premier-v1:0",
			display: "Amazon Nova Premier",
			icon: "/src/assets/img/BEDROCK.svg",
			embedding: false,
			link: "https://docs.aws.amazon.com/bedrock/latest/userguide/model-ids.html",
			description:
				"Amazon Nova Premier model for high-capability multimodal reasoning and enterprise workflows.",
			formConfig: withModelTokenLimits(undefined, 10000, 1000000),
		},
		{
			name: "amazon.rerank-v1:0",
			display: "Amazon Rerank 1.0",
			icon: "/src/assets/img/BEDROCK.svg",
			modelType: "reranking",
			embedding: false,
			link: "https://docs.aws.amazon.com/bedrock/latest/userguide/rerank-supported.html",
			description:
				"Amazon reranking model for improving search relevance and retrieval quality in RAG pipelines.",
		},
		{
			name: "cohere.rerank-v3-5:0",
			display: "Cohere Rerank 3.5",
			icon: "/src/assets/img/BEDROCK.svg",
			modelType: "reranking",
			embedding: false,
			link: "https://docs.aws.amazon.com/bedrock/latest/userguide/rerank-supported.html",
			description:
				"Cohere's multilingual reranking model on Bedrock for ordering search results by how well they answer a question.",
		},
		{
			name: "amazon.titan-embed-text-v1",
			display: "Amazon Titan Embeddings G1 - Text",
			icon: "/src/assets/img/BEDROCK.svg",
			embedding: true,
			link: "https://docs.aws.amazon.com/bedrock/latest/userguide/model-ids.html",
			description:
				"Amazon Titan text embedding model for semantic search, clustering, and retrieval use cases.",
		},
		{
			name: "amazon.titan-image-generator-v2:0",
			display: "Amazon Titan Image Generator G1 v2",
			icon: "/src/assets/img/BEDROCK.svg",
			embedding: false,
			image: true,
			link: "https://docs.aws.amazon.com/bedrock/latest/userguide/model-ids.html",
			description:
				"Amazon Titan image generation model for text-to-image creation and visual asset workflows.",
		},
		{
			name: "amazon.titan-embed-image-v1",
			display: "Amazon Titan Multimodal Embeddings G1",
			icon: "/src/assets/img/BEDROCK.svg",
			embedding: true,
			link: "https://docs.aws.amazon.com/bedrock/latest/userguide/model-ids.html",
			description:
				"Amazon Titan multimodal embedding model for joint text-image semantic representation tasks.",
		},
		{
			name: "amazon.titan-embed-text-v2:0",
			display: "Amazon Titan Text Embeddings V2",
			icon: "/src/assets/img/BEDROCK.svg",
			embedding: true,
			link: "https://docs.aws.amazon.com/bedrock/latest/userguide/model-ids.html",
			description:
				"Amazon Titan V2 text embeddings model for large-scale semantic indexing and retrieval.",
		},
		{
			name: "amazon.titan-tg1-large",
			display: "Amazon Titan Text Large",
			icon: "/src/assets/img/BEDROCK.svg",
			embedding: false,
			link: "https://docs.aws.amazon.com/bedrock/latest/userguide/model-ids.html",
			description:
				"Amazon Titan large text generation model for long-form and higher-quality language tasks.",
		},
		{
			name: "other-aws-bedrock-model",
			display: "Other AWS Bedrock Model",
			icon: "/src/assets/img/BEDROCK.svg",
			modelBrand: "BEDROCK",
			embedding: false,
			link: "https://docs.aws.amazon.com/bedrock/latest/userguide/model-ids.html",
			description:
				"Configure any AWS Bedrock model not listed above by entering the model ID and custom init script details.",
			formConfig: OTHER_MODEL_FORM_CONFIG_BY_PROVIDER["AWS Bedrock"],
		},
		{
			name: "other-aws-bedrock-embedding-model",
			display: "Other AWS Bedrock Embedding Model",
			icon: "/src/assets/img/BEDROCK.svg",
			modelBrand: "BEDROCK",
			embedding: true,
			link: "https://docs.aws.amazon.com/bedrock/latest/userguide/model-ids.html",
			description:
				"Configure any AWS Bedrock embedding model not listed above by entering the model ID and custom init script details.",
			formConfig: OTHER_MODEL_FORM_CONFIG_BY_PROVIDER["AWS Bedrock"],
		},
	],
	"Azure OpenAI": [
		{
			name: "azure-openai",
			display: "Azure Open AI",
			icon: "/src/assets/img/AZURE_OPEN_AI.svg",
			embedding: false,
			link: "https://learn.microsoft.com/azure/ai-services/openai/concepts/models",
			description:
				"Enterprise-grade OpenAI models deployed on Azure with enhanced security, compliance, and regional availability for production workloads.",
			formConfig: {
				fieldOverrides: [
					{
						key: "MODEL",
						patch: {
							label: "Model (Deployment Name)",
							default: "",
							value: "",
							disabled: false,
							helperText:
								"Enter your Azure deployment name for this model.",
						},
					},
				],
			},
		},
		{
			name: "azure-open-ai-embeddings",
			display: "Azure OpenAI Embeddings",
			icon: "/src/assets/img/AZURE_OPEN_AI.svg",
			embedding: true,
			link: "https://learn.microsoft.com/azure/ai-services/openai/concepts/models#embeddings",
			description:
				"Azure-hosted text embedding model for semantic search, similarity matching, and content recommendations with enterprise security.",
		},
		{
			name: "claude-models",
			display: "Claude (Azure)",
			icon: "/src/assets/img/CLAUDE_AI.svg",
			modelBrand: "CLAUDE",
			embedding: false,
			link: "https://learn.microsoft.com/azure/ai-foundry/model-inference/concepts/models",
			description:
				"Fast Anthropic Claude model hosted on Azure AI inference endpoints.",
			formConfig: withModelTokenLimits(
				AZURE_ANTHROPIC_FORM_CONFIG,
				64000,
				200000,
			),
		},
		{
			name: "grok-4.7",
			display: "Grok 4.7 (Azure)",
			icon: "/src/assets/img/GROK.svg",
			modelBrand: "GROK",
			embedding: false,
			link: "https://learn.microsoft.com/azure/foundry/foundry-models/concepts/models-sold-directly-by-azure",
			description:
				"xAI's frontier model for long-running agents, coding, and knowledge work, hosted on Microsoft Foundry.",
			formConfig: AZURE_GROK_FORM_CONFIG,
			// Foundry counts input and output together, so the output default
			// leaves space in the window for the prompt
			hostTokenLimits: { maxTokens: 128000, contextWindow: 500000 },
		},
		{
			name: "grok-4.6",
			display: "Grok 4.6 (Azure)",
			icon: "/src/assets/img/GROK.svg",
			modelBrand: "GROK",
			embedding: false,
			link: "https://learn.microsoft.com/azure/foundry/foundry-models/concepts/models-sold-directly-by-azure",
			description:
				"xAI's model for agents, coding, and knowledge work, hosted on Microsoft Foundry.",
			formConfig: {
				...AZURE_GROK_FORM_CONFIG,
				fieldOverrides: [
					...(AZURE_GROK_FORM_CONFIG.fieldOverrides ?? []),
					// Foundry serves this version through Chat Completions only
					{
						key: "CHAT_TYPE",
						patch: {
							options: ["chat-completion"],
							default: "chat-completion",
						},
					},
				],
			},
			hostTokenLimits: { maxTokens: 128000, contextWindow: 200000 },
		},
		{
			name: "other-azure-openai-model",
			display: "Other Azure OpenAI Model",
			icon: "/src/assets/img/AZURE_OPEN_AI.svg",
			modelBrand: "AZURE_OPEN_AI",
			embedding: false,
			link: "https://learn.microsoft.com/azure/ai-services/openai/concepts/models",
			description:
				"Configure any Azure OpenAI chat/completion deployment by entering your custom deployment name and init script.",
			formConfig: OTHER_MODEL_FORM_CONFIG_BY_PROVIDER["Azure OpenAI"],
		},
		{
			name: "other-azure-openai-embedding-model",
			display: "Other Azure OpenAI Embedding Model",
			icon: "/src/assets/img/AZURE_OPEN_AI.svg",
			modelBrand: "AZURE_OPEN_AI",
			embedding: true,
			link: "https://learn.microsoft.com/azure/ai-services/openai/concepts/models#embeddings",
			description:
				"Configure a custom Azure OpenAI embedding deployment by entering your own deployment name and editing the init script as needed.",
			formConfig: {
				fieldOverrides: [
					{
						key: "MODEL",
						replace: {
							key: "MODEL",
							label: "Model (Deployment Name)",
							type: "text",
							required: true,
							default: "",
							value: "",
							category: "General",
							helperText:
								"Enter your Azure deployment name for this embedding model.",
						},
					},
					{
						key: "INIT_MODEL_ENGINE",
						patch: { disabled: false },
					},
				],
			},
		},
	],
	Embedded: [
		{
			name: "NeMo",
			display: "NeMo",
			icon: "/src/assets/img/NEMO.png",
			modelBrand: "NEMO",
			embedding: false,
			disable: true,
		},
		{
			name: "Orca",
			display: "Orca",
			icon: "/src/assets/img/ORCA.png",
			modelBrand: "ORCA",
			embedding: false,
		},
		{
			name: "Replit Code Model",
			display: "Replit Code Model",
			icon: "/src/assets/img/REPLIT_CODE.png",
			modelBrand: "REPLIT_CODE_MODEL",
			embedding: false,
			disable: true,
		},
		{
			name: "Stablity AI",
			display: "Stablity AI",
			icon: "/src/assets/img/STABILITY_AI.png",
			modelBrand: "STABLITY_AI",
			embedding: false,
			disable: true,
		},
		{
			name: "cross-encoder/ms-marco-MiniLM-L6-v2",
			display: "MiniLM Reranker",
			icon: "/src/assets/img/HUGGINGFACE_COLOR.svg",
			modelBrand: "HUGGINGFACE",
			modelType: "reranking",
			embedding: false,
			link: "https://huggingface.co/cross-encoder/ms-marco-MiniLM-L6-v2",
			description:
				"Small English reranking model that runs on your own machine, without an API key, and orders search results by how well they answer a question.",
		},
		{
			name: "other-embedded-model",
			display: "Other Embedded Model",
			icon: "/src/assets/img/BRAIN.png",
			modelBrand: "HUGGINGFACE",
			embedding: false,
			description:
				"Configure any embedded model not listed above by supplying its model name and custom init script.",
			formConfig: OTHER_MODEL_FORM_CONFIG_BY_PROVIDER.Embedded,
		},
	],
	"Google Gemini": [
		{
			name: "claude-haiku-4-5@20251001",
			display: "Claude Haiku 4.5 (Vertex)",
			icon: "/src/assets/img/CLAUDE_AI.svg",
			modelBrand: "CLAUDE",
			embedding: false,
			link: "https://cloud.google.com/vertex-ai/generative-ai/docs/partner-models/claude",
			description:
				"Low-latency Anthropic Claude model served via Vertex AI partner model infrastructure.",
			formConfig: withModelTokenLimits(
				GOOGLE_ANTHROPIC_FORM_CONFIG,
				64000,
				200000,
			),
		},
		{
			name: "claude-sonnet-4-6",
			display: "Claude Sonnet 4.6 (Vertex)",
			icon: "/src/assets/img/CLAUDE_AI.svg",
			modelBrand: "CLAUDE",
			embedding: false,
			link: "https://cloud.google.com/vertex-ai/generative-ai/docs/partner-models/claude",
			description:
				"Anthropic Claude model served through Vertex AI partner models for enterprise workflows on GCP.",
			formConfig: withModelTokenLimits(
				GOOGLE_ANTHROPIC_FORM_CONFIG,
				64000,
				1000000,
			),
		},
		{
			name: "claude-opus-4-6",
			display: "Claude Opus 4.6 (Vertex)",
			icon: "/src/assets/img/CLAUDE_AI.svg",
			modelBrand: "CLAUDE",
			embedding: false,
			link: "https://cloud.google.com/vertex-ai/generative-ai/docs/partner-models/claude",
			description:
				"Anthropic Claude model served through Vertex AI partner models for enterprise workflows on GCP.",
			formConfig: withModelTokenLimits(
				GOOGLE_ANTHROPIC_FORM_CONFIG,
				128000,
				1000000,
			),
		},
		{
			name: "claude-opus-4-7",
			display: "Claude Opus 4.7 (Vertex)",
			icon: "/src/assets/img/CLAUDE_AI.svg",
			modelBrand: "CLAUDE",
			embedding: false,
			link: "https://docs.cloud.google.com/vertex-ai/generative-ai/docs/partner-models/claude/opus-4-7",
			description:
				"Frontier Claude Opus model on Vertex AI with advanced software engineering, superior vision, and long-running agentic capabilities.",
			formConfig: withModelTokenLimits(
				GOOGLE_ANTHROPIC_FORM_CONFIG,
				128000,
				1000000,
			),
		},
		{
			name: "gemini-embedding-2",
			display: "Gemini Embedding 2",
			icon: "/src/assets/img/GEMINI_COLOR.svg",
			modelBrand: "GEMINI",
			embedding: true,
			image: true,
			audio: true,
			link: "https://ai.google.dev/gemini-api/docs/models/gemini-embedding-2",
			description:
				"Google's first natively multimodal embedding model - unifies text, image, video, audio, and document inputs in a single embedding space for cross-modal search and retrieval.",
		},
		{
			name: "gemini-embedding-001",
			display: "Gemini Embedding 001",
			icon: "/src/assets/img/GEMINI_COLOR.svg",
			modelBrand: "GEMINI",
			embedding: true,
			link: "https://cloud.google.com/vertex-ai/generative-ai/docs/embeddings/get-text-embeddings",
			description:
				"Google's unified text embedding model on Vertex AI for semantic search, clustering, and retrieval.",
		},
		{
			name: "text-embedding-005",
			display: "Text Embedding 005",
			icon: "/src/assets/img/GEMINI_COLOR.svg",
			modelBrand: "GEMINI",
			embedding: true,
			link: "https://cloud.google.com/vertex-ai/generative-ai/docs/embeddings/get-text-embeddings",
			description:
				"Vertex AI English text and code embedding model optimized for retrieval and similarity tasks.",
		},
		{
			name: "other-google-gemini-embedding-model",
			display: "Other Google Embedding Model",
			icon: "/src/assets/img/GEMINI_COLOR.svg",
			modelBrand: "GEMINI",
			embedding: true,
			link: "https://cloud.google.com/vertex-ai/generative-ai/docs/embeddings/get-text-embeddings",
			description:
				"Configure any Vertex-hosted Google embedding model by entering a custom model ID.",
			formConfig: {
				fieldOverrides: [
					{
						key: "MODEL",
						patch: { default: "", value: "", disabled: false },
					},
				],
			},
		},
		{
			name: "other-google-gemini-model",
			display: "Other Google Gemini Model",
			icon: "/src/assets/img/GEMINI_COLOR.svg",
			modelBrand: "GEMINI",
			embedding: false,
			link: "https://cloud.google.com/vertex-ai/generative-ai/docs/models",
			description:
				"Configure any Vertex-hosted Gemini or partner model not listed above with a custom model ID and init script.",
			formConfig: OTHER_MODEL_FORM_CONFIG_BY_PROVIDER["Google Gemini"],
		},
	],
	"NVIDIA NIM": [
		{
			name: "nvidia/embed-qa-4",
			display: "EMBED QA 4",
			icon: "/src/assets/img/NEMO.png",
			embedding: true,
			link: "https://build.nvidia.com/nvidia/embed-qa-4",
			description:
				"NVIDIA's question-answering embedding model optimized for semantic search and information retrieval tasks.",
		},
		{
			name: "nvidia/nemotron-3.5-rerank-8b",
			display: "Nemotron 3.5 Rerank 8B",
			icon: "/src/assets/img/NEMO.png",
			modelType: "reranking",
			embedding: false,
			link: "https://build.nvidia.com/nvidia/nemotron-3_5-rerank-8b",
			description:
				"NVIDIA's reranking model for improving search result relevance and document retrieval accuracy.",
		},
		{
			name: "other-nvidia-nim-embedding-model",
			display: "Other NVIDIA NIM Embedding Model",
			icon: "/src/assets/img/NEMO.png",
			modelBrand: "NEMO",
			embedding: true,
			link: "https://build.nvidia.com/models",
			description:
				"Connect an embedding model through the hosted NVIDIA API or a self-hosted NIM endpoint.",
			formConfig: OTHER_MODEL_FORM_CONFIG_BY_PROVIDER["NVIDIA NIM"],
		},
		{
			name: "other-nvidia-nim-reranking-model",
			display: "Other NVIDIA NIM Reranking Model",
			icon: "/src/assets/img/NEMO.png",
			modelBrand: "NEMO",
			modelType: "reranking",
			embedding: false,
			link: "https://build.nvidia.com/models",
			description:
				"Connect a reranking model through the hosted NVIDIA API or a self-hosted NIM endpoint.",
			formConfig: {
				fieldOverrides: [
					...(OTHER_MODEL_FORM_CONFIG_BY_PROVIDER["NVIDIA NIM"]
						.fieldOverrides ?? []),
					// each hosted reranking model has its own URL
					{ key: "ENDPOINT", patch: { default: "" } },
				],
			},
		},
		{
			name: "other-nvidia-nim-model",
			display: "Other NVIDIA NIM Model",
			icon: "/src/assets/img/NEMO.png",
			modelBrand: "NEMO",
			embedding: false,
			link: "https://build.nvidia.com/models",
			description:
				"Connect a text-generation model through the hosted NVIDIA API or a self-hosted NIM endpoint.",
			formConfig: OTHER_MODEL_FORM_CONFIG_BY_PROVIDER["NVIDIA NIM"],
		},
	],
	OpenAI: [
		{
			name: "gpt-image-2.5-sunburst",
			display: "GPT Image 2.5 Sunburst",
			icon: "/src/assets/img/OPEN_AI.svg",
			image: true,
			description:
				"High-quality image generation and editing model for detailed visual work.",
			link: "https://developers.openai.com/api/docs/models/gpt-image-2.5-sunburst",
		},
		{
			name: "gpt-image-2.5-flare",
			display: "GPT Image 2.5 Flare",
			icon: "/src/assets/img/OPEN_AI.svg",
			image: true,
			description:
				"Fast image generation and editing model for everyday use.",
			link: "https://developers.openai.com/api/docs/models/gpt-image-2.5-flare",
		},
		{
			name: "gpt-audio",
			display: "gpt-audio",
			icon: "/src/assets/img/OPEN_AI.svg",
			audio: true,
			disable: true,
			description:
				"First generally available GPT audio model supporting audio input and output via Chat Completions.",
			link: "https://platform.openai.com/docs/models/gpt-audio",
		},
		{
			name: "text-embedding-3-large",
			display: "text-embedding-3-large",
			icon: "/src/assets/img/OPEN_AI.svg",
			embedding: true,
			description:
				"Most capable multilingual embedding model for semantic search, clustering, recommendations, anomaly detection, and classification.",
			link: "https://platform.openai.com/docs/models/text-embedding-3-large",
		},
		{
			name: "text-embedding-3-small",
			display: "text-embedding-3-small",
			icon: "/src/assets/img/OPEN_AI.svg",
			embedding: true,
			description:
				"Smaller, cost-efficient embedding model for semantic similarity, search, and lightweight classification tasks.",
			link: "https://platform.openai.com/docs/models/text-embedding-3-small",
		},
		{
			name: "other-openai-model",
			display: "Other OpenAI Model",
			icon: "/src/assets/img/OPEN_AI.svg",
			modelBrand: "OPEN_AI",
			embedding: false,
			link: "https://platform.openai.com/docs/models",
			description:
				"Configure any OpenAI model not listed above by entering the model ID and editing init script details.",
			formConfig: OTHER_MODEL_FORM_CONFIG_BY_PROVIDER.OpenAI,
		},
		{
			name: "other-openai-embeddings",
			display: "Other OpenAI Embedding Model",
			icon: "/src/assets/img/OPEN_AI.svg",
			modelBrand: "OPEN_AI",
			embedding: true,
			link: "https://developers.openai.com/api/docs/models",
			description:
				"Configure a custom OpenAI embedding model by entering any embedding model ID.",
			formConfig: {
				fieldOverrides: [
					{
						key: "MODEL",
						patch: { default: "", value: "", disabled: false },
					},
				],
			},
		},
	],
	"Self Hosted": [
		{
			name: "Falcon",
			display: "Falcon",
			icon: "/src/assets/img/FALCON_AI.png",
			modelBrand: "FALCON",
			embedding: false,
			link: "https://huggingface.co/tiiuae/falcon-40b",
			description:
				"TII's high-performance open-source model for general-purpose text generation and reasoning.",
			formConfig: {
				fieldOverrides: [
					{
						key: "CONTEXT_WINDOW",
						patch: { default: 2048 },
					},
				],
			},
		},
		{
			name: "Flan T5 Large",
			display: "Flan T5 Large",
			icon: "/src/assets/img/FLAN.jpg",
			modelBrand: "FLAN_T5_LARGE",
			embedding: false,
			link: "https://huggingface.co/google/flan-t5-large",
			description:
				"Google's instruction-tuned T5 variant for multi-task language understanding and generation.",
			formConfig: {
				fieldOverrides: [
					{
						key: "CONTEXT_WINDOW",
						patch: { default: 512 },
					},
				],
			},
		},
		{
			name: "Flan T5 XXL",
			display: "Flan T5 XXL",
			icon: "/src/assets/img/FLAN.jpg",
			modelBrand: "FLAN_T5_LARGE",
			embedding: false,
			link: "https://huggingface.co/google/flan-t5-xxl",
			description:
				"Largest Flan-T5 model offering superior performance on complex reasoning and instruction-following tasks.",
			formConfig: {
				fieldOverrides: [
					{
						key: "CONTEXT_WINDOW",
						patch: { default: 512 },
					},
				],
			},
		},
		{
			name: "Llama3 405B",
			display: "Llama3 405B",
			icon: "/src/assets/img/META_COLOR.svg",
			modelBrand: "META",
			embedding: false,
			link: "https://huggingface.co/meta-llama/Llama-3.1-405B-Instruct",
			description:
				"Meta's largest Llama 3.1 model for top-tier reasoning, complex instructions, and enterprise-grade tasks.",
			formConfig: {
				fieldOverrides: [
					{
						key: "CONTEXT_WINDOW",
						patch: { default: 128000 },
					},
				],
			},
		},
		{
			name: "Llama3 70B",
			display: "Llama3 70B",
			icon: "/src/assets/img/META_COLOR.svg",
			modelBrand: "META",
			embedding: false,
			link: "https://huggingface.co/meta-llama/Llama-3.1-70B-Instruct",
			description:
				"High-performance Llama 3.1 70B model balancing quality and speed for production reasoning workloads.",
			formConfig: {
				fieldOverrides: [
					{
						key: "CONTEXT_WINDOW",
						patch: { default: 128000 },
					},
				],
			},
		},
		{
			name: "Llama3 8B",
			display: "Llama3 8B",
			icon: "/src/assets/img/META_COLOR.svg",
			modelBrand: "META",
			embedding: false,
			link: "https://huggingface.co/meta-llama/Llama-3.1-8B-Instruct",
			description:
				"Meta's efficient Llama 3.1 8B model for chat, instruction following, and general text generation.",
			formConfig: {
				fieldOverrides: [
					{
						key: "CONTEXT_WINDOW",
						patch: { default: 128000 },
					},
				],
			},
		},
		{
			name: "Mosaic ML",
			display: "Mosaic ML",
			icon: "/src/assets/img/MOSAIC.png",
			modelBrand: "MOSAIC_ML",
			embedding: false,
			link: "https://huggingface.co/mosaicml/mpt-7b",
			description:
				"MosaicML's open-source MPT model for efficient training and deployment of language tasks.",
			formConfig: {
				fieldOverrides: [
					{
						key: "CONTEXT_WINDOW",
						patch: { default: 2048 },
					},
				],
			},
		},
		{
			name: "Replit code model – 3b",
			display: "Replit code model – 3b",
			icon: "/src/assets/img/REPLIT_CODE.png",
			modelBrand: "REPLIT_CODE_MODEL",
			embedding: false,
			link: "https://huggingface.co/replit/replit-code-v1-3b",
			description:
				"Replit's code-specialized model for code completion, generation, and programming assistance.",
			formConfig: {
				fieldOverrides: [
					{
						key: "CONTEXT_WINDOW",
						patch: { default: 2048 },
					},
				],
			},
		},
		{
			name: "other-self-hosted-model",
			display: "Other Self Hosted Model",
			icon: "/src/assets/img/HUGGINGFACE_COLOR.svg",
			modelBrand: "HUGGINGFACE",
			embedding: false,
			link: "https://platform.openai.com/docs/models",
			description:
				"Configure any OpenAI-compatible/self-hosted model not listed above with your own model name and init script.",
			formConfig: OTHER_MODEL_FORM_CONFIG_BY_PROVIDER["Self Hosted"],
		},
		{
			name: "other-self-hosted-embedding-model",
			display: "Other Self Hosted Embedding Model",
			icon: "/src/assets/img/HUGGINGFACE_COLOR.svg",
			modelBrand: "HUGGINGFACE",
			embedding: true,
			link: "https://platform.openai.com/docs/guides/embeddings",
			description:
				"Configure any OpenAI-compatible embedding model by providing your model name and endpoint.",
			formConfig: {
				fieldOverrides: [
					{
						key: "MODEL_TYPE",
						patch: {
							default: "TEXT_GENERATION",
							value: "TEXT_GENERATION",
						},
					},
					{
						key: "MODEL",
						patch: { default: "", value: "", disabled: false },
					},
					{
						key: "DEPLOYMENT_TYPE",
						patch: {
							options: ["TGI"],
							default: "TGI",
							value: "TGI",
							disabled: true,
						},
					},
				],
				appendFields: [
					{
						insertAfterKey: "MODEL",
						field: {
							key: "VAR_NAME",
							label: "Variable Name",
							type: "hidden",
							required: true,
							disabled: true,
							default: "myModel",
							value: "myModel",
							category: "General",
						},
					},
					{
						insertAfterKey: "KEEP_INPUT_OUTPUT",
						field: {
							key: "INIT_MODEL_ENGINE",
							label: "Init Script",
							type: "text",
							required: true,
							disabled: false,
							default:
								"import genai_client;${VAR_NAME} = genai_client.TextEmbeddingsInference(model_name='${MODEL}', endpoint = '${ENDPOINT}')",
							category: "Settings",
						},
					},
				],
			},
		},
	],
	Perplexity: [
		{
			name: "other-perplexity-model",
			display: "Other Perplexity Model",
			icon: "/src/assets/img/PERPLEXITY.svg",
			modelBrand: "PERPLEXITY",
			embedding: false,
			link: "https://docs.perplexity.ai/models/model-cards",
			description:
				"Configure any Perplexity model not listed above with a custom model ID while keeping the fixed Perplexity endpoint.",
			formConfig: OTHER_MODEL_FORM_CONFIG_BY_PROVIDER.Perplexity,
		},
	],
	xAI: [
		{
			name: "grok-4.20-multi-agent-0309",
			display: "Grok 4.20 Multi-Agent",
			icon: "/src/assets/img/GROK.svg",
			modelBrand: "GROK",
			embedding: false,
			link: "https://docs.x.ai/developers/model-capabilities/text/multi-agent",
			description:
				"Grok model that runs several agents in parallel for research, reasoning, and long tasks.",
			formConfig: {
				fieldOverrides: [
					// xAI serves this model through the Responses API only
					{
						key: "CHAT_TYPE",
						patch: { options: ["responses"] },
					},
				],
			},
		},
		{
			name: "other-xai-model",
			display: "Other xAI Model",
			icon: "/src/assets/img/GROK.svg",
			modelBrand: "GROK",
			embedding: false,
			link: "https://docs.x.ai/developers/models",
			description:
				"Configure any xAI model not listed above with a custom model ID.",
			formConfig: OTHER_MODEL_FORM_CONFIG_BY_PROVIDER.xAI,
		},
	],
};
