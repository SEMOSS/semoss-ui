import { runPixel } from "@semoss/sdk";
import { isRecord } from "@semoss/utility/object";
import { placeholdersIn } from "../domain/http-placeholders";

export type HttpAuthType = "none" | "bearer" | "basic" | "api_key";
export type HttpBodyType = "none" | "json" | "form" | "raw";
export type HttpParameterType =
	| "string"
	| "integer"
	| "number"
	| "boolean"
	| "array"
	| "object";

export const HTTP_METHODS = [
	"GET",
	"POST",
	"PUT",
	"PATCH",
	"DELETE",
	"HEAD",
	"OPTIONS",
] as const;

export const HTTP_PARAMETER_TYPES: readonly HttpParameterType[] = [
	"string",
	"integer",
	"number",
	"boolean",
	"array",
	"object",
];

/**
 * One row of a query, header or form table, as in Bruno. A switched-off row is
 * kept but never sent, and its placeholders are not parameters.
 */
export interface RestRow {
	name: string;
	value: string;
	enabled: boolean;
	description: string;
	/** The server holds a credential here and did not send it. */
	masked?: boolean;
}

export function emptyRestRow(): RestRow {
	return { name: "", value: "", enabled: true, description: "" };
}

/** Rows with a name; a row left blank while editing is ignored everywhere else. */
export function usableRows(rows: RestRow[]): RestRow[] {
	return rows.filter((row) => row.name.trim() !== "");
}

/** Turns a plain object of names and values (such as from a cURL import) into rows. */
export function rowsFromRecord(record: Record<string, string>): RestRow[] {
	return Object.entries(record).map(([name, value]) => ({
		name,
		value,
		enabled: true,
		description: "",
	}));
}

/** What the editor keeps about one placeholder. */
export interface HttpParameterDraft {
	type: HttpParameterType;
	description: string;
	/** Text form of the default; empty means the parameter is required. */
	defaultValue: string;
}

/** One reusable HTTP call as the editor holds it. */
export interface RestEngineDraft {
	name: string;
	/** Shown to agents that use the engine as a tool. */
	description: string;
	baseUrl: string;
	authType: HttpAuthType;
	/** When editing: the auth type the engine is saved with, and so whether a secret is stored. */
	storedAuthType?: HttpAuthType;
	/** Bearer token, basic password, or API key. Blank keeps the stored one only when the auth type is unchanged. */
	authValue: string;
	authUsername: string;
	authHeaderName: string;
	method: string;
	path: string;
	query: RestRow[];
	headers: RestRow[];
	bodyType: HttpBodyType;
	/** The JSON or raw body text. */
	body: string;
	/** The fields of a form body. */
	formRows: RestRow[];
	timeoutSeconds: string;
	parameters: Record<string, HttpParameterDraft>;
	/** An engine created before templates existed; its name and description are not held to the new rules. */
	legacy?: boolean;
	/** Credential headers the engine sends today that were not loaded; saving removes them. */
	droppedHeaders?: string[];
	/** Parameters that were optional; the new format treats a parameter without a default as required. */
	optionalParameters?: string[];
}

/** What the server tells the editor about an engine. Never includes a secret. */
export interface RestEngineInfo {
	engineId: string;
	name: string;
	description: string;
	baseUrl: string;
	authType: HttpAuthType;
	authUsername: string;
	authHeaderName: string;
	method: string;
	path: string;
	query: RestRow[];
	headers: RestRow[];
	bodyType: HttpBodyType;
	body: string;
	formRows: RestRow[];
	/** True for an engine created before templates existed; saving it writes the new format. */
	legacy: boolean;
	timeoutSeconds: number;
	parameters: RestEngineParameter[];
}

export interface RestEngineParameter {
	name: string;
	type: HttpParameterType;
	description: string;
	required: boolean;
	defaultValue: unknown;
}

export interface CreatedRestEngine {
	engineId: string;
	engineName: string;
}

export interface HttpTestResponse {
	status: number;
	headers: Record<string, string>;
	body: unknown;
	truncated: boolean;
	durationMs: number;
}

/** Engine names must start with a letter and use only letters, numbers and spaces. */
export const REST_ENGINE_NAME_PATTERN = /^[A-Za-z][A-Za-z0-9 ]*$/;

const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const AUTH_TYPES = new Set<string>(["none", "bearer", "basic", "api_key"]);
const BODY_TYPES = new Set<string>(["none", "json", "form", "raw"]);
const PARAMETER_TYPES = new Set<string>(HTTP_PARAMETER_TYPES);
const CREDENTIAL_HEADERS = new Set([
	"authorization",
	"proxy-authorization",
	"cookie",
	"x-api-key",
	"api-key",
	"apikey",
	"x-auth-token",
]);

export function emptyRestEngineDraft(): RestEngineDraft {
	return {
		name: "",
		description: "",
		baseUrl: "",
		authType: "none",
		authValue: "",
		authUsername: "",
		authHeaderName: "X-Api-Key",
		method: "GET",
		path: "/",
		query: [],
		headers: [],
		bodyType: "none",
		body: "",
		formRows: [],
		timeoutSeconds: "30",
		parameters: {},
	};
}

/** The names of the call's parameters: every {{placeholder}} in the request. */
export function draftPlaceholders(draft: RestEngineDraft): string[] {
	const enabled = (rows: RestRow[]) =>
		usableRows(rows)
			.filter((row) => row.enabled)
			.map((row) => row.value);
	return placeholdersIn([
		draft.path,
		...enabled(draft.query),
		...enabled(draft.headers),
		...(draft.bodyType === "form" ? enabled(draft.formRows) : []),
		draft.bodyType === "json" || draft.bodyType === "raw" ? draft.body : "",
	]);
}

/** A parameter's draft, or the default for one that has not been described yet. */
export function parameterDraft(
	draft: RestEngineDraft,
	name: string,
): HttpParameterDraft {
	return (
		draft.parameters[name] ?? {
			type: "string",
			description: "",
			defaultValue: "",
		}
	);
}

/**
 * Whether a blank secret keeps the one already stored: only when editing an
 * engine that has a secret of the same auth type. Switching an engine from no
 * auth (or another type) to this one means a new secret must be entered.
 */
export function keepsStoredSecret(
	draft: RestEngineDraft,
	editing: boolean,
): boolean {
	return (
		editing &&
		draft.authType !== "none" &&
		draft.storedAuthType === draft.authType
	);
}

/**
 * Returns the first problem with the draft, or null when it can be saved.
 *
 * @param editing an existing engine keeps its name and, for an unchanged auth type, its stored secret
 */
export function validateRestEngineDraft(
	draft: RestEngineDraft,
	editing = false,
): string | null {
	const name = draft.name.trim();
	if (!name) return "Name is required";
	// An existing engine keeps the name it was created with, whatever the rules were then.
	if (!editing && !REST_ENGINE_NAME_PATTERN.test(name)) {
		return "Name must start with a letter and use only letters, numbers and spaces";
	}
	if (!draft.legacy && !draft.description.trim()) {
		return "Description is required; agents read it to know what the call does";
	}
	let url: URL;
	try {
		url = new URL(draft.baseUrl.trim());
	} catch {
		return "Base URL must be a full URL such as https://api.example.com";
	}
	if (url.protocol !== "http:" && url.protocol !== "https:") {
		return "Base URL must start with http:// or https://";
	}
	if (url.username || url.password) {
		return "Base URL must not contain a username or password";
	}
	if (url.search || url.hash) {
		return "Base URL must not contain a query string or fragment";
	}
	if (!AUTH_TYPES.has(draft.authType)) return "Choose an authentication type";
	if (
		draft.authType !== "none" &&
		!keepsStoredSecret(draft, editing) &&
		!draft.authValue.trim()
	) {
		return draft.authType === "basic"
			? "Password is required"
			: draft.authType === "api_key"
				? "API key is required"
				: "Token is required";
	}
	if (draft.authType === "basic" && !draft.authUsername.trim()) {
		return "Username is required";
	}
	if (!(HTTP_METHODS as readonly string[]).includes(draft.method)) {
		return "Choose a method";
	}
	const path = draft.path.trim();
	if (!path.startsWith("/")) return "Path must start with /";
	if (/[?#\s]/.test(path) || path.startsWith("//") || path.includes("://")) {
		return "Path must be a plain path; put query values on the Query tab";
	}
	const seenHeaders = new Set<string>();
	for (const row of usableRows(draft.headers)) {
		if (!row.enabled) continue;
		const name = row.name.trim();
		if (!HEADER_NAME.test(name))
			return `${name} is not a valid header name`;
		if (CREDENTIAL_HEADERS.has(name.toLowerCase())) {
			return `${name} is a credential header; use Authentication so the secret is stored safely`;
		}
		if (seenHeaders.has(name.toLowerCase())) {
			return `The header ${name} is listed more than once`;
		}
		seenHeaders.add(name.toLowerCase());
	}
	if (!BODY_TYPES.has(draft.bodyType)) return "Choose a body type";
	if (draft.bodyType !== "none") {
		if (draft.method === "GET" || draft.method === "HEAD") {
			return `${draft.method} requests cannot send a body`;
		}
		if (draft.bodyType === "form") {
			if (!usableRows(draft.formRows).some((row) => row.enabled)) {
				return "Add at least one form field";
			}
		} else if (!draft.body.trim()) {
			return "Body is required";
		}
	}
	const timeout = Number(draft.timeoutSeconds);
	if (!Number.isInteger(timeout) || timeout < 1 || timeout > 120) {
		return "Timeout must be a whole number from 1 to 120 seconds";
	}
	for (const parameter of draftPlaceholders(draft)) {
		const spec = parameterDraft(draft, parameter);
		if (!PARAMETER_TYPES.has(spec.type)) {
			return `Parameter ${parameter} has an unknown type`;
		}
		if (spec.defaultValue.trim() && defaultFor(spec) === undefined) {
			return `The default for ${parameter} does not fit its type (${spec.type})`;
		}
	}
	return null;
}

/** Converts a default's text to the typed value the server stores, or undefined if it does not fit. */
export function defaultFor(spec: HttpParameterDraft): unknown {
	const text = spec.defaultValue.trim();
	if (!text) return undefined;
	switch (spec.type) {
		case "integer": {
			const value = Number(text);
			return Number.isInteger(value) ? value : undefined;
		}
		case "number": {
			const value = Number(text);
			return Number.isFinite(value) ? value : undefined;
		}
		case "boolean":
			return text === "true"
				? true
				: text === "false"
					? false
					: undefined;
		case "array":
		case "object":
			try {
				const parsed: unknown = JSON.parse(text);
				if (spec.type === "array")
					return Array.isArray(parsed) ? parsed : undefined;
				return isRecord(parsed) ? parsed : undefined;
			} catch {
				return undefined;
			}
		default:
			return spec.defaultValue;
	}
}

function rowsForStorage(rows: RestRow[]): RestRow[] {
	return usableRows(rows).map((row) => ({
		name: row.name.trim(),
		value: row.value,
		enabled: row.enabled,
		description: row.description.trim(),
	}));
}

/** Builds the settings `CreateFunctionEngine` and `UpdateRestFunctionEngine` store. */
export function buildRestEngineDetails(
	draft: RestEngineDraft,
): Record<string, string> {
	const names = draftPlaceholders(draft);
	const details: Record<string, string> = {
		FUNCTION_TYPE: "REST",
		FUNCTION_NAME: draft.name.trim(),
		FUNCTION_DESCRIPTION: draft.description.trim(),
		BASE_URL: draft.baseUrl.trim(),
		AUTH_TYPE: draft.authType,
		HTTP_METHOD: draft.method,
		REQUEST_PATH: draft.path.trim(),
		BODY_TYPE: draft.bodyType,
		TIMEOUT_SECONDS: String(Number(draft.timeoutSeconds)),
	};
	if (draft.authType !== "none" && draft.authValue.trim()) {
		details.AUTH_VALUE = draft.authValue.trim();
	}
	if (draft.authType === "basic") {
		details.AUTH_USERNAME = draft.authUsername.trim();
	}
	if (draft.authType === "api_key" && draft.authHeaderName.trim()) {
		details.AUTH_HEADER_NAME = draft.authHeaderName.trim();
	}
	const query = rowsForStorage(draft.query);
	if (query.length > 0) details.REQUEST_QUERY = JSON.stringify(query);
	const headers = rowsForStorage(draft.headers);
	if (headers.length > 0) details.REQUEST_HEADERS = JSON.stringify(headers);
	if (draft.bodyType === "form") {
		details.REQUEST_BODY = JSON.stringify(rowsForStorage(draft.formRows));
	} else if (draft.bodyType !== "none") {
		details.REQUEST_BODY = draft.body.trim();
	}
	if (names.length > 0) {
		details.FUNCTION_PARAMETERS = JSON.stringify(
			names.map((name) => {
				const spec = parameterDraft(draft, name);
				return {
					parameterName: name,
					parameterType: spec.type,
					parameterDescription: spec.description.trim(),
				};
			}),
		);
		const defaults: Record<string, unknown> = {};
		for (const name of names) {
			const value = defaultFor(parameterDraft(draft, name));
			if (value !== undefined) defaults[name] = value;
		}
		if (Object.keys(defaults).length > 0) {
			details.PARAMETER_DEFAULTS = JSON.stringify(defaults);
		}
	}
	return details;
}

/** Turns what the server knows about an engine into an editable draft. The secret stays blank. */
export function draftFromInfo(info: RestEngineInfo): RestEngineDraft {
	const parameters: Record<string, HttpParameterDraft> = {};
	for (const parameter of info.parameters) {
		parameters[parameter.name] = {
			type: parameter.type,
			description: parameter.description,
			defaultValue:
				parameter.defaultValue === null ||
				parameter.defaultValue === undefined
					? ""
					: typeof parameter.defaultValue === "string"
						? parameter.defaultValue
						: JSON.stringify(parameter.defaultValue),
		};
	}
	return {
		name: info.name,
		description: info.description,
		baseUrl: info.baseUrl,
		authType: info.authType,
		storedAuthType: info.authType,
		authValue: "",
		authUsername: info.authUsername,
		authHeaderName: info.authHeaderName || "X-Api-Key",
		method: info.method,
		path: info.path,
		query: info.query,
		// A credential the server held back is not loaded; saving would otherwise write it as blank.
		headers: info.headers.filter((row) => !row.masked),
		bodyType: info.bodyType,
		body: info.body,
		formRows: info.formRows,
		timeoutSeconds: String(info.timeoutSeconds),
		parameters,
		legacy: info.legacy,
		droppedHeaders: info.headers
			.filter((row) => row.masked)
			.map((row) => row.name),
		optionalParameters: info.legacy
			? info.parameters
					.filter((parameter) => !parameter.required)
					.map((parameter) => parameter.name)
			: [],
	};
}

export function requireOutput(
	response: Awaited<ReturnType<typeof runPixel>>,
	fallback: string,
): unknown {
	if (response.errors.length > 0) throw new Error(response.errors.join("\n"));
	const first = response.pixelReturn?.[0];
	const output: unknown = first?.output;
	if (first?.operationType?.includes("ERROR")) {
		throw new Error(typeof output === "string" ? output : fallback);
	}
	return output;
}

/** Creates an HTTP function engine owned by the current user. */
export async function createRestEngine(
	draft: RestEngineDraft,
): Promise<CreatedRestEngine> {
	const problem = validateRestEngineDraft(draft);
	if (problem) throw new Error(problem);
	const output = requireOutput(
		await runPixel(
			`CreateFunctionEngine(function=${JSON.stringify([draft.name.trim()])}, functionDetails=[${JSON.stringify(buildRestEngineDetails(draft))}]);`,
		),
		"Engine was not created",
	);
	if (!isRecord(output)) {
		throw new Error("SEMOSS returned an unexpected create response.");
	}
	const engineId = String(output.engine_id ?? output.database_id ?? "");
	if (!engineId) throw new Error("SEMOSS did not return the new engine id.");
	return {
		engineId,
		engineName: String(
			output.engine_display_name ??
				output.engine_name ??
				draft.name.trim(),
		),
	};
}

/** Changes an existing REST engine. A blank secret keeps the stored one. */
export async function updateRestEngine(
	engineId: string,
	draft: RestEngineDraft,
): Promise<void> {
	const problem = validateRestEngineDraft(draft, true);
	if (problem) throw new Error(problem);
	requireOutput(
		await runPixel(
			`UpdateRestFunctionEngine(engine=${JSON.stringify([engineId])}, functionDetails=[${JSON.stringify(buildRestEngineDetails(draft))}]);`,
		),
		"Engine was not updated",
	);
}

function parameterType(value: unknown): HttpParameterType {
	return typeof value === "string" && PARAMETER_TYPES.has(value)
		? (value as HttpParameterType)
		: "string";
}

/** Reads a list of rows from what the server sends. */
function rowList(value: unknown): RestRow[] {
	if (!Array.isArray(value)) return [];
	return value.filter(isRecord).map((row) => ({
		name: String(row.name ?? ""),
		value: String(row.value ?? ""),
		enabled: row.enabled !== false,
		description: String(row.description ?? ""),
		...(row.masked === true ? { masked: true } : {}),
	}));
}

/** Reads a REST engine's call and parameters (never its secret). */
export async function getRestEngineInfo(
	engineId: string,
): Promise<RestEngineInfo> {
	const output = requireOutput(
		await runPixel(
			`GetRestFunctionEngineInfo(engine=${JSON.stringify([engineId])});`,
		),
		"REST engine details unavailable",
	);
	if (!isRecord(output)) throw new Error("REST engine details unavailable");
	const authType = String(output.authType ?? "none");
	const bodyType = String(output.bodyType ?? "none");
	return {
		engineId,
		name: String(output.name ?? ""),
		description: String(output.description ?? ""),
		baseUrl: String(output.baseUrl ?? ""),
		authType: (AUTH_TYPES.has(authType)
			? authType
			: "none") as HttpAuthType,
		authUsername: String(output.authUsername ?? ""),
		authHeaderName: String(output.authHeaderName ?? ""),
		method: String(output.method ?? "GET"),
		path: String(output.path ?? "/"),
		query: rowList(output.query),
		headers: rowList(output.headers),
		formRows: rowList(output.formRows),
		legacy: output.legacy === true,
		bodyType: (BODY_TYPES.has(bodyType)
			? bodyType
			: "none") as HttpBodyType,
		body: String(output.body ?? ""),
		timeoutSeconds: Number(output.timeoutSeconds ?? 30),
		parameters: Array.isArray(output.parameters)
			? output.parameters.filter(isRecord).map((parameter) => ({
					name: String(parameter.name ?? ""),
					type: parameterType(parameter.type),
					description: String(parameter.description ?? ""),
					required: parameter.required === true,
					defaultValue: parameter.defaultValue ?? null,
				}))
			: [],
	};
}

export function isHttpTestResponse(value: unknown): value is HttpTestResponse {
	return (
		isRecord(value) &&
		typeof value.status === "number" &&
		isRecord(value.headers) &&
		typeof value.truncated === "boolean" &&
		typeof value.durationMs === "number"
	);
}

/**
 * Sends the engine as it is saved, with these parameter values, so the editor
 * can show what it returns. Changes that are not saved yet are not sent.
 */
export async function sendSavedRestEngine(
	engineId: string,
	values: Record<string, unknown>,
): Promise<HttpTestResponse> {
	const output = requireOutput(
		await runPixel(
			`ExecuteFunctionEngine(engine=${JSON.stringify([engineId])}, map=[${JSON.stringify(values)}]);`,
		),
		"The request did not complete",
	);
	if (!isHttpTestResponse(output)) {
		throw new Error("SEMOSS returned an unexpected response.");
	}
	return output;
}

/** Suggests a valid engine name from a URL origin, such as "Api Github Com". */
export function suggestEngineName(origin: string): string {
	let host = origin;
	try {
		host = new URL(origin).hostname;
	} catch {
		// Fall back to the raw text.
	}
	const words = host
		.split(/[^A-Za-z0-9]+/)
		.filter(Boolean)
		.map((word) => word.charAt(0).toUpperCase() + word.slice(1));
	const name = words.join(" ");
	return /^[A-Za-z]/.test(name) ? name : `Api ${name}`.trim();
}
