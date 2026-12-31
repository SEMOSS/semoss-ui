import { describe, expect, it } from "vitest";
import { isAppLogHeader, parseAppLogLine } from "./parse-app-log-line";

describe("parseAppLogLine", () => {
	it("parses structured application log lines", () => {
		expect(
			parseAppLogLine(
				"[ERROR] 2026-09-23 11:00:00 p.c.Logger:42 [user=user-1] failed",
			),
		).toEqual({
			raw: "[ERROR] 2026-09-23 11:00:00 p.c.Logger:42 [user=user-1] failed",
			level: "ERROR",
			timestamp: "2026-09-23 11:00:00",
			source: "p.c.Logger:42",
			user: "user-1",
			message: "failed",
		});
	});

	it("skips the insight tag when parsing the message", () => {
		expect(
			parseAppLogLine(
				"[INFO ] 2026-09-23 11:00:00 p.c.Logger:42 [user=u1] [insight=i-1] [session=ab12] hello",
			).message,
		).toBe("hello");
	});

	it("keeps an event's stack trace as its detail", () => {
		const raw =
			"[ERROR] 2026-09-23 11:00:00 p.c.Logger:42 [user=user-1] failed\njava.lang.IllegalStateException: x\n\tat a.B.run(B.java:2)";
		const parsed = parseAppLogLine(raw);
		expect(parsed.message).toBe("failed");
		expect(parsed.detail).toBe(
			"java.lang.IllegalStateException: x\n\tat a.B.run(B.java:2)",
		);
	});

	it("tells event headers from continuation lines", () => {
		expect(
			isAppLogHeader("[WARN ] 2026-09-23 11:00:00 a.B:1 [user=u] x"),
		).toBe(true);
		expect(isAppLogHeader("\tat example.Stack.method(Stack.java:1)")).toBe(
			false,
		);
	});

	it("preserves stack traces and unknown lines", () => {
		expect(
			parseAppLogLine("\tat example.Stack.method(Stack.java:1)"),
		).toEqual({
			raw: "\tat example.Stack.method(Stack.java:1)",
			level: "OTHER",
		});
	});
});
