import { describe, expect, it } from "vitest";
import { parseCurlCommand, tokenizeCommand } from "./curl-import";

describe("tokenizeCommand", () => {
	it("keeps quoted words together and joins line continuations", () => {
		expect(
			tokenizeCommand(
				`curl -H 'Accept: application/json' \\\n  "https://a.test/x y"`,
			),
		).toEqual([
			"curl",
			"-H",
			"Accept: application/json",
			"https://a.test/x y",
		]);
	});

	it("rejects an unclosed quote", () => {
		expect(() => tokenizeCommand(`curl 'oops`)).toThrow(/unclosed/);
	});
});

describe("parseCurlCommand", () => {
	it("keeps {{placeholders}} in the path readable", () => {
		const result = parseCurlCommand(
			"curl https://api.github.com/repos/{{owner}}/{{repo}}",
		);
		expect(result.pathname).toBe("/repos/{{owner}}/{{repo}}");
	});

	it("reads a plain GET and splits origin from path", () => {
		const result = parseCurlCommand(
			"curl https://api.test:8443/items?limit=2",
		);
		expect(result.method).toBe("GET");
		expect(result.origin).toBe("https://api.test:8443");
		expect(result.pathname).toBe("/items");
		expect(result.query).toEqual({ limit: "2" });
		expect(result.bodyType).toBe("none");
		expect(result.auth).toEqual({ type: "none" });
	});

	it("reads a JSON POST and defaults the method from the body", () => {
		const result = parseCurlCommand(
			`curl https://api.test/items -H 'Content-Type: application/json' -d '{"a":1}'`,
		);
		expect(result.method).toBe("POST");
		expect(result.bodyType).toBe("json");
		expect(result.body).toBe('{"a":1}');
	});

	it("honours an explicit method", () => {
		const result = parseCurlCommand(
			`curl -X PATCH https://api.test/items/1 -d '{"a":2}'`,
		);
		expect(result.method).toBe("PATCH");
		expect(result.bodyType).toBe("json");
	});

	it("turns a form body into fields", () => {
		const result = parseCurlCommand(
			`curl https://api.test/login -d 'name=Ada+L&role=admin'`,
		);
		expect(result.bodyType).toBe("form");
		expect(JSON.parse(result.body)).toEqual({
			name: "Ada L",
			role: "admin",
		});
	});

	it("moves a Bearer token into auth and out of the headers", () => {
		const result = parseCurlCommand(
			`curl https://api.test/me -H 'Authorization: Bearer abc123' -H 'Accept: text/plain'`,
		);
		expect(result.auth).toEqual({ type: "bearer", value: "abc123" });
		expect(result.headers).toEqual({ Accept: "text/plain" });
	});

	it("reads Basic credentials from -u and from an encoded header", () => {
		expect(
			parseCurlCommand(`curl -u ada:pw https://api.test/me`).auth,
		).toEqual({
			type: "basic",
			username: "ada",
			value: "pw",
		});
		const encoded = btoa("ada:pw");
		expect(
			parseCurlCommand(
				`curl https://api.test/me -H 'Authorization: Basic ${encoded}'`,
			).auth,
		).toEqual({ type: "basic", username: "ada", value: "pw" });
	});

	it("reads an API key header and keeps its name", () => {
		const result = parseCurlCommand(
			`curl https://api.test/me -H 'X-Api-Key: k1'`,
		);
		expect(result.auth).toEqual({
			type: "api_key",
			value: "k1",
			headerName: "X-Api-Key",
		});
		expect(result.headers).toEqual({});
	});

	it("drops cookies and unsupported schemes with a warning", () => {
		const result = parseCurlCommand(
			`curl https://api.test/me -H 'Cookie: s=1' -H 'Authorization: Digest x'`,
		);
		expect(result.auth).toEqual({ type: "none" });
		expect(result.headers).toEqual({});
		expect(result.warnings).toHaveLength(2);
	});

	it("keeps the first credential and warns about the rest", () => {
		const result = parseCurlCommand(
			`curl -u ada:pw https://api.test/me -H 'Authorization: Bearer t'`,
		);
		expect(result.auth.type).toBe("basic");
		expect(result.warnings.join(" ")).toMatch(/already has a credential/);
	});

	it("moves -G data into the query string", () => {
		const result = parseCurlCommand(
			`curl -G https://api.test/search -d q=cats`,
		);
		expect(result.method).toBe("GET");
		expect(result.pathname).toBe("/search");
		expect(result.query).toEqual({ q: "cats" });
		expect(result.url).toBe("https://api.test/search?q=cats");
		expect(result.bodyType).toBe("none");
	});

	it("drops a body on GET with a warning", () => {
		const result = parseCurlCommand(
			`curl -X GET https://api.test/x -d '{"a":1}'`,
		);
		expect(result.bodyType).toBe("none");
		expect(result.warnings.join(" ")).toMatch(/cannot send a body/);
	});

	it("requires curl, a URL, and an http(s) URL", () => {
		expect(() => parseCurlCommand("wget https://a.test")).toThrow(/curl/);
		expect(() => parseCurlCommand("curl -X POST")).toThrow(/no URL/);
		expect(() => parseCurlCommand("curl api.test/x")).toThrow(/http/);
	});
});
