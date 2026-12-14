import { describe, expect, it } from "vitest";
import { parseRunaiCliCommand } from "./runai-inference-cli";
import { buildRunaiInferenceSpec } from "./runai-inference-spec";

describe("parseRunaiCliCommand", () => {
	it("parses the full Ergo runai inference submit recipe into clean command and args", () => {
		const cmd = `runai inference standard submit ergo -p teamworks -i vllm/vllm-openai:amazon-fmr-ergo -g 4 --large-shm --empty-dir-volume name=dshm,path=/dev/shm,medium=Memory,size-limit=64Gi --cpu-core-request 32 --cpu-memory-request 256G --existing-pvc claimname=teamworks-modelstore-vast-project-5epku,path=/models -e VLLM_USE_RUST_FRONTEND=1 --serving-port=container=8000,authorization-type=public --min-replicas=1 --max-replicas=1 --initialization-timeout-seconds 3600 --command -- bash -c "exec vllm serve /models/Ergo --served-model-name Amazon-FMR/Ergo --max-model-len 1048576 --override-generation-config '{\\"max_new_tokens\\": 131072}' --enable-prefix-caching --async-scheduling --enable-expert-parallel --tensor-parallel-size 4 --enable-auto-tool-choice --tool-call-parser ergo --tool-strict-level function --reasoning-parser ergo --speculative-config '{\\"method\\":\\"dspark\\",\\"model\\":\\"/models/Ergo-dspark\\",\\"num_speculative_tokens\\":8,\\"attention_backend\\":\\"FLASH_ATTN\\",\\"draft_sample_method\\":\\"probabilistic\\",\\"rejection_sample_method\\":\\"block\\"}' --draft-kv-pool"`;

		const parsed = parseRunaiCliCommand(cmd);
		expect(parsed.ok).toBe(true);
		if (!parsed.ok || !parsed.value) return;

		expect(parsed.value.name).toBe("ergo");
		expect(parsed.value.project).toBe("teamworks");
		expect(parsed.value.warnings).toEqual([]);

		const built = buildRunaiInferenceSpec(parsed.value.specForm);
		expect(built.ok).toBe(true);
		if (!built.ok || !built.spec) return;

		expect(built.spec).toEqual({
			image: "vllm/vllm-openai:amazon-fmr-ergo",
			command: "vllm",
			args: `serve /models/Ergo --served-model-name Amazon-FMR/Ergo --max-model-len 1048576 --override-generation-config '{"max_new_tokens": 131072}' --enable-prefix-caching --async-scheduling --enable-expert-parallel --tensor-parallel-size 4 --enable-auto-tool-choice --tool-call-parser ergo --tool-strict-level function --reasoning-parser ergo --speculative-config '{"method":"dspark","model":"/models/Ergo-dspark","num_speculative_tokens":8,"attention_backend":"FLASH_ATTN","draft_sample_method":"probabilistic","rejection_sample_method":"block"}' --draft-kv-pool`,
			servingPort: {
				container: 8000,
				protocol: "http",
				authorizationType: "public",
			},
			compute: {
				gpuDevicesRequest: 4,
				cpuCoreRequest: 32,
				cpuMemoryRequest: "256G",
				largeShmRequest: true,
			},
			autoscaling: {
				minReplicas: 1,
				maxReplicas: 1,
			},
			servingConfiguration: {
				initializationTimeoutSeconds: 3600,
			},
			storage: {
				pvc: [
					{
						existingPvc: true,
						claimName: "teamworks-modelstore-vast-project-5epku",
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
			environmentVariables: [
				{ name: "VLLM_USE_RUST_FRONTEND", value: "1" },
			],
		});
	});

	it("splits direct --command overrides and preserves real shell scripts inside bash -c", () => {
		const direct = parseRunaiCliCommand(
			"runai inference submit api-srv -i vllm/vllm-openai:latest -g 1 --command -- python3 -m vllm.entrypoints.openai.api_server --port 8000",
		);
		expect(direct.ok).toBe(true);
		if (direct.ok && direct.value) {
			expect(direct.value.specForm.launchMode).toBe("custom");
			expect(direct.value.specForm.command).toBe("python3");
			expect(direct.value.specForm.args).toBe(
				"-m vllm.entrypoints.openai.api_server --port 8000",
			);
		}

		const compound = parseRunaiCliCommand(
			'runai inference submit triton -i nvcr.io/nvidia/tritonserver:26.02-py3 --command -- /bin/bash -c "mkdir -p /models && tritonserver --model-repository=/models"',
		);
		expect(compound.ok).toBe(true);
		if (compound.ok && compound.value) {
			expect(compound.value.specForm.command).toBe("/bin/bash");
			expect(compound.value.specForm.args).toBe(
				"-c 'mkdir -p /models && tritonserver --model-repository=/models'",
			);
		}

		const withEnvExpansion = parseRunaiCliCommand(
			'runai inference submit env-test -i vllm/vllm-openai:latest --command -- bash -c "exec vllm serve $MODEL_PATH --port 8000"',
		);
		expect(withEnvExpansion.ok).toBe(true);
		if (withEnvExpansion.ok && withEnvExpansion.value) {
			expect(withEnvExpansion.value.specForm.command).toBe("bash");
			expect(withEnvExpansion.value.specForm.args).toBe(
				"-c 'exec vllm serve $MODEL_PATH --port 8000'",
			);
		}

		const inlineCommand = parseRunaiCliCommand(
			'runai inference submit inline-cmd -i vllm/vllm-openai:latest --command "python3 -u server.py --port 8000"',
		);
		expect(inlineCommand.ok).toBe(true);
		if (inlineCommand.ok && inlineCommand.value) {
			expect(inlineCommand.value.specForm.command).toBe("python3");
			expect(inlineCommand.value.specForm.args).toBe(
				"-u server.py --port 8000",
			);
		}
	});

	it("parses multi-line Inkling recipes with JSON speculative config and multiple env vars", () => {
		const inklingCmd = `runai inference standard submit inkling-nvfp4 \\
  -p teamworks \\
  -i vllm/vllm-openai:latest \\
  -g 4 \\
  -e VLLM_USE_V2_MODEL_RUNNER=1 \\
  -e FLASH_ATTENTION_CUTE_DSL_CACHE_ENABLED=1 \\
  --existing-pvc claimname=teamworks-modelstore-vast-project-5epku,path=/models \\
  --serving-port=container=8000,authorization-type=public \\
  --command -- bash -c "exec vllm serve /models/Inkling-NVFP4 \\
    --served-model-name thinkingmachines/Inkling-NVFP4 \\
    --speculative-config '{\\"method\\":\\"mtp\\",\\"num_speculative_tokens\\":8}' \\
    --kernel-config.enable_flashinfer_autotune=False"`;

		const parsed = parseRunaiCliCommand(inklingCmd);
		expect(parsed.ok).toBe(true);
		if (!parsed.ok || !parsed.value) return;

		expect(parsed.value.name).toBe("inkling-nvfp4");
		expect(parsed.value.specForm.command).toBe("vllm");
		expect(parsed.value.specForm.args).toBe(
			`serve /models/Inkling-NVFP4 --served-model-name thinkingmachines/Inkling-NVFP4 --speculative-config '{"method":"mtp","num_speculative_tokens":8}' --kernel-config.enable_flashinfer_autotune=False`,
		);
		expect(parsed.value.specForm.envVars).toHaveLength(2);
	});

	it("handles multi-line backslash continuations, leading $, K8s secret env vars, and simple vLLM args", () => {
		const multiline = `$ runai inference submit llama-8b \\
  --project teamworks \\
  --node-pools default \\
  -i vllm/vllm-openai:latest \\
  -g 1 \\
  -e HF_TOKEN=SECRET:hf-creds,token \\
  --serving-port container=8000,authorization-type=authenticatedUsers \\
  -- --model meta-llama/Llama-3.1-8B-Instruct --served-model-name llama-8b --max-model-len 32768`;

		const parsed = parseRunaiCliCommand(multiline);
		expect(parsed.ok).toBe(true);
		if (!parsed.ok || !parsed.value) return;

		expect(parsed.value.name).toBe("llama-8b");
		expect(parsed.value.project).toBe("teamworks");
		expect(parsed.value.nodePool).toBe("default");
		expect(parsed.value.specForm.launchMode).toBe("vllm");
		expect(parsed.value.specForm.modelName).toBe(
			"meta-llama/Llama-3.1-8B-Instruct",
		);
		expect(parsed.value.specForm.servedModelName).toBe("llama-8b");
		expect(parsed.value.specForm.maxModelLen).toBe("32768");
		expect(parsed.value.specForm.authType).toBe("authenticatedUsers");
		expect(parsed.value.specForm.envVars).toHaveLength(1);
		expect(parsed.value.specForm.envVars[0]).toMatchObject({
			name: "HF_TOKEN",
			source: "secret",
			secretName: "hf-creds",
			secretKey: "token",
		});
	});

	it("surfaces warnings for unrecognized flags without failing and rejects empty or malformed input", () => {
		const withUnknown = parseRunaiCliCommand(
			"runai inference standard submit test-model -i vllm/vllm-openai:latest --unknown-flag foo",
		);
		expect(withUnknown.ok).toBe(true);
		if (withUnknown.ok && withUnknown.value) {
			expect(withUnknown.value.warnings).toContain(
				"Unsupported CLI flag ignored: --unknown-flag foo",
			);
		}

		const unclosed = parseRunaiCliCommand(
			'runai inference standard submit bad -i "vllm/vllm-openai:latest',
		);
		expect(unclosed.ok).toBe(false);

		const unclosedTail = parseRunaiCliCommand(
			'runai inference standard submit bad -i vllm/vllm-openai:latest --command -- bash -c "exec vllm serve /models/Ergo',
		);
		expect(unclosedTail.ok).toBe(false);

		const empty = parseRunaiCliCommand("   ");
		expect(empty.ok).toBe(false);
	});
});
