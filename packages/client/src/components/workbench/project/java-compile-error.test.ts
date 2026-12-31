import { describe, expect, it } from "vitest";
import { getJavaCompileError } from "./java-compile-error";

describe("getJavaCompileError", () => {
	it("names the file, line and problem without the server's folder", () => {
		expect(
			getJavaCompileError([
				"Compiled reactors for project 'p1'.",
				"[WARNING] file:///srv/app/A.java:1 - unused\n[ERROR] file:///srv/app/B.java:3 - ';' expected\n",
			]),
		).toBe("B.java:3 - ';' expected");
	});

	it("finds nothing in warnings or when there is no output", () => {
		expect(
			getJavaCompileError("[WARNING] file:///srv/A.java:1 - unused"),
		).toBeUndefined();
		expect(getJavaCompileError(undefined)).toBeUndefined();
	});
});
