import { describe, expect, it } from "vitest";
import {
	buildCreateRunaiEnginePixel,
	buildGetRunaiGpuMetricsPixel,
	buildListRunaiEnginesPixel,
	buildListRunaiModelsPixel,
	buildScaleRunaiModelPixel,
	buildStartRunaiModelPixel,
	buildStopRunaiModelPixel,
	parseRunaiCapacity,
	parseRunaiDiagnostics,
	parseRunaiModel,
} from "./runai-serving";

describe("runai-serving pixel builders and parsers", () => {
	it("encodes pixel arguments safely without exposing preprocessor syntax", () => {
		expect(
			buildListRunaiModelsPixel({
				state: "ready",
				projectId: "4500019",
				search: "llama",
			}),
		).toBe(
			'ListRunaiModels(state=["ready"], projectId=["4500019"], search=["llama"]);',
		);

		expect(
			buildStartRunaiModelPixel({
				name: "qwen-7b",
				templateId: "tpl-1",
				projectId: "4500019",
				force: true,
			}),
		).toBe(
			'StartRunaiModel(name=["qwen-7b"], templateId=["tpl-1"], projectId=["4500019"], force=[true]);',
		);

		expect(
			buildStopRunaiModelPixel("wid-1", "scale_to_zero", "4500019"),
		).toBe(
			'StopRunaiModel(workloadId=["wid-1"], mode=["scale_to_zero"], projectId=["4500019"]);',
		);

		expect(
			buildScaleRunaiModelPixel({
				workloadId: "wid-1",
				minReplicas: 0,
				maxReplicas: 2,
				metric: "concurrency",
				metricThreshold: 10,
			}),
		).toBe(
			'ScaleRunaiModel(workloadId=["wid-1"], minReplicas=[0], maxReplicas=[2], metric=["concurrency"], metricThreshold=[10]);',
		);

		expect(
			buildGetRunaiGpuMetricsPixel({
				projectId: "4500019",
				window: "6h",
			}),
		).toBe('GetRunaiGpuMetrics(projectId=["4500019"], window=["6h"]);');

		expect(
			buildCreateRunaiEnginePixel({
				workloadId: "wid-1",
				engineName: "Inkling2 <Small>",
				catalogKey: "meta-llama/llama-3-8b-instruct",
				global: true,
			}),
		).toBe(
			'CreateRunaiModelEngine(workloadId=["wid-1"], engineName=["Inkling2 \\u003cSmall>"], global=[true], catalogKey=["meta-llama/llama-3-8b-instruct"]);',
		);

		expect(buildListRunaiEnginesPixel(true)).toBe(
			"ListRunaiModelEngines(includeAll=[true]);",
		);
	});

	it("parses models, project-scoped capacity, and nested history records", () => {
		const model = parseRunaiModel({
			workloadId: "4966b4cb-b449-46c8-9b2d-3b1b0483ace1",
			name: "inkling2-small",
			state: "READY",
			phase: "Running",
			runningPods: 1,
			allocatedGpus: 4,
			endpoint:
				"https://inkling2-small-runai-teamworks.s2saifactory.deloitte.com",
			authRequired: true,
			autoscaling: { minReplicas: 1, maxReplicas: 2 },
		});
		expect(model.name).toBe("inkling2-small");
		expect(model.allocatedGpus).toBe(4);
		expect(model.authRequired).toBe(true);
		expect(model.autoscaling.minReplicas).toBe(1);

		const cap = parseRunaiCapacity({
			clusterId: "cid-1",
			projectId: "4500019",
			gpus: { totalGpus: 72, freeGpus: null },
			nodePools: [
				{
					nodePoolId: "100000",
					name: "default",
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
				gpuQuota: 8,
				gpuAllocated: 8,
				gpuQuotaRemaining: 0,
			},
			activeHolders: [],
			warnings: [],
		});
		expect(cap.project?.gpuQuota).toBe(8);
		expect(cap.nodePools[0]?.gpuTypes[0]?.type).toBe("NVIDIA-GB300");

		const diag = parseRunaiDiagnostics({
			workloadId: "wid-1",
			likelyCause: null,
			warningEvents: [],
			events: [],
			history: [
				{
					meta: {
						creationTimestamp: "2026-12-07T16:01:44Z",
						type: "PhaseUpdate",
					},
					spec: {
						phaseUpdate: {
							phase: "Running",
							phaseMessage: "Ready",
						},
					},
				},
			],
			pods: [],
			revisions: [],
			warnings: [],
		});
		expect(diag.history[0]?.phase).toBe("Running");
		expect(diag.history[0]?.message).toBe("Ready");
	});
});
