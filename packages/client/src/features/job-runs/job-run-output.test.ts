import { describe, expect, it } from "vitest";
import { readRunOutput } from "./job-run-output";

describe("readRunOutput", () => {
	it("reads a JSON object or array as data and as indented text", () => {
		expect(readRunOutput(' {"rows":[1]}\n')).toEqual({
			text: '{\n  "rows": [\n    1\n  ]\n}',
			json: { rows: [1] },
		});
		expect(readRunOutput("[]")).toEqual({ text: "[]", json: [] });
	});

	it.each(["Saved 3 rows", "42", "null", '"done"', '{"rows":[1'])(
		"keeps %s as the text it is",
		(output) => {
			expect(readRunOutput(output)).toEqual({ text: output, json: null });
		},
	);

	it.each(["", "  \n"])("reads blank output as nothing", (output) => {
		expect(readRunOutput(output)).toEqual({ text: null, json: null });
	});
});
