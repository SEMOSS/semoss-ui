import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import { type ReactNode, useState } from "react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ModelImportPage } from "./model-import.page";

const { runPixel, navigate } = vi.hoisted(() => ({
	runPixel: vi.fn(),
	navigate: vi.fn(),
}));

vi.mock("@semoss/sdk/react", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/sdk/react")>()),
	useSessionInsight: () => ({
		run: runPixel,
		upload: vi.fn(),
		insightId: "",
	}),
}));

vi.mock("@/hooks/useStepper", () => ({
	useStepper: () => {
		const [isLoading, setIsLoading] = useState(false);
		return { isLoading, setIsLoading };
	},
}));

vi.mock("@/hooks/useNavigate", () => ({ useNavigate: () => navigate }));
vi.mock("@/components/shared/navbar-header", () => ({
	NavbarHeader: () => null,
}));
vi.mock("@/components/shared/navbar-left", () => ({
	NavbarLeft: ({ children }: { children: ReactNode }) => children,
}));

const CATALOG = {
	google: [
		{
			key: "grok-4.7",
			modelId: "xai/grok-4.7",
			name: "Grok 4.7",
			description: "Model for agents and coding",
			provider: "xai",
			contextLimit: 500000,
			outputLimit: 500000,
		},
		{
			key: "mistral-medium-3",
			modelId: "mistral-medium-3",
			name: "Mistral Medium 3",
			description: "Model for multilingual chat",
			provider: "mistral",
			contextLimit: 131072,
			outputLimit: 104857,
		},
	],
};

beforeEach(() => {
	vi.clearAllMocks();
	vi.stubGlobal(
		"ResizeObserver",
		class {
			observe = vi.fn();
			unobserve = vi.fn();
			disconnect = vi.fn();
		},
	);
	Element.prototype.scrollIntoView = vi.fn();
	vi.spyOn(window, "scrollTo").mockImplementation(() => {});
	runPixel.mockImplementation(async (pixel: string) => ({
		errors: [],
		pixelReturn: [
			{
				operationType: ["SUCCESS"],
				output: pixel.startsWith("CreateModelEngine")
					? { engine_id: "grok-test-engine" }
					: pixel.includes("CheckEngineName")
						? { exists: false }
						: pixel.startsWith("ListStaticModelCatalog")
							? CATALOG
							: {},
			},
		],
	}));
});

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

const openCard = async (name: RegExp) => {
	render(
		<MemoryRouter>
			<ModelImportPage />
		</MemoryRouter>,
	);
	fireEvent.click(await screen.findByRole("button", { name }));
	await screen.findByLabelText("Catalog Name", { exact: false });
};

const fillField = (label: string, value: string) =>
	fireEvent.change(screen.getByLabelText(label, { exact: false }), {
		target: { value },
	});

const submitConfiguration = async (): Promise<Record<string, unknown>> => {
	const connect = screen.getByRole("button", { name: "Connect" });
	await waitFor(() => expect(connect).toBeEnabled());
	fireEvent.click(connect);
	await waitFor(() =>
		expect(navigate).toHaveBeenCalledWith("/model/grok-test-engine"),
	);
	const createCall = runPixel.mock.calls.find(([pixel]) =>
		pixel.startsWith("CreateModelEngine"),
	);
	const details = createCall?.[0].match(/modelDetails=\[(.*)\]\)$/)?.[1];
	expect(details).toBeDefined();
	return JSON.parse(details ?? "{}");
};

describe("Bedrock reranking import", () => {
	it.each([
		[/^Amazon Rerank 1\.0 /, "amazon.rerank-v1:0"],
		[/^Cohere Rerank 3\.5 /, "cohere.rerank-v3-5:0"],
	])("connects %s through the reranking client", async (card, model) => {
		await openCard(card);
		fillField("Catalog Name", "Bedrock Rerank Test");
		fillField("AWS Access Key", "test-access-key");
		fillField("AWS Secret Access Key", "test-secret-key");
		const payload = await submitConfiguration();
		expect(payload).toMatchObject({
			MODEL: model,
			MODEL_TYPE: "RERANK",
			AWS_REGION: "us-west-2",
			CAPABILITY: "RERANKING",
		});
		expect(payload.INIT_MODEL_ENGINE).toBe(
			// biome-ignore lint/suspicious/noTemplateCurlyInString: The server expands Python init placeholders.
			"import genai_client;${VAR_NAME} = genai_client.BedrockReranker(modelId = '${MODEL}', region='${AWS_REGION}', access_key = '${AWS_ACCESS_KEY}', secret_key = '${AWS_SECRET_KEY}')",
		);
	});
});

describe("local reranking import", () => {
	it("connects the small reranking model without any credentials", async () => {
		await openCard(/^MiniLM Reranker /);
		fillField("Catalog Name", "Local Rerank Test");
		const payload = await submitConfiguration();
		expect(payload).toMatchObject({
			MODEL: "cross-encoder/ms-marco-MiniLM-L6-v2",
			MODEL_TYPE: "RERANK",
			CAPABILITY: "RERANKING",
		});
		expect(payload.INIT_MODEL_ENGINE).toBe(
			// biome-ignore lint/suspicious/noTemplateCurlyInString: The server expands Python init placeholders.
			"import genai_client;${VAR_NAME} = genai_client.LocalReranker(model_name='${MODEL}')",
		);
	});
});

describe("partner model import", () => {
	it("connects a typed model to xAI through the Responses API", async () => {
		await openCard(/^Other xAI Model /);
		fillField("Catalog Name", "Grok Test");
		fillField("Model ID", "grok-4.7");
		fillField("xAI API Key", "test-only-key");

		const payload = await submitConfiguration();

		expect(payload).toMatchObject({
			MODEL: "grok-4.7",
			MODEL_TYPE: "OPEN_AI",
			MODEL_BRAND: "GROK",
			ENDPOINT: "https://api.x.ai/v1",
			CHAT_TYPE: "responses",
			MODEL_PROVIDER: "XAI",
			SERVING_PROVIDER: "XAI",
		});
		expect(payload.INIT_MODEL_ENGINE).toContain(
			// biome-ignore lint/suspicious/noTemplateCurlyInString: The server expands Python init placeholders.
			"genai_client.OpenAiClient(endpoint = '${ENDPOINT}'",
		);
	});

	it("connects to Google with a service account, not the Gemini client", async () => {
		await openCard(/^Grok 4\.7 Model for agents/);
		fillField("Catalog Name", "Grok Google Test");
		fillField("Project", "my-project");
		fillField("Service Account Credentials", '{"type":"service_account"}');

		const payload = await submitConfiguration();

		expect(payload).toMatchObject({
			MODEL: "xai/grok-4.7",
			MODEL_TYPE: "VERTEX",
			MODEL_BRAND: "GROK",
			PROVIDER: "google",
			GCP_REGION: "global",
			MAX_TOKENS: 128000,
			CONTEXT_WINDOW: 500000,
			MODEL_PROVIDER: "XAI",
			SERVING_PROVIDER: "GOOGLE_VERTEX",
		});
		expect(payload).not.toHaveProperty("GENERATION_API");
		expect(payload.INIT_MODEL_ENGINE).toContain(
			// biome-ignore lint/suspicious/noTemplateCurlyInString: The server expands Python init placeholders.
			"genai_client.OpenAiClient(model_name = '${MODEL}', provider = '${PROVIDER}'",
		);
	});

	it("connects Mistral on Google from Mistral's own address", async () => {
		await openCard(/^Mistral Medium 3 Model for multilingual chat/);
		fillField("Catalog Name", "Mistral Google Test");
		fillField("Project", "my-project");
		fillField("Service Account Credentials", '{"type":"service_account"}');

		const payload = await submitConfiguration();

		expect(payload).toMatchObject({
			MODEL: "mistral-medium-3",
			MODEL_TYPE: "VERTEX",
			MODEL_BRAND: "MISTRAL_AI",
			PROVIDER: "google",
			GCP_REGION: "us-central1",
			MAX_TOKENS: 32000,
			CONTEXT_WINDOW: 128000,
			MODEL_PROVIDER: "MISTRAL_AI",
			SERVING_PROVIDER: "GOOGLE_VERTEX",
		});
		expect(payload).not.toHaveProperty("GENERATION_API");
		for (const setting of [
			"genai_client.OpenAiClient(",
			"publisher = 'mistralai'",
			"chat_type = 'chat-completion'",
		]) {
			expect(payload.INIT_MODEL_ENGINE).toContain(setting);
		}
	});

	it("connects a Foundry deployment by its name, with no API version", async () => {
		await openCard(/^Grok 4\.6 \(Azure\) /);
		fillField("Catalog Name", "Grok Azure Test");
		fillField("Model (Deployment Name)", "my-grok");
		fillField(
			"Foundry Endpoint",
			"https://my-resource.services.ai.azure.com/openai/v1",
		);
		fillField("Foundry API Key", "test-only-key");

		const payload = await submitConfiguration();

		expect(payload).toMatchObject({
			MODEL: "my-grok",
			MODEL_TYPE: "AZURE_OPEN_AI",
			MODEL_BRAND: "GROK",
			CHAT_TYPE: "chat-completion",
			MAX_TOKENS: 128000,
			CONTEXT_WINDOW: 200000,
			MODEL_PROVIDER: "XAI",
			SERVING_PROVIDER: "AZURE_OPENAI",
		});
		expect(payload).not.toHaveProperty("API_VERSION");
		expect(payload.INIT_MODEL_ENGINE).not.toContain("api_version");
	});
});
