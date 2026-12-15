import { describe, expect, it } from "vitest";
import {
	buildRestEngineDetails,
	defaultFor,
	draftFromInfo,
	draftPlaceholders,
	emptyRestEngineDraft,
	type RestEngineDraft,
	type RestEngineInfo,
	type RestRow,
	suggestEngineName,
	validateRestEngineDraft,
} from "./automation-rest-engine";

function row(name: string, value: string, enabled = true): RestRow {
	return { name, value, enabled, description: "" };
}

function draft(changes: Partial<RestEngineDraft> = {}): RestEngineDraft {
	return {
		...emptyRestEngineDraft(),
		name: "GitHub Get Repo",
		description: "Reads one repository",
		baseUrl: "https://api.github.com",
		path: "/repos/{{owner}}/{{repo}}",
		...changes,
	};
}

describe("validateRestEngineDraft", () => {
	it("accepts a minimal public call", () => {
		expect(validateRestEngineDraft(draft())).toBeNull();
	});

	it("enforces the backend's name rule and requires a description", () => {
		for (const name of ["", "1abc", "my-engine", "my_engine", " "]) {
			expect(validateRestEngineDraft(draft({ name }))).not.toBeNull();
		}
		expect(validateRestEngineDraft(draft({ description: " " }))).toMatch(
			/Description/,
		);
	});

	it("requires a plain http(s) base URL", () => {
		for (const baseUrl of [
			"",
			"api.github.com",
			"ftp://api.github.com",
			"https://user:pw@api.github.com",
			"https://api.github.com/v2?x=1",
			"https://api.github.com/#top",
		]) {
			expect(validateRestEngineDraft(draft({ baseUrl }))).not.toBeNull();
		}
	});

	it("requires the secret and username its auth type needs, but a blank secret is fine when editing", () => {
		expect(validateRestEngineDraft(draft({ authType: "bearer" }))).toMatch(
			/Token/,
		);
		expect(validateRestEngineDraft(draft({ authType: "api_key" }))).toMatch(
			/API key/,
		);
		expect(
			validateRestEngineDraft(
				draft({ authType: "basic", authValue: "pw" }),
			),
		).toMatch(/Username/);
		expect(
			validateRestEngineDraft(
				draft({ authType: "bearer", storedAuthType: "bearer" }),
				true,
			),
		).toBeNull();
	});

	it("needs a new secret when editing switches to an auth type the engine did not have", () => {
		for (const storedAuthType of ["none", "bearer"] as const) {
			expect(
				validateRestEngineDraft(
					draft({ authType: "api_key", storedAuthType }),
					true,
				),
			).toMatch(/API key/);
		}
		expect(
			validateRestEngineDraft(
				draft({
					authType: "api_key",
					storedAuthType: "none",
					authValue: "k",
				}),
				true,
			),
		).toBeNull();
	});

	it("requires a plain path that starts with a slash", () => {
		for (const path of [
			"items",
			"//evil.test",
			"/a?b=1",
			"/a b",
			"/a#b",
			"/x://y",
		]) {
			expect(validateRestEngineDraft(draft({ path }))).not.toBeNull();
		}
	});

	it("rejects credentials typed into headers", () => {
		expect(
			validateRestEngineDraft(
				draft({ headers: [row("Authorization", "Bearer x")] }),
			),
		).toMatch(/credential header/);
		expect(
			validateRestEngineDraft(
				draft({ headers: [row("Accept", "text/plain")] }),
			),
		).toBeNull();
		// a switched-off credential header is never sent, so it is harmless
		expect(
			validateRestEngineDraft(
				draft({ headers: [row("Authorization", "x", false)] }),
			),
		).toBeNull();
		expect(
			validateRestEngineDraft(
				draft({ headers: [row("X-A", "1"), row("x-a", "2")] }),
			),
		).toMatch(/more than once/);
		expect(
			validateRestEngineDraft(draft({ headers: [row("bad name", "1")] })),
		).toMatch(/not a valid header name/);
	});

	it("only lets methods that can carry a body send one", () => {
		expect(
			validateRestEngineDraft(draft({ bodyType: "json", body: "{}" })),
		).toMatch(/cannot send a body/);
		expect(
			validateRestEngineDraft(
				draft({ method: "POST", bodyType: "json", body: "{}" }),
			),
		).toBeNull();
		expect(
			validateRestEngineDraft(
				draft({ method: "POST", bodyType: "json", body: " " }),
			),
		).toMatch(/Body/);
		expect(
			validateRestEngineDraft(
				draft({ method: "POST", bodyType: "form", formRows: [] }),
			),
		).toMatch(/form field/);
		expect(
			validateRestEngineDraft(
				draft({
					method: "POST",
					bodyType: "form",
					formRows: [row("a", "1", false)],
				}),
			),
		).toMatch(/form field/);
		expect(
			validateRestEngineDraft(
				draft({
					method: "POST",
					bodyType: "form",
					formRows: [row("a", "{{a}}")],
				}),
			),
		).toBeNull();
	});

	it("bounds the timeout and checks defaults against their type", () => {
		for (const timeoutSeconds of ["0", "121", "soon", "1.5"]) {
			expect(
				validateRestEngineDraft(draft({ timeoutSeconds })),
			).not.toBeNull();
		}
		expect(
			validateRestEngineDraft(
				draft({
					parameters: {
						owner: {
							type: "integer",
							description: "",
							defaultValue: "abc",
						},
					},
				}),
			),
		).toMatch(/default for owner/);
	});
});

describe("draftPlaceholders", () => {
	it("lists each placeholder once across path, query, headers and body", () => {
		expect(
			draftPlaceholders(
				draft({
					method: "POST",
					query: [row("page", "{{page}}")],
					headers: [row("X-Team", "{{team}}")],
					bodyType: "json",
					body: '{"name":"{{name}}","owner":"{{owner}}"}',
				}),
			),
		).toEqual(["owner", "repo", "page", "team", "name"]);
	});

	it("leaves out rows that are switched off or have no name", () => {
		expect(
			draftPlaceholders(
				draft({
					query: [
						row("page", "{{page}}"),
						row("debug", "{{debug}}", false),
						row("", "{{blank}}"),
					],
					method: "POST",
					bodyType: "form",
					formRows: [row("a", "{{a}}"), row("b", "{{b}}", false)],
				}),
			),
		).toEqual(["owner", "repo", "page", "a"]);
	});

	it("ignores the body when there is none", () => {
		expect(draftPlaceholders(draft({ body: "{{ghost}}" }))).toEqual([
			"owner",
			"repo",
		]);
	});
});

describe("buildRestEngineDetails", () => {
	it("builds a public GET with its parameters", () => {
		const details = buildRestEngineDetails(
			draft({
				parameters: {
					owner: {
						type: "string",
						description: "Account",
						defaultValue: "",
					},
				},
			}),
		);
		expect(details.FUNCTION_TYPE).toBe("REST");
		expect(details.FUNCTION_NAME).toBe("GitHub Get Repo");
		expect(details.HTTP_METHOD).toBe("GET");
		expect(details.REQUEST_PATH).toBe("/repos/{{owner}}/{{repo}}");
		expect(details.AUTH_TYPE).toBe("none");
		expect(details).not.toHaveProperty("AUTH_VALUE");
		expect(JSON.parse(details.FUNCTION_PARAMETERS)).toEqual([
			{
				parameterName: "owner",
				parameterType: "string",
				parameterDescription: "Account",
			},
			{
				parameterName: "repo",
				parameterType: "string",
				parameterDescription: "",
			},
		]);
		expect(details).not.toHaveProperty("PARAMETER_DEFAULTS");
	});

	it("types defaults and drops those for placeholders that are gone", () => {
		const details = buildRestEngineDetails(
			draft({
				query: [row("n", "{{n}}")],
				parameters: {
					n: { type: "integer", description: "", defaultValue: "10" },
					ghost: {
						type: "string",
						description: "",
						defaultValue: "x",
					},
				},
			}),
		);
		expect(JSON.parse(details.PARAMETER_DEFAULTS)).toEqual({ n: 10 });
		expect(
			JSON.parse(details.FUNCTION_PARAMETERS).map(
				(p: { parameterName: string }) => p.parameterName,
			),
		).not.toContain("ghost");
	});

	it("stores the secret only for authenticated engines and only when given", () => {
		expect(
			buildRestEngineDetails(
				draft({ authType: "bearer", authValue: " tok " }),
			).AUTH_VALUE,
		).toBe("tok");
		expect(
			buildRestEngineDetails(draft({ authValue: "ignored" })),
		).not.toHaveProperty("AUTH_VALUE");
		expect(
			buildRestEngineDetails(draft({ authType: "bearer" })),
		).not.toHaveProperty("AUTH_VALUE");
		const basic = buildRestEngineDetails(
			draft({ authType: "basic", authValue: "pw", authUsername: "ada" }),
		);
		expect(basic.AUTH_USERNAME).toBe("ada");
		const apiKey = buildRestEngineDetails(
			draft({
				authType: "api_key",
				authValue: "k",
				authHeaderName: "api-token",
			}),
		);
		expect(apiKey.AUTH_HEADER_NAME).toBe("api-token");
	});

	it("stores a form body as its rows", () => {
		const details = buildRestEngineDetails(
			draft({
				method: "POST",
				bodyType: "form",
				formRows: [row("a", "{{a}}"), row("b", "2", false)],
			}),
		);
		expect(JSON.parse(details.REQUEST_BODY)).toEqual([
			{ name: "a", value: "{{a}}", enabled: true, description: "" },
			{ name: "b", value: "2", enabled: false, description: "" },
		]);
	});

	it("includes query, headers and a body only when present", () => {
		const details = buildRestEngineDetails(
			draft({
				method: "POST",
				query: [row("a", "1"), row("", "ignored")],
				headers: [
					{
						name: "Accept",
						value: "text/plain",
						enabled: false,
						description: "kept but not sent",
					},
				],
				bodyType: "json",
				body: '{"x":1}',
				timeoutSeconds: "45",
			}),
		);
		expect(JSON.parse(details.REQUEST_QUERY)).toEqual([
			{ name: "a", value: "1", enabled: true, description: "" },
		]);
		expect(JSON.parse(details.REQUEST_HEADERS)).toEqual([
			{
				name: "Accept",
				value: "text/plain",
				enabled: false,
				description: "kept but not sent",
			},
		]);
		expect(details.BODY_TYPE).toBe("json");
		expect(details.REQUEST_BODY).toBe('{"x":1}');
		expect(details.TIMEOUT_SECONDS).toBe("45");
		const plain = buildRestEngineDetails(draft());
		expect(plain).not.toHaveProperty("REQUEST_QUERY");
		expect(plain).not.toHaveProperty("REQUEST_HEADERS");
		expect(plain).not.toHaveProperty("REQUEST_BODY");
	});
});

describe("defaultFor", () => {
	it("converts text to the declared type or reports it does not fit", () => {
		expect(
			defaultFor({ type: "integer", description: "", defaultValue: "7" }),
		).toBe(7);
		expect(
			defaultFor({
				type: "integer",
				description: "",
				defaultValue: "7.5",
			}),
		).toBeUndefined();
		expect(
			defaultFor({
				type: "number",
				description: "",
				defaultValue: "7.5",
			}),
		).toBe(7.5);
		expect(
			defaultFor({
				type: "boolean",
				description: "",
				defaultValue: "true",
			}),
		).toBe(true);
		expect(
			defaultFor({
				type: "boolean",
				description: "",
				defaultValue: "yes",
			}),
		).toBeUndefined();
		expect(
			defaultFor({
				type: "array",
				description: "",
				defaultValue: "[1,2]",
			}),
		).toEqual([1, 2]);
		expect(
			defaultFor({
				type: "object",
				description: "",
				defaultValue: "[1]",
			}),
		).toBeUndefined();
		expect(
			defaultFor({ type: "string", description: "", defaultValue: "" }),
		).toBeUndefined();
	});
});

describe("draftFromInfo", () => {
	it("rebuilds an editable draft without a secret", () => {
		const info: RestEngineInfo = {
			engineId: "e1",
			name: "GitHub Get Repo",
			description: "Reads one repository",
			baseUrl: "https://api.github.com",
			authType: "bearer",
			authUsername: "",
			authHeaderName: "",
			method: "GET",
			path: "/repos/{{owner}}",
			query: [row("page", "{{page}}")],
			headers: [],
			bodyType: "none",
			body: "",
			formRows: [],
			legacy: false,
			timeoutSeconds: 30,
			parameters: [
				{
					name: "owner",
					type: "string",
					description: "Account",
					required: true,
					defaultValue: null,
				},
				{
					name: "page",
					type: "integer",
					description: "",
					required: false,
					defaultValue: 1,
				},
			],
		};
		const result = draftFromInfo(info);
		expect(result.authValue).toBe("");
		expect(result.authHeaderName).toBe("X-Api-Key");
		expect(result.query).toEqual([row("page", "{{page}}")]);
		expect(result.headers).toEqual([]);
		expect(result.storedAuthType).toBe("bearer");
		expect(result.parameters.page.defaultValue).toBe("1");
		expect(result.parameters.owner.defaultValue).toBe("");
		expect(validateRestEngineDraft(result, true)).toBeNull();
	});
});

describe("an engine created before templates existed", () => {
	const info: RestEngineInfo = {
		engineId: "legacy-1",
		name: "get_weather",
		description: "",
		baseUrl: "https://weather.example.com",
		authType: "none",
		authUsername: "",
		authHeaderName: "",
		method: "GET",
		path: "/forecast",
		query: [row("city", "{{city}}"), row("days", "{{days}}")],
		headers: [
			{
				name: "Authorization",
				value: "",
				enabled: true,
				description: "",
				masked: true,
			},
			row("Accept", "application/json"),
		],
		bodyType: "none",
		body: "",
		formRows: [],
		legacy: true,
		timeoutSeconds: 30,
		parameters: [
			{
				name: "city",
				type: "string",
				description: "",
				required: true,
				defaultValue: null,
			},
			{
				name: "days",
				type: "integer",
				description: "",
				required: false,
				defaultValue: null,
			},
		],
	};

	it("keeps a held-back credential header out of the draft and says so", () => {
		const loaded = draftFromInfo(info);
		expect(loaded.headers.map((header) => header.name)).toEqual(["Accept"]);
		expect(loaded.droppedHeaders).toEqual(["Authorization"]);
	});

	it("lists the parameters that were optional", () => {
		expect(draftFromInfo(info).optionalParameters).toEqual(["days"]);
	});

	it("can be saved with the name and empty description it was created with", () => {
		const loaded = draftFromInfo(info);
		expect(validateRestEngineDraft(loaded, true)).toBeNull();
	});

	it("still holds a new engine to the name rule and a description", () => {
		expect(
			validateRestEngineDraft(draft({ name: "get_weather" })),
		).not.toBeNull();
		expect(
			validateRestEngineDraft(draft({ description: "" }), true),
		).toMatch(/Description/);
	});
});

describe("suggestEngineName", () => {
	it("makes a valid name from a host", () => {
		expect(suggestEngineName("https://api.github.com")).toBe(
			"Api Github Com",
		);
		expect(suggestEngineName("http://10.0.0.1:8080")).toBe("Api 10 0 0 1");
		expect(
			validateRestEngineDraft(
				draft({ name: suggestEngineName("https://3m.example.com") }),
			),
		).toBeNull();
	});
});
