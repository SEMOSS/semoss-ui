import { ExternalLink, Plus, PowerOff, RefreshCw, Send } from "lucide-react";
import { useMemo, useState } from "react";
import {
	Alert,
	AlertDescription,
	AlertTitle,
	Button,
	Input,
	Small,
	Switch,
	toast,
} from "@semoss/ui/next";
import { tryParseJson } from "@semoss/utility/json";
import { isRecord } from "@semoss/utility/object";
import {
	type ApiTestResponse,
	type RestEngineInfo,
	testAutomationRequest,
} from "../../../api";
import {
	buildSampleScope,
	referencedPaths,
} from "../../../domain/api-request-samples";
import type { ApiRequestConfig } from "../../../domain/automation.types";
import { apiRequestWorkflowConfig } from "../../../domain/automation-workflow-adapter";
import { ApiResponseView } from "./api-response-view";
import { EnginePickerField } from "./engine-picker-field";
import { parameterDisplayValue, parameterValue } from "./parameter-values";
import { BoundInput } from "./pill-input";
import { TokenLoginSection } from "./token-login-section";
import { useRestEngineInfo } from "./use-rest-engine-info";

function authLabel(authType: RestEngineInfo["authType"]): string {
	switch (authType) {
		case "bearer":
			return "Bearer token";
		case "basic":
			return "Basic auth";
		case "api_key":
			return "API key header";
		default:
			return "No authentication";
	}
}

function parameterObject(text: string): Record<string, unknown> | null {
	if (!text.trim()) return {};
	const parsed = tryParseJson(text);
	return isRecord(parsed) ? parsed : null;
}

export interface ApiRequestFormProps {
	config: ApiRequestConfig;
	upstreamVars: string[];
	onChange: (config: ApiRequestConfig) => void;
	/** Automation project that owns the node; required to send a test request. */
	projectId: string;
	/** Shows developer-only controls, such as turning the node's API call off. */
	devMode?: boolean;
	readOnly?: boolean;
}

/**
 * An API Request node: pick the REST engine whose call to make, then give
 * values for that call's parameters. The engine defines everything else.
 */
export function ApiRequestForm({
	config,
	upstreamVars,
	onChange,
	projectId,
	devMode = false,
	readOnly = false,
}: ApiRequestFormProps) {
	const [infoKey, setInfoKey] = useState(0);
	const [refreshKey, setRefreshKey] = useState(0);
	const [samples, setSamples] = useState<Record<string, string>>({});
	const [confirming, setConfirming] = useState(false);
	const [sending, setSending] = useState(false);
	const [response, setResponse] = useState<ApiTestResponse | null>(null);
	const [sendError, setSendError] = useState<string | null>(null);

	// Show the engine's call and parameters (never its secret); reload after an edit.
	const { info, error: infoError } = useRestEngineInfo(
		config.engineId,
		infoKey,
	);

	const values = useMemo(
		() => parameterObject(config.params),
		[config.params],
	);
	const references = useMemo(() => referencedPaths(config), [config]);
	const isRead = !info || info.method === "GET" || info.method === "HEAD";

	const setValue = (name: string, type: string, text: string) => {
		const next = { ...(values ?? {}) };
		if (text.trim() === "") delete next[name];
		else next[name] = parameterValue(text, type);
		onChange({
			...config,
			params: Object.keys(next).length
				? JSON.stringify(next, null, 2)
				: "",
		});
	};

	const skipRequest = config.skipRequest === true;

	const setSkipRequest = (skip: boolean) => {
		const { skipRequest: _previous, ...rest } = config;
		onChange(skip ? { ...rest, skipRequest: true } : rest);
		if (skip) {
			toast.warning(
				"API call turned off. This node returns an empty response when the automation runs.",
			);
		} else {
			toast.success(
				"API call turned on. This node makes its request again.",
			);
		}
	};

	const send = async () => {
		setConfirming(false);
		setSending(true);
		setSendError(null);
		try {
			setResponse(
				await testAutomationRequest(
					projectId,
					apiRequestWorkflowConfig(config),
					buildSampleScope(samples),
				),
			);
		} catch (error) {
			setResponse(null);
			setSendError(
				error instanceof Error ? error.message : String(error),
			);
		} finally {
			setSending(false);
		}
	};

	const missingRequired =
		info && values
			? info.parameters.filter(
					(parameter) =>
						parameter.required &&
						parameterDisplayValue(values[parameter.name]).trim() ===
							"",
				)
			: [];
	const missingSamples = references.filter(
		(path) => !(samples[path] ?? "").trim(),
	);
	const sendDisabled =
		readOnly ||
		skipRequest ||
		sending ||
		!projectId ||
		!config.engineId ||
		!info ||
		values === null ||
		missingRequired.length > 0 ||
		missingSamples.length > 0;

	return (
		<div className="flex flex-col gap-4">
			{devMode && (
				<div className="border-border bg-muted/30 flex items-center gap-3 rounded-md border p-3">
					<Switch
						checked={skipRequest}
						disabled={readOnly}
						onCheckedChange={setSkipRequest}
						aria-label="Turn off API call"
					/>
					<div>
						<p className="text-sm font-medium">Turn off API call</p>
						<Small className="text-muted-foreground">
							Developer only. Runs return an empty response marked
							skipped and never reach the service.
						</Small>
					</div>
				</div>
			)}
			{skipRequest && (
				<Alert>
					<PowerOff className="size-4" />
					<AlertTitle>API call is turned off</AlertTitle>
					<AlertDescription>
						This node makes no request. It returns an empty body
						with skipped set to true
						{devMode
							? "."
							: ". Switch the canvas to developer mode to turn it back on."}
					</AlertDescription>
				</Alert>
			)}
			<div className="flex flex-col gap-1">
				<div className="flex items-end gap-2">
					<div className="min-w-0 flex-1">
						<EnginePickerField
							label="REST engine"
							required
							name={config.engineName || ""}
							value={config.engineId}
							engineTypes={["FUNCTION"]}
							allowedEngineSubtypes={["REST"]}
							refreshKey={refreshKey}
							disabled={readOnly}
							onChange={(engine) =>
								onChange({
									...config,
									engineId: engine.engine_id,
									engineName:
										engine.engine_display_name ??
										engine.engine_name,
									params: "",
								})
							}
						/>
					</div>
					{!readOnly && (
						<>
							<Button type="button" variant="outline" asChild>
								<a
									href="#/function/new"
									target="_blank"
									rel="noreferrer"
								>
									<Plus className="size-4" /> New
								</a>
							</Button>
							{config.engineId && (
								<Button type="button" variant="outline" asChild>
									<a
										href={`#/function/${encodeURIComponent(config.engineId)}/workbench`}
										target="_blank"
										rel="noreferrer"
									>
										<ExternalLink className="size-4" /> Edit
									</a>
								</Button>
							)}
							<Button
								type="button"
								variant="outline"
								size="icon"
								aria-label="Refresh engines"
								title="Reload the engine list and this engine's call after changing it on its page"
								onClick={() => {
									setRefreshKey((key) => key + 1);
									setInfoKey((key) => key + 1);
								}}
							>
								<RefreshCw className="size-4" />
							</Button>
						</>
					)}
				</div>
				{info && (
					<>
						<Small className="font-mono text-xs">
							{info.method} {info.baseUrl}
							{info.path}
						</Small>
						<Small className="text-muted-foreground">
							{info.description || "No description"} ·{" "}
							{authLabel(info.authType)}
						</Small>
					</>
				)}
				{infoError && (
					<Small role="alert" className="text-destructive">
						{infoError}
					</Small>
				)}
				{!config.engineId && (
					<Small className="text-muted-foreground">
						Pick a REST engine, or create one on its own page, to
						define the call this node makes. Its method, path,
						headers, body and sign-in are set there.
					</Small>
				)}
			</div>

			{info && values !== null && info.parameters.length > 0 && (
				<div className="border-border bg-muted/30 flex flex-col gap-3 rounded-md border p-3">
					<p className="text-sm font-medium">Parameters</p>
					{info.parameters.map((parameter) => (
						<BoundInput
							key={parameter.name}
							label={`${parameter.name} · ${parameter.type}${parameter.required ? "" : " (optional)"}`}
							required={parameter.required}
							value={parameterDisplayValue(
								values[parameter.name],
							)}
							description={parameter.description || undefined}
							placeholder={
								parameter.defaultValue === null
									? `Enter ${parameter.name}`
									: `Default: ${parameterDisplayValue(parameter.defaultValue)}`
							}
							onChange={(text) =>
								setValue(parameter.name, parameter.type, text)
							}
							upstreamVars={upstreamVars}
							readOnly={readOnly}
						/>
					))}
				</div>
			)}
			{info && values !== null && info.parameters.length === 0 && (
				<Small className="text-muted-foreground">
					This call takes no parameters.
				</Small>
			)}
			{values === null && (
				<Alert variant="destructive">
					<AlertTitle>Parameters are not valid JSON</AlertTitle>
					<AlertDescription>
						<Input
							aria-label="Parameters JSON"
							className="mt-2 font-mono text-xs"
							value={config.params}
							disabled={readOnly}
							onChange={(event) =>
								onChange({
									...config,
									params: event.target.value,
								})
							}
						/>
					</AlertDescription>
				</Alert>
			)}

			<TokenLoginSection
				config={config}
				upstreamVars={upstreamVars}
				onChange={onChange}
				refreshKey={refreshKey}
				reloadKey={infoKey}
				onRefresh={() => {
					setRefreshKey((key) => key + 1);
					setInfoKey((key) => key + 1);
				}}
				readOnly={readOnly}
			/>

			{references.length > 0 && (
				<div className="border-border bg-muted/30 rounded-md border p-3">
					<p className="text-sm font-medium">
						Sample values for testing
					</p>
					<Small className="text-muted-foreground">
						Used only when you press Send; they are not saved with
						the automation.
					</Small>
					<div className="mt-2 flex flex-col gap-2">
						{references.map((path) => (
							<div key={path} className="flex items-center gap-2">
								<span className="w-2/5 truncate font-mono text-xs">
									{path}
								</span>
								<Input
									aria-label={`Sample value for ${path}`}
									className="flex-1 font-mono text-xs"
									value={samples[path] ?? ""}
									onChange={(event) =>
										setSamples({
											...samples,
											[path]: event.target.value,
										})
									}
								/>
							</div>
						))}
					</div>
				</div>
			)}

			<div className="flex items-center gap-2">
				<Button
					type="button"
					disabled={sendDisabled}
					onClick={() => (isRead ? send() : setConfirming(true))}
				>
					<Send className="size-4" /> {sending ? "Sending…" : "Send"}
				</Button>
				{missingRequired.length > 0 && (
					<Small className="text-muted-foreground">
						Needs:{" "}
						{missingRequired
							.map((parameter) => parameter.name)
							.join(", ")}
					</Small>
				)}
			</div>

			{confirming && info && (
				<Alert>
					<AlertTitle>Send a real {info.method} request?</AlertTitle>
					<AlertDescription>
						<p>
							This calls the service now, with the engine's
							credentials
							{config.tokenEngineId
								? " and a token from the login engine"
								: ""}
							, and may change data.
						</p>
						<div className="mt-2 flex gap-2">
							<Button type="button" size="sm" onClick={send}>
								Send {info.method}
							</Button>
							<Button
								type="button"
								size="sm"
								variant="outline"
								onClick={() => setConfirming(false)}
							>
								Cancel
							</Button>
						</div>
					</AlertDescription>
				</Alert>
			)}
			{sendError && (
				<Alert variant="destructive">
					<AlertTitle>Request did not complete</AlertTitle>
					<AlertDescription>{sendError}</AlertDescription>
				</Alert>
			)}
			{response && <ApiResponseView response={response} />}
		</div>
	);
}
