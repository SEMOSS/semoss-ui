import { describe, expect, it } from "vitest";
import { placeholdersIn } from "./http-placeholders";

describe("placeholdersIn", () => {
	it("finds each name once in first-use order across texts", () => {
		expect(
			placeholdersIn([
				"/repos/{{owner}}/{{repo}}",
				'{"page":"{{ page }}","again":"{{owner}}"}',
				"",
			]),
		).toEqual(["owner", "repo", "page"]);
	});

	it("ignores text that is not a placeholder", () => {
		expect(
			placeholdersIn([
				"${scope.ref}",
				"{single}",
				"{{ not valid }}",
				"{{1bad}}",
			]),
		).toEqual([]);
	});
});
