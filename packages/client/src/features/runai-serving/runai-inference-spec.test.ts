import { describe, expect, it } from "vitest";
import {
	buildRunaiInferenceSpec,
	buildVllmArgs,
	countEnvItems,
	countStorageItems,
	createDefaultRunaiSpecForm,
	parseRunaiInferenceSpec,
	switchRunaiLaunchMode,
} from "./runai-inference-spec";

describe("runai-inference-spec", () => {
	it("builds guided vLLM args with model path, served name, TP, max length, and extra flags", () => {
		const args = buildVllmArgs({
			modelName: "/models/Inkling-2-Small",
			servedModelName: "thinkingmachines/Inkling-2-Small",
			tensorParallelSize: "4",
			maxModelLen: "131072",
			extraArgs: "--enable-auto-tool-choice --tool-call-parser hermes",
		});

		expect(args).toBe(
			"--model /models/Inkling-2-Small --served-model-name thinkingmachines/Inkling-2-Small --tensor-parallel-size 4 --max-model-len 131072 --enable-auto-tool-choice --tool-call-parser hermes",
		);
	});

	it("serializes a full Run:ai inference spec including compute, storage, secrets, and timeouts", () => {
		const form = createDefaultRunaiSpecForm({
			launchMode: "vllm",
			image: "vllm/vllm-openai:nightly",
			modelName: "/models/Llama-3.1-70B",
			servedModelName: "llama-3.1-70b",
			tensorParallelSize: "4",
			maxModelLen: "65536",
			servingPort: "8000",
			protocol: "http",
			authType: "authenticatedUsers",
			gpus: "4",
			cpuCores: "32",
			cpuMemory: "256G",
			largeShm: true,
			shmSizeLimit: "64Gi",
			minReplicas: "1",
			maxReplicas: "2",
			autoscalingMetric: "concurrency",
			autoscalingThreshold: "16",
			initTimeoutSeconds: "3600",
			requestTimeoutSeconds: "120",
			category: "Deploy",
			imagePullPolicy: "IfNotPresent",
			pvcs: [
				{
					id: "pvc-1",
					claimName: "teamworks-modelstore-vast",
					path: "/models",
					existingPvc: true,
					readOnly: true,
				},
			],
			envVars: [
				{
					id: "env-1",
					name: "VLLM_LOGGING_LEVEL",
					source: "value",
					value: "INFO",
					secretName: "",
					secretKey: "",
				},
				{
					id: "env-2",
					name: "HF_TOKEN",
					source: "secret",
					value: "",
					secretName: "hf-secret",
					secretKey: "token",
				},
			],
		});

		const built = buildRunaiInferenceSpec(form);
		expect(built.ok).toBe(true);
		if (!built.ok) return;

		expect(built.spec).toEqual({
			image: "vllm/vllm-openai:nightly",
			args: "--model /models/Llama-3.1-70B --served-model-name llama-3.1-70b --tensor-parallel-size 4 --max-model-len 65536",
			servingPort: {
				container: 8000,
				protocol: "http",
				authorizationType: "authenticatedUsers",
			},
			compute: {
				gpuDevicesRequest: 4,
				cpuCoreRequest: 32,
				cpuMemoryRequest: "256G",
				largeShmRequest: true,
			},
			autoscaling: {
				minReplicas: 1,
				maxReplicas: 2,
				metric: "concurrency",
				metricThreshold: 16,
			},
			servingConfiguration: {
				initializationTimeoutSeconds: 3600,
				requestTimeoutSeconds: 120,
			},
			storage: {
				pvc: [
					{
						existingPvc: true,
						claimName: "teamworks-modelstore-vast",
						path: "/models",
						readOnly: true,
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
			environmentVariables: [
				{ name: "VLLM_LOGGING_LEVEL", value: "INFO" },
				{
					name: "HF_TOKEN",
					secret: { name: "hf-secret", key: "token" },
				},
			],
			imagePullPolicy: "IfNotPresent",
			category: "Deploy",
		});
		expect(countStorageItems(form)).toBe(2);
		expect(countEnvItems(form)).toBe(2);
	});

	it("round-trips a real Run:ai workload spec with custom command, PVC, /dev/shm, and extra fields", () => {
		const liveSpec: Record<string, unknown> = {
			annotations: [
				{
					name: "runai-submit-command",
					value: "runai inference standard submit inkling2-small ...",
				},
			],
			autoscaling: {
				initializationTimeoutSeconds: 3600,
				maxReplicas: 1,
				minReplicas: 1,
			},
			category: "Deploy",
			command:
				'bash -c "exec vllm serve /models/Inkling-2-Small --served-model-name thinkingmachines/Inkling-2-Small --tensor-parallel-size 4"',
			compute: {
				cpuCoreRequest: 32,
				cpuMemoryRequest: "256G",
				gpuDevicesRequest: 4,
				largeShmRequest: true,
			},
			createHomeDir: false,
			image: "vllm/vllm-openai:nightly",
			nodePools: ["default"],
			servingConfiguration: {
				initializationTimeoutSeconds: 3600,
			},
			servingPort: {
				authorizationType: "public",
				container: 8000,
			},
			storage: {
				emptyDirVolume: [
					{
						medium: "Memory",
						name: "dshm",
						path: "/dev/shm",
						sizeLimit: "64Gi",
					},
				],
				pvc: [
					{
						claimName: "teamworks-modelstore-vast-project-5epku",
						existingPvc: true,
						path: "/models",
					},
				],
			},
		};

		const parsed = parseRunaiInferenceSpec(liveSpec);
		expect(parsed.launchMode).toBe("custom");
		expect(parsed.command).toContain(
			"exec vllm serve /models/Inkling-2-Small",
		);
		expect(parsed.gpus).toBe("4");
		expect(parsed.cpuCores).toBe("32");
		expect(parsed.cpuMemory).toBe("256G");
		expect(parsed.largeShm).toBe(true);
		expect(parsed.shmSizeLimit).toBe("64Gi");
		expect(parsed.initTimeoutSeconds).toBe("3600");
		expect(parsed.pvcs).toHaveLength(1);
		expect(parsed.pvcs[0].claimName).toBe(
			"teamworks-modelstore-vast-project-5epku",
		);
		expect(parsed.pvcs[0].path).toBe("/models");
		expect(parsed.emptyDirs).toHaveLength(0);

		const rebuilt = buildRunaiInferenceSpec(parsed);
		expect(rebuilt.ok).toBe(true);
		if (!rebuilt.ok) return;
		expect(rebuilt.spec.createHomeDir).toBe(false);
		expect(rebuilt.spec.annotations).toBeUndefined();
		expect(rebuilt.spec.command).toBe(liveSpec.command);
		expect(rebuilt.spec.compute).toEqual(liveSpec.compute);
		expect(rebuilt.spec.storage).toEqual(liveSpec.storage);
	});

	it("validates invalid GPU counts, replica bounds, PVC paths, and raw JSON", () => {
		const badGpu = buildRunaiInferenceSpec(
			createDefaultRunaiSpecForm({ gpus: "1.5" }),
		);
		expect(badGpu.ok).toBe(false);

		const badReplicas = buildRunaiInferenceSpec(
			createDefaultRunaiSpecForm({ minReplicas: "3", maxReplicas: "1" }),
		);
		expect(badReplicas.ok).toBe(false);

		const badPvc = buildRunaiInferenceSpec(
			createDefaultRunaiSpecForm({
				pvcs: [
					{
						id: "p1",
						claimName: "weights",
						path: "models",
						existingPvc: true,
						readOnly: false,
					},
				],
			}),
		);
		expect(badPvc.ok).toBe(false);

		const badSecret = buildRunaiInferenceSpec(
			createDefaultRunaiSpecForm({
				envVars: [
					{
						id: "e1",
						name: "HF_TOKEN",
						source: "secret",
						value: "",
						secretName: "my-secret",
						secretKey: "",
					},
				],
			}),
		);
		expect(badSecret.ok).toBe(false);

		const badJson = buildRunaiInferenceSpec(
			createDefaultRunaiSpecForm({
				useRawJson: true,
				rawJsonText: "{ not valid json",
			}),
		);
		expect(badJson.ok).toBe(false);
	});

	it("carries guided edits into Custom Command arguments an earlier switch left there", () => {
		const extraArgs = `--max-num-seqs 256 --speculative-config '{"method":"dspark"}'`;
		const filled = createDefaultRunaiSpecForm({
			modelName: "thinkingmachines/Inkling-2-Mini",
			extraArgs,
		});

		const back = switchRunaiLaunchMode(
			switchRunaiLaunchMode(filled, "custom"),
			"vllm",
		);
		// An untouched round trip leaves the guided fields as they were filled in.
		expect(back).toMatchObject({
			launchMode: "vllm",
			modelName: "thinkingmachines/Inkling-2-Mini",
			extraArgs,
		});

		const custom = switchRunaiLaunchMode(
			{ ...back, maxModelLen: "1048576" },
			"custom",
		);
		expect(custom.args).toBe(
			`--model thinkingmachines/Inkling-2-Mini --max-model-len 1048576 ${extraArgs}`,
		);
	});

	it("fills the guided fields from edited Custom Command arguments", () => {
		const guided = switchRunaiLaunchMode(
			createDefaultRunaiSpecForm({
				launchMode: "custom",
				modelName: "stale-model",
				args: "--model meta-llama/Llama-3.1-8B-Instruct --max-model-len 32768 --max-num-seqs 64",
			}),
			"vllm",
		);

		expect(guided).toMatchObject({
			launchMode: "vllm",
			modelName: "meta-llama/Llama-3.1-8B-Instruct",
			maxModelLen: "32768",
			extraArgs: "--max-num-seqs 64",
		});
	});

	it("keeps arguments the guided fields cannot hold whole and in order", () => {
		const quoted = `--model x --speculative-config '{"method":"dspark"}'`;
		const fromQuoted = switchRunaiLaunchMode(
			createDefaultRunaiSpecForm({ launchMode: "custom", args: quoted }),
			"vllm",
		);
		expect(fromQuoted.modelName).toBe("");
		expect(buildVllmArgs(fromQuoted)).toBe(quoted);

		// Moving the flags ahead of `serve` would break the command.
		const serve =
			"serve /models/Ergo --served-model-name Amazon-FMR/Ergo --tensor-parallel-size 4";
		const roundTrip = switchRunaiLaunchMode(
			switchRunaiLaunchMode(
				createDefaultRunaiSpecForm({
					launchMode: "custom",
					command: "vllm",
					args: serve,
				}),
				"vllm",
			),
			"custom",
		);
		expect(roundTrip).toMatchObject({ command: "vllm", args: serve });
	});
});
