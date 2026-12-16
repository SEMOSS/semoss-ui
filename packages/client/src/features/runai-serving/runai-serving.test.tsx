import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
	within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import {
	afterAll,
	afterEach,
	beforeAll,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from "vitest";
import { ModelServingPage } from "@/pages/settings/model-serving.page";

const mocks = vi.hoisted(() => ({
	runPixel: vi.fn(),
	usePixel: vi.fn(),
}));

vi.mock("@semoss/sdk/react", () => ({
	runPixel: mocks.runPixel,
	usePixel: mocks.usePixel,
}));

vi.mock("@/hooks/useSettings", () => ({
	useSettings: () => ({ adminMode: true }),
}));

function answer(output: unknown, operationType = ["OPERATION"]) {
	return {
		errors: operationType.includes("ERROR") ? [String(output)] : [],
		insightId: "insight-runai",
		pixelReturn: [
			{
				isMeta: false,
				operationType,
				output,
				pixelExpression: "",
				pixelId: "1",
				timeToRun: 1,
			},
		],
	};
}

const RUNNING_MODEL = {
	workloadId: "4966b4cb-b449-46c8-9b2d-3b1b0483ace1",
	name: "inkling2-small",
	type: "Inference",
	clusterId: "67f63f7a-26b4-42f0-b0a5-78ff3ecd857d",
	projectId: "4500019",
	projectName: "teamworks",
	namespace: "runai-teamworks",
	submittedBy: "kunalppatel9@deloitte.com",
	image: "vllm/vllm-openai:nightly",
	state: "READY",
	phase: "Running",
	runningPods: 1,
	allocatedGpus: 4,
	requestedGpus: 4,
	nodePools: ["default"],
	endpoint:
		"https://inkling2-small-runai-teamworks.s2saifactory.deloitte.com",
	endpoints: [],
	authorizationType: "authenticatedUsers",
	authRequired: true,
	autoscaling: { minReplicas: 1, maxReplicas: 2, metric: "concurrency" },
	warnings: [],
};

const SCALED_ZERO_MODEL = {
	...RUNNING_MODEL,
	workloadId: "5966b4cb-b449-46c8-9b2d-3b1b0483ace2",
	name: "qwen-7b-idle",
	state: "SCALED_TO_ZERO",
	phase: "Running",
	runningPods: 0,
	allocatedGpus: 0,
	requestedGpus: 1,
	authRequired: false,
	authorizationType: "public",
	endpoint: "https://qwen-7b-runai-teamworks.s2saifactory.deloitte.com",
	autoscaling: { minReplicas: 0, maxReplicas: 1 },
};

const CAPACITY = {
	clusterId: "67f63f7a-26b4-42f0-b0a5-78ff3ecd857d",
	projectId: "4500019",
	gpus: { totalGpus: 72, freeGpus: null, allocatedGpus: null },
	nodePools: [
		{
			nodePoolId: "100000",
			name: "default",
			clusterId: "67f63f7a-26b4-42f0-b0a5-78ff3ecd857d",
			phase: "Ready",
			gpuTypes: [
				{
					type: "NVIDIA-GB300",
					gpuMemoryBytes: 298013687808,
					totalDevices: 72,
				},
			],
		},
	],
	project: {
		projectId: "4500019",
		projectName: "teamworks",
		namespace: "runai-teamworks",
		gpuQuota: 8,
		gpuAllocated: 4,
		gpuQuotaRemaining: 4,
	},
	activeHolders: [
		{
			workloadId: RUNNING_MODEL.workloadId,
			name: "inkling2-small",
			allocatedGpus: 4,
		},
	],
	warnings: [],
};

const GPU_METRICS = {
	scope: "project",
	clusterId: "67f63f7a-26b4-42f0-b0a5-78ff3ecd857d",
	projectId: "4500019",
	window: "1h",
	start: "2026-12-08T15:00:00Z",
	end: "2026-12-08T16:00:00Z",
	numberOfSamples: 10,
	clusterMetrics: [],
	projectMetrics: [
		{
			type: "GPU_UTILIZATION",
			latest: 62,
			values: [
				{ timestamp: "2026-12-08T15:30:00Z", value: 40 },
				{ timestamp: "2026-12-08T16:00:00Z", value: 62 },
			],
		},
		{
			type: "GPU_ALLOCATION",
			latest: 4,
			values: [{ timestamp: "2026-12-08T16:00:00Z", value: 4 }],
		},
	],
	nodeMetrics: [],
	warnings: [],
};

const TEMPLATES = [
	{
		templateId: "tpl-vllm-1",
		name: "llama-3-8b-vllm",
		description: "Approved vLLM template",
		scope: "project",
		image: "vllm/vllm-openai:latest",
		requestedGpus: 1,
		nodePools: ["default"],
	},
];

beforeAll(() => {
	vi.stubGlobal(
		"ResizeObserver",
		class ResizeObserver {
			observe() {}
			unobserve() {}
			disconnect() {}
		},
	);
});

afterAll(() => {
	vi.unstubAllGlobals();
});

beforeEach(() => {
	mocks.runPixel.mockImplementation(async (pixel: string) => {
		if (pixel.startsWith("ListRunaiClusters(")) {
			return answer({
				count: 1,
				clusters: [
					{
						clusterId: "67f63f7a-26b4-42f0-b0a5-78ff3ecd857d",
						name: "s2saifactory",
						state: "Connected",
					},
				],
			});
		}
		if (pixel.startsWith("ListRunaiProjects(")) {
			return answer({
				count: 1,
				projects: [
					{
						projectId: "4500019",
						name: "teamworks",
						clusterId: "67f63f7a-26b4-42f0-b0a5-78ff3ecd857d",
						gpuQuota: 8,
					},
				],
			});
		}
		if (pixel.startsWith("ListRunaiNodePools(")) {
			return answer({ count: 1, nodePools: CAPACITY.nodePools });
		}
		if (pixel.startsWith("ListRunaiModels(")) {
			return answer({
				count: 2,
				models: [RUNNING_MODEL, SCALED_ZERO_MODEL],
			});
		}
		if (pixel.startsWith("GetRunaiCapacity(")) {
			return answer(CAPACITY);
		}
		if (pixel.startsWith("GetRunaiGpuMetrics(")) {
			return answer(GPU_METRICS);
		}
		if (pixel.startsWith("ListRunaiInferenceTemplates(")) {
			return answer({ count: TEMPLATES.length, templates: TEMPLATES });
		}
		if (pixel.startsWith("ListRunaiModelEngines(")) {
			return answer({
				count: 1,
				engines: [
					{
						engineId: "eng-1",
						engineName: "Inkling2 Small",
						endpoint:
							"https://inkling2-small-runai-teamworks.s2saifactory.deloitte.com/v1",
						model: "inkling2-small",
						workloadId: RUNNING_MODEL.workloadId,
						workloadName: "inkling2-small",
						authRequired: true,
						calls: ["inkling2-small"],
					},
				],
			});
		}
		if (pixel.startsWith("GetRunaiModelStatus(")) {
			return answer({
				...RUNNING_MODEL,
				spec: {
					image: "vllm/vllm-openai:nightly",
					command:
						'bash -c "exec vllm serve /models/Inkling-2-Small --served-model-name thinkingmachines/Inkling-2-Small --tensor-parallel-size 4"',
					compute: {
						gpuDevicesRequest: 4,
						cpuCoreRequest: 32,
						cpuMemoryRequest: "256G",
						largeShmRequest: true,
					},
					servingPort: {
						container: 8000,
						protocol: "http",
						authorizationType: "public",
					},
					servingConfiguration: {
						initializationTimeoutSeconds: 3600,
					},
					autoscaling: { minReplicas: 1, maxReplicas: 1 },
					storage: {
						pvc: [
							{
								existingPvc: true,
								claimName: "teamworks-modelstore-vast",
								path: "/models",
							},
						],
						emptyDirVolume: [
							{
								name: "dshm",
								path: "/dev/shm",
								medium: "Memory",
								sizeLimit: "64Gi",
							},
						],
					},
				},
				pods: [],
				revisions: [],
				recentEvents: [],
			});
		}
		if (pixel.startsWith("GetRunaiModelDiagnostics(")) {
			return answer({
				workloadId: RUNNING_MODEL.workloadId,
				likelyCause: "FailedScheduling: insufficient nvidia.com/gpu",
				warningEvents: [],
				events: [
					{
						id: "ev-1",
						type: "Warning",
						reason: "FailedScheduling",
						message: "insufficient nvidia.com/gpu",
						source: "scheduler",
					},
				],
				history: [],
				pods: [
					{
						podId: "p-1",
						name: "inkling2-pod-0",
						nodeName: "usvdcensprd009",
						k8sPhase: "Running",
					},
				],
				revisions: [
					{
						revisionId: "rev-1",
						name: "inkling2-small-00001",
						phase: "Ready",
						events: [],
						pods: [],
					},
				],
				warnings: [],
			});
		}
		if (pixel.startsWith("StartRunaiModel(")) {
			return answer({
				...SCALED_ZERO_MODEL,
				state: "STARTING",
				action: "woke",
			});
		}
		if (pixel.startsWith("StopRunaiModel(")) {
			return answer({
				workloadId: RUNNING_MODEL.workloadId,
				name: "inkling2-small",
				mode: "scale_to_zero",
				stopped: true,
			});
		}
		if (pixel.startsWith("ScaleRunaiModel(")) {
			return answer({
				...RUNNING_MODEL,
				autoscaling: { minReplicas: 0, maxReplicas: 1 },
			});
		}
		if (pixel.startsWith("MatchStaticModelMetadata(")) {
			return answer({
				exactMatch: "",
				matches: [
					{
						key: "mistral-small-2506",
						name: "Mistral Small",
						provider: "MISTRAL_AI",
						score: 0.88,
					},
				],
				allKeys: [
					"mistral-small-2506",
					"meta-llama/llama-3-8b-instruct",
				],
			});
		}
		if (pixel.startsWith("GetStaticModelMetadata(")) {
			return answer({
				id: "mistral-small-2506",
				provider: "MISTRAL_AI",
				family: "mistral",
				context_length: 131072,
				max_output_tokens: 8192,
				input_modalities: ["text"],
				output_modalities: ["text"],
				tool_call: true,
			});
		}
		if (pixel.startsWith("CreateRunaiModelEngine(")) {
			return answer({
				workloadId: RUNNING_MODEL.workloadId,
				name: RUNNING_MODEL.name,
				catalogKey: "mistral-small-2506",
				engine: {
					database_id: "50a9d589-596f-433c-bd2d-169ac4e5d635",
					database_name: "inkling2-small",
				},
			});
		}
		throw new Error(`Unexpected pixel in Run:ai test: ${pixel}`);
	});
});

afterEach(() => {
	cleanup();
	mocks.runPixel.mockReset();
	mocks.usePixel.mockReset();
});

function renderRunaiPage() {
	return render(
		<MemoryRouter initialEntries={["/settings/model-serving"]}>
			<ModelServingPage />
		</MemoryRouter>,
	);
}

describe("NVIDIA Run:ai Model Serving UI", () => {
	it("renders project quota, node pool hardware, GPU metrics, and inference models", async () => {
		renderRunaiPage();

		expect(
			await screen.findByRole("button", { name: "inkling2-small" }),
		).toBeInTheDocument();
		expect(screen.getByText(/4 of 8 GPUs allocated/)).toBeInTheDocument();
		expect(screen.getByText(/72× NVIDIA-GB300/)).toBeInTheDocument();
		expect(
			await screen.findByRole("heading", {
				name: /GPU metrics \(project\)/i,
			}),
		).toBeInTheDocument();
		expect(screen.getByText("62%")).toBeInTheDocument();

		const table = screen.getByRole("table", {
			name: /NVIDIA Run:ai inference models/,
		});
		const runningRow = within(table).getByRole("row", {
			name: /inkling2-small/,
		});
		expect(within(runningRow).getByText("Ready")).toBeInTheDocument();
		expect(within(runningRow).getByText("Bearer auth")).toBeInTheDocument();
		expect(
			within(runningRow).getByRole("link", { name: "Inkling2 Small" }),
		).toHaveAttribute("href", "/model/eng-1/settings/model");

		const idleRow = within(table).getByRole("row", {
			name: /qwen-7b-idle/,
		});
		expect(within(idleRow).getByText("Scaled to zero")).toBeInTheDocument();
		expect(
			within(idleRow).getByRole("button", { name: "Wake qwen-7b-idle" }),
		).toBeInTheDocument();
	});

	it("wakes a scaled-to-zero model and spins down a running model via Stop dialog", async () => {
		renderRunaiPage();

		fireEvent.click(
			await screen.findByRole("button", { name: "Wake qwen-7b-idle" }),
		);
		await waitFor(() => {
			expect(mocks.runPixel).toHaveBeenCalledWith(
				expect.stringContaining(
					`StartRunaiModel(workloadId=["${SCALED_ZERO_MODEL.workloadId}"]`,
				),
			);
		});

		fireEvent.click(
			screen.getByRole("button", { name: "Stop inkling2-small" }),
		);
		const dialog = await screen.findByRole("dialog", {
			name: "Spin down inkling2-small?",
		});
		fireEvent.click(
			within(dialog).getByRole("button", { name: "Scale to Zero" }),
		);
		await waitFor(() => {
			expect(mocks.runPixel).toHaveBeenCalledWith(
				expect.stringContaining(
					`StopRunaiModel(workloadId=["${RUNNING_MODEL.workloadId}"], mode=["scale_to_zero"]`,
				),
			);
		});
		expect(
			await screen.findByRole("button", { name: /Stopping\.\.\./ }),
		).toBeDisabled();
	});

	it("opens details sheet with diagnostics and deploys from the Templates tab", async () => {
		renderRunaiPage();

		fireEvent.click(
			await screen.findByRole("button", { name: "inkling2-small" }),
		);
		const sheet = await screen.findByRole("dialog");
		expect(
			within(sheet).getByRole("link", { name: "Open Engine" }),
		).toHaveAttribute("href", "/model/eng-1/settings/model");
		fireEvent.mouseDown(
			within(sheet).getByRole("tab", { name: "Diagnostics" }),
		);
		fireEvent.click(
			within(sheet).getByRole("tab", { name: "Diagnostics" }),
		);
		expect(
			await within(sheet).findByText(
				"FailedScheduling: insufficient nvidia.com/gpu",
			),
		).toBeInTheDocument();
		expect(
			within(sheet).getByText("inkling2-small-00001"),
		).toBeInTheDocument();
		expect(within(sheet).getByText("usvdcensprd009")).toBeInTheDocument();

		// Close sheet and switch to Templates tab
		fireEvent.keyDown(sheet, { key: "Escape" });
		const templatesTab = screen.getByRole("tab", { name: "Templates" });
		fireEvent.mouseDown(templatesTab);
		fireEvent.click(templatesTab);
		expect(await screen.findByText("llama-3-8b-vllm")).toBeInTheDocument();

		fireEvent.click(screen.getByRole("button", { name: "Deploy" }));
		expect(
			await screen.findByRole("dialog", {
				name: "Deploy Run:ai Inference Model",
			}),
		).toBeInTheDocument();
	});

	it("places NVIDIA Run:ai first by default and keeps KServe cleanly separated", async () => {
		renderRunaiPage();

		expect(
			await screen.findByRole("button", { name: "inkling2-small" }),
		).toBeInTheDocument();

		const switcher = screen.getByRole("group", {
			name: "Model serving platform",
		});
		const radios = within(switcher).getAllByRole("radio");
		expect(radios).toHaveLength(2);
		expect(radios[0]).toHaveTextContent("NVIDIA Run:ai");
		expect(radios[1]).toHaveTextContent("KServe");
		expect(radios[0]).toHaveAttribute("aria-checked", "true");
		expect(radios[1]).toHaveAttribute("aria-checked", "false");
		// No KServe pixels should have been invoked while Run:ai is active
		for (const [pixel] of mocks.runPixel.mock.calls) {
			expect(String(pixel)).not.toMatch(
				/ListServedModels|GetServedModel/,
			);
		}
	});

	it("shows a calm setup card without metric warnings when NVIDIA Run:ai is not enabled", async () => {
		const disabled =
			"NVIDIA Run:ai integration is not configured: set RUNAI_ENABLED=true in RDF_Map.prop or the environment";
		mocks.runPixel.mockImplementation(async () =>
			answer(disabled, ["ERROR"]),
		);
		renderRunaiPage();

		expect(
			await screen.findByRole("heading", {
				name: "NVIDIA Run:ai is not enabled",
			}),
		).toBeInTheDocument();
		expect(screen.getByText("Not enabled")).toBeInTheDocument();
		expect(screen.getByText(/RUNAI_ENABLED=true/)).toBeInTheDocument();
		expect(
			screen.queryByText(/NVIDIA Run:ai models could not be read/),
		).toBeNull();
		expect(
			screen.queryByText(/Run:ai GPU metrics could not be read/),
		).toBeNull();
		expect(
			screen.queryByRole("button", { name: "Deploy Model" }),
		).toBeNull();
		expect(
			screen.getByRole("button", { name: "Switch to KServe" }),
		).toBeInTheDocument();
	});

	it("maps a catalog metadata set in the Create SEMOSS Engine modal and sends catalogKey", async () => {
		renderRunaiPage();

		const moreBtn = await screen.findByRole("button", {
			name: "More actions for inkling2-small",
		});
		fireEvent.keyDown(moreBtn, { key: "Enter" });
		const menu = await screen.findByRole("menu");
		fireEvent.click(
			within(menu).getByRole("menuitem", {
				name: "Create Another Engine",
			}),
		);

		const dialog = await screen.findByRole("dialog", {
			name: "Create SEMOSS Model Engine",
		});
		const suggestion = await within(dialog).findByTestId(
			"model-catalog-match-suggestion-mistral-small-2506",
		);
		fireEvent.click(suggestion);

		const preview = await within(dialog).findByTestId(
			"runai-catalog-metadata-preview",
		);
		expect(within(preview).getByText(/MISTRAL_AI/)).toBeInTheDocument();
		expect(within(preview).getByText(/131,072/)).toBeInTheDocument();
		expect(within(preview).getByText(/8,192/)).toBeInTheDocument();

		fireEvent.click(
			within(dialog).getByRole("button", { name: "Create Engine" }),
		);
		await waitFor(() => {
			expect(mocks.runPixel).toHaveBeenCalledWith(
				expect.stringContaining(
					'CreateRunaiModelEngine(workloadId=["4966b4cb-b449-46c8-9b2d-3b1b0483ace1"]',
				),
			);
			expect(mocks.runPixel).toHaveBeenCalledWith(
				expect.stringContaining('catalogKey=["mistral-small-2506"]'),
			);
		});
	});

	it("deploys a custom vLLM spec with model name, CPU/RAM, PVC mount, and env var", async () => {
		renderRunaiPage();

		fireEvent.click(
			await screen.findByRole("button", { name: "Deploy Model" }),
		);
		const dialog = await screen.findByRole("dialog", {
			name: "Deploy Run:ai Inference Model",
		});

		fireEvent.change(within(dialog).getByLabelText("Workload name"), {
			target: { value: "llama-70b" },
		});

		const customTab = within(dialog).getByRole("tab", {
			name: "Custom Spec",
		});
		fireEvent.mouseDown(customTab);
		fireEvent.click(customTab);

		fireEvent.change(
			within(dialog).getByLabelText("Model path or Hugging Face ID"),
			{ target: { value: "/models/Llama-3.1-70B" } },
		);
		fireEvent.change(
			within(dialog).getByLabelText("Served model name (optional)"),
			{ target: { value: "meta-llama/Llama-3.1-70B" } },
		);
		fireEvent.change(
			within(dialog).getByLabelText("Tensor parallel size (optional)"),
			{ target: { value: "4" } },
		);
		fireEvent.change(within(dialog).getByLabelText("GPUs"), {
			target: { value: "4" },
		});
		fireEvent.change(within(dialog).getByLabelText("CPU cores"), {
			target: { value: "32" },
		});
		fireEvent.change(within(dialog).getByLabelText("System RAM"), {
			target: { value: "256G" },
		});

		// Open Storage section and add a PVC mount + /dev/shm size
		fireEvent.click(
			within(dialog).getByRole("button", {
				name: /Storage & Shared Memory/i,
			}),
		);
		fireEvent.change(
			within(dialog).getByLabelText("RAM /dev/shm size (optional)"),
			{ target: { value: "64Gi" } },
		);
		fireEvent.click(
			within(dialog).getByRole("button", { name: /Add PVC mount/i }),
		);
		fireEvent.change(within(dialog).getByLabelText("PVC claim name"), {
			target: { value: "teamworks-modelstore-vast" },
		});

		// Open Environment Variables section and add HF_TOKEN
		fireEvent.click(
			within(dialog).getByRole("button", {
				name: /Environment Variables/i,
			}),
		);
		fireEvent.click(
			within(dialog).getByRole("button", { name: /Add variable/i }),
		);
		fireEvent.change(within(dialog).getByLabelText("Name"), {
			target: { value: "VLLM_LOGGING_LEVEL" },
		});
		fireEvent.change(within(dialog).getByLabelText("Value"), {
			target: { value: "INFO" },
		});

		fireEvent.click(
			within(dialog).getByRole("button", { name: "Deploy Model" }),
		);

		await waitFor(() => {
			const startCall = mocks.runPixel.mock.calls.find(([pixel]) =>
				String(pixel).startsWith('StartRunaiModel(name=["llama-70b"]'),
			);
			expect(startCall).toBeDefined();
			const pixel = String(startCall?.[0] ?? "");
			expect(pixel).toContain(
				"--model /models/Llama-3.1-70B --served-model-name meta-llama/Llama-3.1-70B --tensor-parallel-size 4",
			);
			expect(pixel).toContain('"cpuCoreRequest":32');
			expect(pixel).toContain('"cpuMemoryRequest":"256G"');
			expect(pixel).toContain('"claimName":"teamworks-modelstore-vast"');
			expect(pixel).toContain('"sizeLimit":"64Gi"');
			expect(pixel).toContain('"name":"VLLM_LOGGING_LEVEL"');
		});
	});

	it("clones an existing workload's live spec into Deploy Model", async () => {
		renderRunaiPage();

		const moreBtn = await screen.findByRole("button", {
			name: "More actions for inkling2-small",
		});
		fireEvent.keyDown(moreBtn, { key: "Enter" });
		const menu = await screen.findByRole("menu");
		fireEvent.click(
			within(menu).getByRole("menuitem", { name: "Clone & Deploy" }),
		);

		const dialog = await screen.findByRole("dialog", {
			name: "Deploy Run:ai Inference Model",
		});
		expect(within(dialog).getByLabelText("Workload name")).toHaveValue(
			"inkling2-small-copy",
		);
		expect(
			within(dialog).getByLabelText("Command override (optional)"),
		).toHaveValue(
			'bash -c "exec vllm serve /models/Inkling-2-Small --served-model-name thinkingmachines/Inkling-2-Small --tensor-parallel-size 4"',
		);
		expect(within(dialog).getByLabelText("GPUs")).toHaveValue("4");
		expect(within(dialog).getByLabelText("CPU cores")).toHaveValue("32");
		expect(within(dialog).getByLabelText("System RAM")).toHaveValue("256G");
		expect(within(dialog).getByLabelText("PVC claim name")).toHaveValue(
			"teamworks-modelstore-vast",
		);
	});

	it("imports a pasted runai CLI command into Deploy Model and submits the full spec", async () => {
		renderRunaiPage();

		fireEvent.click(
			await screen.findByRole("button", { name: "Deploy Model" }),
		);
		const dialog = await screen.findByRole("dialog", {
			name: "Deploy Run:ai Inference Model",
		});

		fireEvent.click(
			within(dialog).getByRole("button", { name: "Paste CLI" }),
		);
		const cliInput = within(dialog).getByLabelText(
			"Run:ai CLI submit command",
		);
		fireEvent.change(cliInput, {
			target: {
				value: `runai inference standard submit ergo -p teamworks -i vllm/vllm-openai:amazon-fmr-ergo -g 4 --large-shm --empty-dir-volume name=dshm,path=/dev/shm,medium=Memory,size-limit=64Gi --cpu-core-request 32 --cpu-memory-request 256G --existing-pvc claimname=teamworks-modelstore-vast-project-5epku,path=/models -e VLLM_USE_RUST_FRONTEND=1 --serving-port=container=8000,authorization-type=public --min-replicas=1 --max-replicas=1 --initialization-timeout-seconds 3600 --command -- bash -c "exec vllm serve /models/Ergo --served-model-name Amazon-FMR/Ergo --tensor-parallel-size 4"`,
			},
		});
		fireEvent.click(
			within(dialog).getByRole("button", { name: "Parse & Fill Form" }),
		);

		expect(within(dialog).getByLabelText("Workload name")).toHaveValue(
			"ergo",
		);
		expect(within(dialog).getByLabelText("Container image")).toHaveValue(
			"vllm/vllm-openai:amazon-fmr-ergo",
		);
		expect(
			within(dialog).getByLabelText("Command override (optional)"),
		).toHaveValue("vllm");
		expect(
			within(dialog).getByLabelText("Container arguments (optional)"),
		).toHaveValue(
			"serve /models/Ergo --served-model-name Amazon-FMR/Ergo --tensor-parallel-size 4",
		);
		expect(within(dialog).getByLabelText("GPUs")).toHaveValue("4");
		expect(within(dialog).getByLabelText("CPU cores")).toHaveValue("32");
		expect(within(dialog).getByLabelText("System RAM")).toHaveValue("256G");
		expect(within(dialog).getByLabelText("Init timeout (sec)")).toHaveValue(
			"3600",
		);
		expect(within(dialog).getByLabelText("PVC claim name")).toHaveValue(
			"teamworks-modelstore-vast-project-5epku",
		);
		expect(
			within(dialog).getByLabelText("RAM /dev/shm size (optional)"),
		).toHaveValue("64Gi");
		expect(within(dialog).getByLabelText("Name")).toHaveValue(
			"VLLM_USE_RUST_FRONTEND",
		);
		expect(within(dialog).getByLabelText("Value")).toHaveValue("1");

		fireEvent.click(
			within(dialog).getByRole("button", { name: "Deploy Model" }),
		);
		await waitFor(() => {
			const call = mocks.runPixel.mock.calls.find(([pixel]) =>
				String(pixel).startsWith('StartRunaiModel(name=["ergo"]'),
			);
			expect(call).toBeDefined();
			const pixel = String(call?.[0] ?? "");
			expect(pixel).toContain('projectId=["4500019"]');
			expect(pixel).toContain(
				'"image":"vllm/vllm-openai:amazon-fmr-ergo"',
			);
			expect(pixel).toContain('"command":"vllm"');
			expect(pixel).toContain(
				'"args":"serve /models/Ergo --served-model-name Amazon-FMR/Ergo --tensor-parallel-size 4"',
			);
			expect(pixel).toContain('"largeShmRequest":true');
			expect(pixel).toContain('"initializationTimeoutSeconds":3600');
			expect(pixel).toContain('"name":"VLLM_USE_RUST_FRONTEND"');
		});
	});

	it("deploys a Max model length set after an earlier look at Custom Command", async () => {
		renderRunaiPage();

		fireEvent.click(
			await screen.findByRole("button", { name: "Deploy Model" }),
		);
		const dialog = await screen.findByRole("dialog", {
			name: "Deploy Run:ai Inference Model",
		});

		fireEvent.change(within(dialog).getByLabelText("Workload name"), {
			target: { value: "inkling-2-mini" },
		});
		const customTab = within(dialog).getByRole("tab", {
			name: "Custom Spec",
		});
		fireEvent.mouseDown(customTab);
		fireEvent.click(customTab);

		fireEvent.change(
			within(dialog).getByLabelText("Model path or Hugging Face ID"),
			{ target: { value: "thinkingmachines/Inkling-2-Mini" } },
		);
		// The first look leaves Custom Command holding the arguments so far.
		fireEvent.click(
			within(dialog).getByRole("radio", { name: "Custom Command" }),
		);
		fireEvent.click(
			within(dialog).getByRole("radio", { name: "vLLM Serving" }),
		);
		fireEvent.change(
			within(dialog).getByLabelText("Max model length (optional)"),
			{ target: { value: "1048576" } },
		);
		fireEvent.click(
			within(dialog).getByRole("radio", { name: "Custom Command" }),
		);

		const args =
			"--model thinkingmachines/Inkling-2-Mini --max-model-len 1048576";
		expect(
			within(dialog).getByLabelText("Container arguments (optional)"),
		).toHaveValue(args);

		fireEvent.click(
			within(dialog).getByRole("button", { name: "Deploy Model" }),
		);
		await waitFor(() => {
			const call = mocks.runPixel.mock.calls.find(([pixel]) =>
				String(pixel).startsWith(
					'StartRunaiModel(name=["inkling-2-mini"]',
				),
			);
			expect(String(call?.[0] ?? "")).toContain(`"args":"${args}"`);
		});
	});
});
