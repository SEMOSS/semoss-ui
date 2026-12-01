import type { HttpAuthType } from "../api/automation-rest-engine";
import type { ApiRequestBodyType } from "./automation.types";

/** The credential found in a cURL command, used to pre-fill a new REST engine. */
export interface CurlImportAuth {
	type: HttpAuthType;
	/** Bearer token, basic password, or API key. */
	value?: string;
	username?: string;
	/** Header an API key was sent in. */
	headerName?: string;
}

export interface CurlImportResult {
	method: string;
	/** The URL exactly as pasted. */
	url: string;
	/** Scheme, host and port, for example https://api.example.com. */
	origin: string;
	/** Path without the query, for example /items. */
	pathname: string;
	/** Query values, for example { limit: "2" }. */
	query: Record<string, string>;
	/** Headers other than credentials (those are in `auth`). */
	headers: Record<string, string>;
	auth: CurlImportAuth;
	bodyType: ApiRequestBodyType;
	body: string;
	/** Things the user should know, such as a dropped cookie. */
	warnings: string[];
}

const API_KEY_HEADERS = new Set([
	"x-api-key",
	"api-key",
	"apikey",
	"x-auth-token",
]);

const BODY_FLAGS = new Set([
	"-d",
	"--data",
	"--data-raw",
	"--data-binary",
	"--data-ascii",
	"--data-urlencode",
	"--json",
]);

/** Splits a shell-style command into words, honouring quotes and line continuations. */
export function tokenizeCommand(command: string): string[] {
	const text = command.replace(/\\\r?\n/g, " ");
	const tokens: string[] = [];
	let current = "";
	let quote: "'" | '"' | null = null;
	let inToken = false;
	for (let index = 0; index < text.length; index++) {
		const char = text[index];
		if (quote === "'") {
			if (char === "'") quote = null;
			else current += char;
			continue;
		}
		if (quote === '"') {
			if (char === '"') {
				quote = null;
			} else if (char === "\\" && index + 1 < text.length) {
				const next = text[index + 1];
				if (next === '"' || next === "\\" || next === "$") {
					current += next;
					index++;
				} else {
					current += char;
				}
			} else {
				current += char;
			}
			continue;
		}
		if (char === "'" || char === '"') {
			quote = char;
			inToken = true;
		} else if (/\s/.test(char)) {
			if (inToken) {
				tokens.push(current);
				current = "";
				inToken = false;
			}
		} else if (char === "\\" && index + 1 < text.length) {
			current += text[index + 1];
			index++;
			inToken = true;
		} else {
			current += char;
			inToken = true;
		}
	}
	if (quote) throw new Error("The command has an unclosed quote.");
	if (inToken) tokens.push(current);
	return tokens;
}

function parseForm(body: string): Record<string, string> {
	const fields: Record<string, string> = {};
	for (const pair of body.split("&")) {
		if (!pair) continue;
		const separator = pair.indexOf("=");
		const rawKey = separator === -1 ? pair : pair.slice(0, separator);
		const rawValue = separator === -1 ? "" : pair.slice(separator + 1);
		const decode = (value: string) => {
			try {
				return decodeURIComponent(value.replace(/\+/g, " "));
			} catch {
				return value;
			}
		};
		fields[decode(rawKey)] = decode(rawValue);
	}
	return fields;
}

/** Reads a Basic credential from "user:password" or its base64 form. */
function basicFromEncoded(
	encoded: string,
): { username: string; value: string } | null {
	try {
		const decoded = atob(encoded.trim());
		const separator = decoded.indexOf(":");
		if (separator > 0) {
			return {
				username: decoded.slice(0, separator),
				value: decoded.slice(separator + 1),
			};
		}
	} catch {
		// Not base64: fall through.
	}
	return null;
}

/** Converts a pasted cURL command into the fields of an API Request node. */
export function parseCurlCommand(command: string): CurlImportResult {
	const tokens = tokenizeCommand(command.trim());
	if (tokens.length === 0 || tokens[0].toLowerCase() !== "curl") {
		throw new Error("Paste a command that starts with curl.");
	}
	const warnings: string[] = [];
	const headers: Record<string, string> = {};
	const bodyParts: string[] = [];
	let auth: CurlImportAuth = { type: "none" };
	let method = "";
	let url = "";
	let forceGet = false;
	let jsonFlag = false;

	const setAuth = (next: CurlImportAuth, source: string) => {
		if (auth.type === "none") {
			auth = next;
		} else {
			warnings.push(
				`${source} was ignored because the command already has a credential.`,
			);
		}
	};

	for (let index = 1; index < tokens.length; index++) {
		const token = tokens[index];
		const equals = token.startsWith("--") ? token.indexOf("=") : -1;
		const flag = equals === -1 ? token : token.slice(0, equals);
		const inlineValue = equals === -1 ? undefined : token.slice(equals + 1);
		const value = () => {
			if (inlineValue !== undefined) return inlineValue;
			index++;
			if (index >= tokens.length) {
				throw new Error(`${flag} needs a value.`);
			}
			return tokens[index];
		};
		if (flag === "-X" || flag === "--request") {
			method = value().toUpperCase();
		} else if (flag === "-H" || flag === "--header") {
			const header = value();
			const separator = header.indexOf(":");
			if (separator <= 0) continue;
			const name = header.slice(0, separator).trim();
			const headerValue = header.slice(separator + 1).trim();
			const lower = name.toLowerCase();
			if (lower === "authorization") {
				const scheme = /^(\S+)\s+(.+)$/.exec(headerValue);
				const kind = scheme?.[1].toLowerCase();
				if (scheme && kind === "bearer") {
					setAuth(
						{ type: "bearer", value: scheme[2] },
						"Authorization",
					);
				} else if (scheme && kind === "basic") {
					const basic = basicFromEncoded(scheme[2]);
					if (basic) {
						setAuth({ type: "basic", ...basic }, "Authorization");
					} else {
						warnings.push(
							"The Basic Authorization header could not be decoded and was dropped.",
						);
					}
				} else {
					warnings.push(
						"Only Bearer and Basic Authorization headers are supported; this one was dropped.",
					);
				}
			} else if (API_KEY_HEADERS.has(lower)) {
				setAuth(
					{ type: "api_key", value: headerValue, headerName: name },
					name,
				);
			} else if (lower === "cookie" || lower === "proxy-authorization") {
				warnings.push(
					`The ${name} header was dropped because REST engines do not store it.`,
				);
			} else {
				headers[name] = headerValue;
			}
		} else if (BODY_FLAGS.has(flag)) {
			if (flag === "--json") jsonFlag = true;
			bodyParts.push(value());
		} else if (flag === "-G" || flag === "--get") {
			forceGet = true;
		} else if (flag === "-u" || flag === "--user") {
			const credentials = value();
			const separator = credentials.indexOf(":");
			setAuth(
				{
					type: "basic",
					username:
						separator === -1
							? credentials
							: credentials.slice(0, separator),
					value:
						separator === -1
							? ""
							: credentials.slice(separator + 1),
				},
				"-u",
			);
		} else if (flag === "-I" || flag === "--head") {
			method = "HEAD";
		} else if (flag.startsWith("-")) {
			// Flags that change transport only (-s, -k, -L, --compressed, ...)
			if (flag === "-k" || flag === "--insecure") {
				warnings.push(
					"-k (skip certificate checks) is not supported and was ignored.",
				);
			}
		} else if (!url) {
			url = token;
		}
	}
	if (!url) throw new Error("The command has no URL.");

	let parsedUrl: URL;
	try {
		parsedUrl = new URL(url);
	} catch {
		throw new Error("The URL must start with http:// or https://.");
	}
	if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
		throw new Error("The URL must start with http:// or https://.");
	}

	let body = bodyParts.join("&");
	const query: Record<string, string> = Object.fromEntries(
		parsedUrl.searchParams,
	);
	if (forceGet && body) {
		Object.assign(query, parseForm(body));
		url += (url.includes("?") ? "&" : "?") + body;
		body = "";
	}
	if (!method) method = body ? "POST" : "GET";

	const contentTypeName = Object.keys(headers).find(
		(name) => name.toLowerCase() === "content-type",
	);
	const contentType = contentTypeName
		? headers[contentTypeName].toLowerCase()
		: "";
	let bodyType: ApiRequestBodyType = "none";
	if (body) {
		let isJson = jsonFlag || contentType.includes("json");
		if (!isJson && !contentType) {
			try {
				JSON.parse(body);
				isJson = true;
			} catch {
				isJson = false;
			}
		}
		if (isJson) {
			bodyType = "json";
			if (jsonFlag && !contentTypeName) {
				headers["Content-Type"] = "application/json";
			}
		} else if (
			contentType.includes("application/x-www-form-urlencoded") ||
			(!contentType && /^[^=\s]+=/.test(body))
		) {
			bodyType = "form";
			body = JSON.stringify(parseForm(body), null, 2);
			if (contentTypeName) delete headers[contentTypeName];
		} else {
			bodyType = "raw";
		}
		if (method === "GET" || method === "HEAD") {
			warnings.push(
				`${method} requests cannot send a body, so the body was dropped.`,
			);
			bodyType = "none";
			body = "";
		}
	}
	return {
		method,
		url,
		origin: parsedUrl.origin,
		// new URL() percent-encodes {{name}} placeholders in the path; put them back.
		pathname: parsedUrl.pathname.replace(
			/%7B%7B([A-Za-z_][A-Za-z0-9_]*)%7D%7D/gi,
			"{{$1}}",
		),
		query,
		headers,
		auth,
		bodyType,
		body,
		warnings,
	};
}
