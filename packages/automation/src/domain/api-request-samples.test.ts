import { describe, expect, it } from "vitest";
import { buildSampleScope, referencedPaths } from "./api-request-samples";
import type { ApiRequestConfig } from "./automation.types";

const base: ApiRequestConfig = { engineId: "e1", params: "" };

describe("referencedPaths", () => {
	it("finds each reference once, in first-use order", () => {
		expect(
			referencedPaths({
				...base,
				params: '{"owner":"${item.owner}","repo":"${repo}","note":"by ${item.owner}"}',
			}),
		).toEqual(["item.owner", "repo"]);
	});

	it("returns nothing when there are no references", () => {
		expect(
			referencedPaths({ ...base, params: '{"owner":"SEMOSS"}' }),
		).toEqual([]);
	});

	it("includes references in the login values", () => {
		expect(
			referencedPaths({
				...base,
				params: '{"repo":"${repo}"}',
				tokenParams: '{"user":"${creds.user}","again":"${repo}"}',
			}),
		).toEqual(["repo", "creds.user"]);
	});
});

describe("buildSampleScope", () => {
	it("nests dotted paths and types obvious values", () => {
		expect(
			buildSampleScope({ "item.id": "7", token: "abc", flag: "true" }),
		).toEqual({ item: { id: 7 }, token: "abc", flag: true });
	});

	it("keeps quoted numbers as text", () => {
		expect(buildSampleScope({ code: '"007"' })).toEqual({ code: '"007"' });
	});
});
