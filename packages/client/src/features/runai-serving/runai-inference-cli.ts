import {
	countEnvItems,
	countStorageItems,
	createDefaultRunaiSpecForm,
	nextSpecRowId,
	parseRunaiInferenceSpec,
	type RunaiAuthType,
	type RunaiAutoscalingMetric,
	type RunaiImagePullPolicy,
	type RunaiServingProtocol,
	type RunaiSpecFormState,
} from "./runai-inference-spec";

/**
 * Parses a Run:ai v2 CLI inference submit command (such as
 * `runai inference standard submit <name> -p ... -i ... --command -- bash -c "..."`)
 * into structured form state for Deploy Model and New Template dialogs.
 */

export interface ParsedRunaiCliCommand {
	name: string | null;
	project: string | null;
	cluster: string | null;
	nodePool: string | null;
	specForm: RunaiSpecFormState;
	warnings: string[];
	summary: string[];
}

export type ParseRunaiCliResult =
	| { ok: true; value: ParsedRunaiCliCommand; error: null }
	| { ok: false; value: null; error: string };

interface ShellTokensResult {
	tokens: string[];
	/** Verbatim substring after a standalone `--` separator (trimmed), if present. */
	afterDoubleDash: string | null;
	error: string | null;
}

const SAFE_UNQUOTED_SHELL_ARG = /^[A-Za-z0-9_./:@%+=,-]+$/;
const SIMPLE_SHELL_BINARIES = new Set(["bash", "/bin/bash", "sh", "/bin/sh"]);
const SHELL_BUILTINS = new Set([
	".",
	"alias",
	"bg",
	"builtin",
	"cd",
	"command",
	"declare",
	"eval",
	"exit",
	"export",
	"fg",
	"hash",
	"jobs",
	"local",
	"read",
	"readonly",
	"return",
	"set",
	"shift",
	"source",
	"trap",
	"type",
	"typeset",
	"ulimit",
	"umask",
	"unset",
	"wait",
]);
const SHELL_META_CHARS = new Set([
	";",
	"&",
	"|",
	"<",
	">",
	"(",
	")",
	"`",
	"$",
	"\n",
	"\r",
	"*",
	"?",
	"[",
	"]",
	"{",
	"}",
]);

/**
 * POSIX-like shell tokenizer for a single command string (no `--` splitting).
 */
function tokenizeShellTokens(rawInput: string): {
	tokens: string[];
	error: string | null;
} {
	const input = rawInput.trim();
	if (!input) {
		return { tokens: [], error: null };
	}

	const tokens: string[] = [];
	let current = "";
	let inToken = false;
	let quote: "'" | '"' | null = null;
	let i = 0;

	while (i < input.length) {
		const ch = input[i];

		if (quote === "'") {
			if (ch === "'") {
				quote = null;
			} else {
				current += ch;
			}
			i += 1;
			continue;
		}

		if (quote === '"') {
			if (ch === "\\") {
				const next = input[i + 1];
				if (
					next === '"' ||
					next === "\\" ||
					next === "$" ||
					next === "`"
				) {
					current += next;
					i += 2;
					continue;
				}
			}
			if (ch === '"') {
				quote = null;
			} else {
				current += ch;
			}
			i += 1;
			continue;
		}

		if (/\s/.test(ch)) {
			if (inToken) {
				tokens.push(current);
				current = "";
				inToken = false;
			}
			i += 1;
			continue;
		}

		if (ch === "'" || ch === '"') {
			quote = ch;
			inToken = true;
			i += 1;
			continue;
		}

		if (ch === "\\" && i + 1 < input.length) {
			current += input[i + 1];
			inToken = true;
			i += 2;
			continue;
		}

		current += ch;
		inToken = true;
		i += 1;
	}

	if (quote !== null) {
		return {
			tokens: [],
			error: `Unclosed ${quote === '"' ? "double" : "single"} quote in CLI command.`,
		};
	}

	if (inToken) {
		tokens.push(current);
	}

	return { tokens, error: null };
}

/**
 * Formats a single container argument for Run:ai's string `spec.args` field,
 * preferring single quotes around JSON or space-containing values so double
 * quotes don't require nested backslash escaping.
 */
function formatShellArg(token: string): string {
	if (token.length === 0) return "''";
	if (SAFE_UNQUOTED_SHELL_ARG.test(token)) return token;
	if (!token.includes("'")) {
		return `'${token}'`;
	}
	return `"${token.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

function formatShellArgs(tokens: string[]): string {
	return tokens.map(formatShellArg).join(" ");
}

/**
 * Tokenizes a simple single-command shell snippet (such as `exec vllm serve ...`).
 * Returns `null` if the snippet uses shell operators, expansions, globs,
 * leading env assignments, or shell builtins that must stay inside `bash -c`.
 */
function tokenizeSimpleShellCommand(script: string): string[] | null {
	const input = script.trim();
	if (!input) return null;

	const tokens: string[] = [];
	let current = "";
	let inToken = false;
	let quote: "'" | '"' | null = null;
	let i = 0;

	while (i < input.length) {
		const ch = input[i];

		if (quote === "'") {
			if (ch === "'") {
				quote = null;
			} else {
				current += ch;
			}
			i += 1;
			continue;
		}

		if (quote === '"') {
			if (ch === "\\") {
				const next = input[i + 1];
				if (
					next === '"' ||
					next === "\\" ||
					next === "$" ||
					next === "`"
				) {
					current += next;
					i += 2;
					continue;
				}
			}
			if (ch === "$" || ch === "`") {
				return null;
			}
			if (ch === '"') {
				quote = null;
			} else {
				current += ch;
			}
			i += 1;
			continue;
		}

		if (/\s/.test(ch)) {
			if (ch === "\n" || ch === "\r") return null;
			if (inToken) {
				tokens.push(current);
				current = "";
				inToken = false;
			}
			i += 1;
			continue;
		}

		if (SHELL_META_CHARS.has(ch)) {
			return null;
		}

		if (!inToken && (ch === "#" || ch === "~")) {
			return null;
		}

		if (ch === "'" || ch === '"') {
			quote = ch;
			inToken = true;
			i += 1;
			continue;
		}

		if (ch === "\\" && i + 1 < input.length) {
			current += input[i + 1];
			inToken = true;
			i += 2;
			continue;
		}

		current += ch;
		inToken = true;
		i += 1;
	}

	if (quote !== null) return null;
	if (inToken) tokens.push(current);
	if (tokens.length === 0) return null;

	let cmdTokens = tokens;
	if (cmdTokens[0] === "exec") {
		cmdTokens = cmdTokens.slice(1);
		if (cmdTokens.length === 0 || cmdTokens[0].startsWith("-")) {
			return null;
		}
	}

	const exe = cmdTokens[0];
	if (
		!exe ||
		SHELL_BUILTINS.has(exe) ||
		/^[A-Za-z_][A-Za-z0-9_]*=/.test(exe)
	) {
		return null;
	}

	return cmdTokens;
}

/**
 * If tokens represent a simple wrapper like `["bash", "-c", "exec vllm serve ..."]`
 * with no real shell operators/expansions, unwrap it to `["vllm", "serve", ...]`
 * so Run:ai receives a clean single-binary `spec.command` and unnested `spec.args`.
 */
function tryUnwrapSimpleShellExec(tokens: string[]): string[] | null {
	if (tokens.length !== 3) return null;
	if (!SIMPLE_SHELL_BINARIES.has(tokens[0])) return null;
	if (tokens[1] !== "-c") return null;
	return tokenizeSimpleShellCommand(tokens[2]);
}

/**
 * Shell-aware tokenizer that preserves quotes inside tokens, strips `\\\n`
 * line continuations, and extracts the raw command tail after a standalone `--`
 * so the command/args phase can tokenize and split it cleanly.
 */
function tokenizeCliBeforeDoubleDash(rawInput: string): ShellTokensResult {
	// Collapse POSIX line continuations (`\` followed by newline)
	let input = rawInput.replace(/\\\r?\n/g, " ").trim();
	// Strip an accidental shell prompt prefix (e.g. `$ runai ...`)
	if (input.startsWith("$ ")) {
		input = input.slice(2).trim();
	}
	if (!input) {
		return {
			tokens: [],
			afterDoubleDash: null,
			error: "Paste a runai inference submit command.",
		};
	}

	const tokens: string[] = [];
	let current = "";
	let inToken = false;
	let quote: "'" | '"' | null = null;
	let i = 0;

	while (i < input.length) {
		const ch = input[i];

		if (quote === "'") {
			if (ch === "'") {
				quote = null;
			} else {
				current += ch;
			}
			i += 1;
			continue;
		}

		if (quote === '"') {
			if (ch === "\\") {
				const next = input[i + 1];
				if (
					next === '"' ||
					next === "\\" ||
					next === "$" ||
					next === "`"
				) {
					current += next;
					i += 2;
					continue;
				}
			}
			if (ch === '"') {
				quote = null;
			} else {
				current += ch;
			}
			i += 1;
			continue;
		}

		// Outside quotes
		if (/\s/.test(ch)) {
			if (inToken) {
				if (current === "--") {
					const rest = input.slice(i).trim();
					return {
						tokens,
						afterDoubleDash: rest || null,
						error: null,
					};
				}
				tokens.push(current);
				current = "";
				inToken = false;
			}
			i += 1;
			continue;
		}

		if (ch === "'" || ch === '"') {
			quote = ch;
			inToken = true;
			i += 1;
			continue;
		}

		if (ch === "\\" && i + 1 < input.length) {
			current += input[i + 1];
			inToken = true;
			i += 2;
			continue;
		}

		current += ch;
		inToken = true;
		i += 1;
	}

	if (quote !== null) {
		return {
			tokens: [],
			afterDoubleDash: null,
			error: `Unclosed ${quote === '"' ? "double" : "single"} quote in CLI command.`,
		};
	}

	if (inToken) {
		if (current === "--") {
			return { tokens, afterDoubleDash: null, error: null };
		}
		tokens.push(current);
	}

	return { tokens, afterDoubleDash: null, error: null };
}

function parseKeyValueCsv(raw: string): Record<string, string> {
	const out: Record<string, string> = {};
	for (const part of raw.split(",")) {
		const trimmed = part.trim();
		if (!trimmed) continue;
		const eq = trimmed.indexOf("=");
		if (eq === -1) {
			out[trimmed.toLowerCase()] = "true";
		} else {
			const k = trimmed.slice(0, eq).trim().toLowerCase();
			const v = trimmed.slice(eq + 1).trim();
			if (k) out[k] = v;
		}
	}
	return out;
}

function isTruthyFlag(val: string | undefined): boolean {
	if (!val) return false;
	const lower = val.toLowerCase();
	return lower === "true" || lower === "1" || lower === "yes";
}

function normalizeAuthType(raw: string | undefined): RunaiAuthType | null {
	if (!raw) return null;
	const key = raw.replace(/[-_\s]/g, "").toLowerCase();
	switch (key) {
		case "public":
			return "public";
		case "authenticatedusers":
			return "authenticatedUsers";
		case "authorizedusers":
			return "authorizedUsers";
		case "authorizedgroups":
			return "authorizedGroups";
		default:
			return null;
	}
}

function normalizePullPolicy(
	raw: string | undefined,
): RunaiImagePullPolicy | null {
	if (!raw) return null;
	const key = raw.toLowerCase();
	if (key === "always") return "Always";
	if (key === "ifnotpresent") return "IfNotPresent";
	if (key === "never") return "Never";
	return null;
}

function normalizeMetric(
	raw: string | undefined,
): RunaiAutoscalingMetric | null {
	if (!raw) return null;
	const key = raw.toLowerCase();
	if (key === "concurrency" || key === "throughput" || key === "latency") {
		return key;
	}
	return null;
}

const KNOWN_BOOLEAN_FLAGS = new Set([
	"--large-shm",
	"--command",
	"--interactive",
	"--attach",
	"--auto-deletion-time-after-completion",
	"--create-home-dir",
	"--host-ipc",
	"--host-network",
	"--run-as-user",
	"--allow-privilege-escalation",
	"--preemptible",
	"--non-preemptible",
]);

export function parseRunaiCliCommand(rawCommand: string): ParseRunaiCliResult {
	const tokenized = tokenizeCliBeforeDoubleDash(rawCommand);
	if (tokenized.error) {
		return { ok: false, value: null, error: tokenized.error };
	}

	const { tokens, afterDoubleDash } = tokenized;
	if (tokens.length === 0) {
		return {
			ok: false,
			value: null,
			error: "Paste a runai inference submit command.",
		};
	}

	// Skip leading CLI command words: e.g. `runai inference standard submit` or `runai inference submit`
	let idx = 0;
	if (tokens[idx]?.toLowerCase() === "runai") idx += 1;
	if (
		tokens[idx]?.toLowerCase() === "inference" ||
		tokens[idx]?.toLowerCase() === "infer"
	) {
		idx += 1;
	}
	if (
		tokens[idx]?.toLowerCase() === "standard" ||
		tokens[idx]?.toLowerCase() === "distributed"
	) {
		idx += 1;
	}
	if (tokens[idx]?.toLowerCase() === "submit") {
		idx += 1;
	}

	const form = createDefaultRunaiSpecForm({
		image: "",
		gpus: "",
		minReplicas: "1",
		maxReplicas: "1",
	});
	const warnings: string[] = [];

	let name: string | null = null;
	let project: string | null = null;
	let cluster: string | null = null;
	let nodePool: string | null = null;
	let hasCommandFlag = false;
	let explicitCommand = "";
	let explicitArgs = "";

	// Optional positional workload name right after `submit`
	if (idx < tokens.length && !tokens[idx].startsWith("-")) {
		name = tokens[idx];
		idx += 1;
	}

	const takeValue = (
		flag: string,
		inlineVal: string | null,
	): string | null => {
		if (inlineVal !== null) return inlineVal;
		if (idx + 1 < tokens.length) {
			idx += 1;
			return tokens[idx];
		}
		warnings.push(`Missing value for ${flag}`);
		return null;
	};

	while (idx < tokens.length) {
		const rawTok = tokens[idx];
		if (!rawTok.startsWith("-")) {
			if (!name) {
				name = rawTok;
			} else {
				warnings.push(`Ignored unexpected positional token: ${rawTok}`);
			}
			idx += 1;
			continue;
		}

		const eq = rawTok.indexOf("=");
		const flag = eq === -1 ? rawTok : rawTok.slice(0, eq);
		const inlineVal = eq === -1 ? null : rawTok.slice(eq + 1);

		switch (flag) {
			case "--name":
			case "--name-prefix": {
				const v = takeValue(flag, inlineVal);
				if (v) name = v;
				break;
			}
			case "-p":
			case "--project": {
				const v = takeValue(flag, inlineVal);
				if (v) project = v;
				break;
			}
			case "--cluster": {
				const v = takeValue(flag, inlineVal);
				if (v) cluster = v;
				break;
			}
			case "--node-pool":
			case "--node-pools": {
				const v = takeValue(flag, inlineVal);
				if (v) {
					const first = v.split(",")[0]?.trim();
					if (first && !nodePool) nodePool = first;
				}
				break;
			}
			case "-i":
			case "--image": {
				const v = takeValue(flag, inlineVal);
				if (v) form.image = v;
				break;
			}
			case "--image-pull-policy": {
				const v = takeValue(flag, inlineVal);
				const parsed = normalizePullPolicy(v ?? undefined);
				if (parsed) {
					form.imagePullPolicy = parsed;
				} else if (v) {
					warnings.push(`Unrecognized image pull policy: ${v}`);
				}
				break;
			}
			case "--category": {
				const v = takeValue(flag, inlineVal);
				if (v) form.category = v;
				break;
			}
			case "-g":
			case "--gpu":
			case "--gpu-devices-request":
			case "--gpu-portion-request": {
				const v = takeValue(flag, inlineVal);
				if (v) form.gpus = v;
				break;
			}
			case "--cpu":
			case "--cpu-core-request": {
				const v = takeValue(flag, inlineVal);
				if (v) form.cpuCores = v;
				break;
			}
			case "--cpu-memory":
			case "--cpu-memory-request": {
				const v = takeValue(flag, inlineVal);
				if (v) form.cpuMemory = v;
				break;
			}
			case "--large-shm": {
				form.largeShm =
					inlineVal === null ? true : isTruthyFlag(inlineVal);
				break;
			}
			case "--serving-port": {
				const v = takeValue(flag, inlineVal);
				if (v) {
					if (/^\d+$/.test(v.trim())) {
						form.servingPort = v.trim();
					} else {
						const kv = parseKeyValueCsv(v);
						if (kv.container) form.servingPort = kv.container;
						const proto = (
							kv.protocol ??
							kv["exposed-protocol"] ??
							""
						).toLowerCase();
						if (proto === "http" || proto === "grpc") {
							form.protocol = proto as RunaiServingProtocol;
						}
						const auth = normalizeAuthType(
							kv["authorization-type"] ?? kv.authorizationtype,
						);
						if (auth) form.authType = auth;
						if (
							kv["cluster-local-access-only"] !== undefined ||
							kv.clusterlocalaccessonly !== undefined
						) {
							form.clusterLocalOnly = isTruthyFlag(
								kv["cluster-local-access-only"] ??
									kv.clusterlocalaccessonly,
							);
						}
						const users =
							kv["authorized-users"] ?? kv.authorizedusers;
						if (users) {
							form.authorizedUsers = users.replace(/\s+/g, ", ");
						}
						const groups =
							kv["authorized-groups"] ?? kv.authorizedgroups;
						if (groups) {
							form.authorizedGroups = groups.replace(
								/\s+/g,
								", ",
							);
						}
					}
				}
				break;
			}
			case "--min-replicas":
			case "--autoscaling-min-replicas": {
				const v = takeValue(flag, inlineVal);
				if (v !== null) form.minReplicas = v;
				break;
			}
			case "--max-replicas":
			case "--autoscaling-max-replicas": {
				const v = takeValue(flag, inlineVal);
				if (v !== null) form.maxReplicas = v;
				break;
			}
			case "--metric":
			case "--autoscaling-metric": {
				const v = takeValue(flag, inlineVal);
				const metric = normalizeMetric(v ?? undefined);
				if (metric) {
					form.autoscalingMetric = metric;
				} else if (v) {
					warnings.push(`Unrecognized autoscaling metric: ${v}`);
				}
				break;
			}
			case "--metric-threshold":
			case "--autoscaling-metric-threshold": {
				const v = takeValue(flag, inlineVal);
				if (v !== null) form.autoscalingThreshold = v;
				break;
			}
			case "--scale-to-zero-retention-seconds": {
				const v = takeValue(flag, inlineVal);
				if (v !== null) form.scaleToZeroRetentionSeconds = v;
				break;
			}
			case "--initialization-timeout-seconds": {
				const v = takeValue(flag, inlineVal);
				if (v !== null) form.initTimeoutSeconds = v;
				break;
			}
			case "--request-timeout-seconds": {
				const v = takeValue(flag, inlineVal);
				if (v !== null) form.requestTimeoutSeconds = v;
				break;
			}
			case "--existing-pvc":
			case "--new-pvc":
			case "--pvc": {
				const v = takeValue(flag, inlineVal);
				if (v) {
					const kv = parseKeyValueCsv(v);
					const claimName =
						kv.claimname ?? kv["claim-name"] ?? kv.name ?? "";
					const path = kv.path ?? "";
					const readOnly =
						isTruthyFlag(kv.ro) ||
						isTruthyFlag(kv.readonly) ||
						isTruthyFlag(kv["read-only"]);
					const existingPvc =
						flag === "--existing-pvc"
							? true
							: flag === "--new-pvc"
								? false
								: kv.existing !== undefined
									? isTruthyFlag(kv.existing)
									: true;
					form.pvcs.push({
						id: nextSpecRowId("pvc"),
						claimName,
						path,
						existingPvc,
						readOnly,
					});
				}
				break;
			}
			case "--empty-dir-volume": {
				const v = takeValue(flag, inlineVal);
				if (v) {
					const kv = parseKeyValueCsv(v);
					const volName = kv.name ?? "";
					const path = kv.path ?? "";
					const mediumRaw = kv.medium ?? "";
					const medium: "Memory" | "" =
						mediumRaw.toLowerCase() === "memory" ? "Memory" : "";
					const sizeLimit = kv["size-limit"] ?? kv.sizelimit ?? "";
					if (
						path === "/dev/shm" &&
						medium === "Memory" &&
						!form.shmSizeLimit
					) {
						form.shmSizeLimit = sizeLimit;
						if (volName) form.shmVolumeName = volName;
					} else {
						form.emptyDirs.push({
							id: nextSpecRowId("emptydir"),
							name: volName,
							path,
							medium,
							sizeLimit,
						});
					}
				}
				break;
			}
			case "-e":
			case "--env":
			case "--environment": {
				const v = takeValue(flag, inlineVal);
				if (v) {
					const sep = v.indexOf("=");
					if (sep === -1) {
						form.envVars.push({
							id: nextSpecRowId("env"),
							name: v.trim(),
							source: "value",
							value: "",
							secretName: "",
							secretKey: "",
						});
					} else {
						const envName = v.slice(0, sep).trim();
						const envVal = v.slice(sep + 1);
						const secretMatch = /^SECRET:([^,:]+)[,:](.+)$/i.exec(
							envVal,
						);
						if (secretMatch) {
							form.envVars.push({
								id: nextSpecRowId("env"),
								name: envName,
								source: "secret",
								value: "",
								secretName: secretMatch[1].trim(),
								secretKey: secretMatch[2].trim(),
							});
						} else {
							form.envVars.push({
								id: nextSpecRowId("env"),
								name: envName,
								source: "value",
								value: envVal,
								secretName: "",
								secretKey: "",
							});
						}
					}
				}
				break;
			}
			case "--command": {
				hasCommandFlag = true;
				if (inlineVal !== null) {
					if (
						inlineVal.toLowerCase() !== "true" &&
						inlineVal.toLowerCase() !== "false"
					) {
						explicitCommand = inlineVal;
					}
				} else if (
					idx + 1 < tokens.length &&
					!tokens[idx + 1].startsWith("-")
				) {
					idx += 1;
					explicitCommand = tokens[idx];
				}
				break;
			}
			case "--args": {
				const v = takeValue(flag, inlineVal);
				if (v !== null) explicitArgs = v;
				break;
			}
			default: {
				// Skip value token if unknown flag appears to take a non-flag argument
				if (
					inlineVal === null &&
					!KNOWN_BOOLEAN_FLAGS.has(flag) &&
					idx + 1 < tokens.length &&
					!tokens[idx + 1].startsWith("-")
				) {
					const skippedVal = tokens[idx + 1];
					idx += 1;
					warnings.push(
						`Unsupported CLI flag ignored: ${flag} ${skippedVal}`,
					);
				} else {
					warnings.push(`Unsupported CLI flag ignored: ${rawTok}`);
				}
				break;
			}
		}

		idx += 1;
	}

	// Resolve command vs args from `--command`, `--args`, and `-- <tail>`.
	// Run:ai's REST API expects `spec.command` to be the entrypoint executable
	// and `spec.args` to carry its arguments, so shell-tokenize `-- <tail>`
	// just like the user's local shell would before handing argv to `runai`.
	let finalCommand = explicitCommand;
	let finalArgs = explicitArgs;
	if (afterDoubleDash) {
		const tailParsed = tokenizeShellTokens(afterDoubleDash);
		if (tailParsed.error) {
			return { ok: false, value: null, error: tailParsed.error };
		}
		const tailTokens = tailParsed.tokens;
		if (hasCommandFlag && !finalCommand) {
			if (tailTokens.length > 0) {
				const resolved =
					tryUnwrapSimpleShellExec(tailTokens) ?? tailTokens;
				finalCommand = resolved[0];
				const formattedTailArgs = formatShellArgs(resolved.slice(1));
				if (formattedTailArgs) {
					finalArgs = finalArgs
						? `${finalArgs} ${formattedTailArgs}`
						: formattedTailArgs;
				}
			}
		} else {
			const formattedTailArgs = formatShellArgs(tailTokens);
			if (formattedTailArgs) {
				finalArgs = finalArgs
					? `${finalArgs} ${formattedTailArgs}`
					: formattedTailArgs;
			}
		}
	} else if (finalCommand && !finalArgs && /\s/.test(finalCommand)) {
		const cmdParsed = tokenizeShellTokens(finalCommand);
		if (!cmdParsed.error && cmdParsed.tokens.length > 1) {
			const resolved =
				tryUnwrapSimpleShellExec(cmdParsed.tokens) ?? cmdParsed.tokens;
			finalCommand = resolved[0];
			finalArgs = formatShellArgs(resolved.slice(1));
		}
	}

	if (!form.image && !finalCommand && !finalArgs && !name) {
		return {
			ok: false,
			value: null,
			error: "Could not recognize any Run:ai submit flags in that command. Paste a `runai inference standard submit ...` command.",
		};
	}

	// If only simple vLLM args (no command override), hydrate guided vLLM mode;
	// otherwise keep Custom Command mode verbatim.
	if (finalCommand) {
		form.launchMode = "custom";
		form.command = finalCommand;
		form.args = finalArgs;
	} else if (finalArgs) {
		const probe = parseRunaiInferenceSpec({
			image: form.image || "vllm/vllm-openai:latest",
			args: finalArgs,
		});
		if (probe.launchMode === "vllm") {
			form.launchMode = "vllm";
			form.modelName = probe.modelName;
			form.servedModelName = probe.servedModelName;
			form.tensorParallelSize = probe.tensorParallelSize;
			form.maxModelLen = probe.maxModelLen;
			form.extraArgs = probe.extraArgs;
		} else {
			form.launchMode = "custom";
			form.args = finalArgs;
		}
	} else {
		form.launchMode = "vllm";
	}

	if (!form.image) {
		form.image = "vllm/vllm-openai:latest";
		warnings.push(
			"No -i / --image flag found; defaulted container image to vllm/vllm-openai:latest.",
		);
	}
	if (!form.gpus) {
		form.gpus = "1";
	}

	// Build concise human-readable import summary
	const summary: string[] = [];
	if (form.gpus)
		summary.push(`${form.gpus} GPU${form.gpus === "1" ? "" : "s"}`);
	if (form.cpuCores) summary.push(`${form.cpuCores} CPU`);
	if (form.cpuMemory) summary.push(`${form.cpuMemory} RAM`);
	const storageCount = countStorageItems(form);
	if (storageCount > 0) {
		summary.push(
			`${storageCount} storage item${storageCount === 1 ? "" : "s"}`,
		);
	}
	const envCount = countEnvItems(form);
	if (envCount > 0) {
		summary.push(`${envCount} env var${envCount === 1 ? "" : "s"}`);
	}
	if (form.initTimeoutSeconds) {
		summary.push(`${form.initTimeoutSeconds}s init timeout`);
	}

	return {
		ok: true,
		value: {
			name,
			project,
			cluster,
			nodePool,
			specForm: form,
			warnings,
			summary,
		},
		error: null,
	};
}
