import { ExternalLink, Plus, RefreshCw } from "lucide-react";
import { useMemo, useState } from "react";
import {
	Button,
	Field,
	FieldDescription,
	FieldLabel,
	Input,
	Small,
	Switch,
} from "@semoss/ui/next";
import { tryParseJson } from "@semoss/utility/json";
import { isRecord } from "@semoss/utility/object";
import {
	type ApiRequestConfig,
	DEFAULT_TOKEN_HEADER_NAME,
	DEFAULT_TOKEN_PATH,
	DEFAULT_TOKEN_TTL_SECONDS,
	MAX_TOKEN_TTL_SECONDS,
	MIN_TOKEN_TTL_SECONDS,
} from "../../../domain/automation.types";
import { EnginePickerField } from "./engine-picker-field";
import { parameterDisplayValue, parameterValue } from "./parameter-values";
import { BoundInput } from "./pill-input";
import { useRestEngineInfo } from "./use-rest-engine-info";

const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;

/** Every setting this section owns; turning the login off removes them all. */
const TOKEN_FIELDS = [
	"tokenEngineId",
	"tokenEngineName",
	"tokenParams",
	"tokenPath",
	"tokenHeaderName",
	"tokenHeaderPrefix",
	"tokenTtlSeconds",
] as const;

function withoutToken(config: ApiRequestConfig): ApiRequestConfig {
	const next = { ...config };
	for (const field of TOKEN_FIELDS) delete next[field];
	return next;
}

function parameterObject(text: string): Record<string, unknown> | null {
	if (!text.trim()) return {};
	const parsed = tryParseJson(text);
	return isRecord(parsed) ? parsed : null;
}

export interface TokenLoginSectionProps {
	config: ApiRequestConfig;
	upstreamVars: string[];
	onChange: (config: ApiRequestConfig) => void;
	/** Change to reload the engine list after an engine is created. */
	refreshKey: number;
	/** Change to reload the token engine's call after it is edited. */
	reloadKey: number;
	onRefresh: () => void;
	readOnly?: boolean;
}

/**
 * Optional login for an API Request node: a second REST engine whose response
 * holds a token, which the node sends as a header, keeps for a while, and
 * replaces when the API rejects it.
 */
export function TokenLoginSection({
	config,
	upstreamVars,
	onChange,
	refreshKey,
	reloadKey,
	onRefresh,
	readOnly = false,
}: TokenLoginSectionProps) {
	const [enabled, setEnabled] = useState(Boolean(config.tokenEngineId));
	const { info, error } = useRestEngineInfo(
		enabled ? config.tokenEngineId : undefined,
		reloadKey,
	);
	const values = useMemo(
		() => parameterObject(config.tokenParams ?? ""),
		[config.tokenParams],
	);

	const headerName = config.tokenHeaderName ?? DEFAULT_TOKEN_HEADER_NAME;
	const headerInvalid = !HEADER_NAME.test(headerName.trim());
	const ttl = config.tokenTtlSeconds ?? DEFAULT_TOKEN_TTL_SECONDS;
	const ttlInvalid =
		!Number.isInteger(ttl) ||
		ttl < MIN_TOKEN_TTL_SECONDS ||
		ttl > MAX_TOKEN_TTL_SECONDS;

	const setValue = (name: string, type: string, text: string) => {
		const next = { ...(values ?? {}) };
		if (text.trim() === "") delete next[name];
		else next[name] = parameterValue(text, type);
		onChange({
			...config,
			tokenParams: Object.keys(next).length
				? JSON.stringify(next, null, 2)
				: "",
		});
	};

	const toggle = (on: boolean) => {
		setEnabled(on);
		if (!on) onChange(withoutToken(config));
	};

	return (
		<div className="border-border bg-muted/30 flex flex-col gap-3 rounded-md border p-3">
			<div className="flex items-center gap-3">
				<Switch
					checked={enabled}
					disabled={readOnly}
					onCheckedChange={toggle}
					aria-label="Log in for a token first"
				/>
				<div>
					<p className="text-sm font-medium">
						Log in for a token first
					</p>
					<Small className="text-muted-foreground">
						Calls a login engine, sends the token it returns as a
						header, reuses it, and logs in again if the API answers
						401 or 403.
					</Small>
				</div>
			</div>

			{enabled && (
				<>
					<div className="flex items-end gap-2">
						<div className="min-w-0 flex-1">
							<EnginePickerField
								label="Token engine"
								required
								name={config.tokenEngineName || ""}
								value={config.tokenEngineId ?? ""}
								engineTypes={["FUNCTION"]}
								allowedEngineSubtypes={["REST"]}
								refreshKey={refreshKey}
								disabled={readOnly}
								onChange={(engine) =>
									onChange({
										...config,
										tokenEngineId: engine.engine_id,
										tokenEngineName:
											engine.engine_display_name ??
											engine.engine_name,
										tokenParams: "",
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
								{config.tokenEngineId && (
									<Button
										type="button"
										variant="outline"
										asChild
									>
										<a
											href={`#/function/${encodeURIComponent(config.tokenEngineId)}/workbench`}
											target="_blank"
											rel="noreferrer"
										>
											<ExternalLink className="size-4" />{" "}
											Edit
										</a>
									</Button>
								)}
								<Button
									type="button"
									variant="outline"
									size="icon"
									aria-label="Refresh token engines"
									title="Reload the engine list and the login call after changing it on its page"
									onClick={onRefresh}
								>
									<RefreshCw className="size-4" />
								</Button>
							</>
						)}
					</div>
					{info && (
						<Small className="font-mono text-xs">
							{info.method} {info.baseUrl}
							{info.path}
						</Small>
					)}
					{error && (
						<Small role="alert" className="text-destructive">
							{error}
						</Small>
					)}
					{!config.tokenEngineId && (
						<Small className="text-muted-foreground">
							Pick the REST engine that logs in, for example a
							POST with your credentials whose response holds the
							token. Without one, this node makes its call with no
							login.
						</Small>
					)}

					{info && values !== null && info.parameters.length > 0 && (
						<div className="flex flex-col gap-3">
							<p className="text-sm font-medium">
								Login parameters
							</p>
							{info.parameters.map((parameter) => (
								<BoundInput
									key={parameter.name}
									label={`${parameter.name} · ${parameter.type}${parameter.required ? "" : " (optional)"}`}
									required={parameter.required}
									value={parameterDisplayValue(
										values[parameter.name],
									)}
									description={
										parameter.description || undefined
									}
									placeholder={
										parameter.defaultValue === null
											? `Enter ${parameter.name}`
											: `Default: ${parameterDisplayValue(parameter.defaultValue)}`
									}
									onChange={(text) =>
										setValue(
											parameter.name,
											parameter.type,
											text,
										)
									}
									upstreamVars={upstreamVars}
									readOnly={readOnly}
								/>
							))}
						</div>
					)}
					{info &&
						values !== null &&
						info.parameters.length === 0 && (
							<Small className="text-muted-foreground">
								The login call takes no parameters.
							</Small>
						)}
					{values === null && (
						<Small role="alert" className="text-destructive">
							The login parameters are not valid JSON.
						</Small>
					)}

					<div className="grid grid-cols-2 gap-3">
						<Field>
							<FieldLabel>
								Token field in login response
							</FieldLabel>
							<Input
								className="font-mono text-xs"
								value={config.tokenPath ?? DEFAULT_TOKEN_PATH}
								placeholder={DEFAULT_TOKEN_PATH}
								readOnly={readOnly}
								onChange={(event) =>
									onChange({
										...config,
										tokenPath: event.target.value,
									})
								}
							/>
							<FieldDescription>
								Where the token is in the response body. Use
								dots for nested fields, such as data.token.
							</FieldDescription>
						</Field>
						<Field>
							<FieldLabel>Token header name</FieldLabel>
							<Input
								className="font-mono text-xs"
								value={headerName}
								placeholder={DEFAULT_TOKEN_HEADER_NAME}
								readOnly={readOnly}
								aria-invalid={headerInvalid}
								onChange={(event) =>
									onChange({
										...config,
										tokenHeaderName: event.target.value,
									})
								}
							/>
							<FieldDescription>
								{headerInvalid ? (
									<span className="text-destructive">
										Use letters, digits and - or _ only.
									</span>
								) : (
									"The header the API expects, such as Authorization."
								)}
							</FieldDescription>
						</Field>
						<Field>
							<FieldLabel>Token header prefix</FieldLabel>
							<Input
								className="font-mono text-xs"
								value={config.tokenHeaderPrefix ?? ""}
								placeholder="Bearer "
								readOnly={readOnly}
								onChange={(event) =>
									onChange({
										...config,
										tokenHeaderPrefix: event.target.value,
									})
								}
							/>
							<FieldDescription>
								Optional text before the token. Include the
								trailing space, as in Bearer.
							</FieldDescription>
						</Field>
						<Field>
							<FieldLabel>Keep token for (seconds)</FieldLabel>
							<Input
								type="number"
								min={MIN_TOKEN_TTL_SECONDS}
								max={MAX_TOKEN_TTL_SECONDS}
								value={ttl}
								readOnly={readOnly}
								aria-invalid={ttlInvalid}
								onChange={(event) =>
									onChange({
										...config,
										tokenTtlSeconds:
											event.target.value === ""
												? undefined
												: Number(event.target.value),
									})
								}
							/>
							<FieldDescription>
								{ttlInvalid ? (
									<span className="text-destructive">
										Enter a whole number from{" "}
										{MIN_TOKEN_TTL_SECONDS} to{" "}
										{MAX_TOKEN_TTL_SECONDS}.
									</span>
								) : (
									"Set this just under how long the token lasts. Default 840 (14 minutes)."
								)}
							</FieldDescription>
						</Field>
					</div>
				</>
			)}
		</div>
	);
}
