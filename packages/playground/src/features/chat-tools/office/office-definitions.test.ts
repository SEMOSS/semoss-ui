import { expect, test } from "vitest";
import {
	OFFICE_TOOL_DEFINITIONS,
	officeCommentProposal,
} from "./office-definitions";

test("the model sees only scalar comment fields, even with adapters that rewrite arrays", () => {
	const schema = OFFICE_TOOL_DEFINITIONS.find(
		(tool) => tool.name === "office_add_comments",
	)?.inputSchema;
	expect(schema?.required).toEqual(["path", "sourceHash", "text"]);
	expect(
		Object.fromEntries(
			Object.entries(schema?.properties ?? {}).map(([key, property]) => [
				key,
				property.type,
			]),
		),
	).toEqual({
		path: "string",
		sourceHash: "string",
		outputPath: "string",
		paragraphNumber: "integer",
		quote: "string",
		slideNumber: "integer",
		text: "string",
	});
});

test.each([
	{ paragraphNumber: 1, quote: "test", text: "test" },
	{ slideNumber: 1, text: "test" },
])(
	"approval and execution share one comment without file metadata",
	(comment) => {
		expect(
			officeCommentProposal({
				path: "file",
				sourceHash: "hash",
				...comment,
			}),
		).toEqual([comment]);
	},
);

test("preserves old pending batches and rejects mixed or malformed calls", () => {
	const word = { paragraphNumber: 1, quote: "test", text: "test" };
	const comments = [word];
	expect(officeCommentProposal({ comments })).toEqual(comments);
	expect(officeCommentProposal({ ...word, comments })).toBeNull();
	expect(officeCommentProposal({ comments: word })).toBeNull();
	expect(officeCommentProposal({ comments: { items: comments } })).toBeNull();
	expect(officeCommentProposal({ comment: "test" })).toBeNull();
});
