import { expect, test } from "vitest";
import {
	OFFICE_TOOL_DEFINITIONS,
	officeCommentProposal,
	updatesOfficeSource,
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

test.each([undefined, null, "", "   ", "/test.docx"])(
	"approval and execution update the original for outputPath %j",
	(outputPath) => {
		expect(updatesOfficeSource({ path: "test.docx", outputPath })).toBe(
			true,
		);
	},
);

test.each(["copy.docx", "copy.pptx", "../test.docx", "/", ".", false])(
	"a separate or invalid outputPath %j never implies overwriting",
	(outputPath) => {
		expect(updatesOfficeSource({ path: "test.docx", outputPath })).toBe(
			false,
		);
	},
);

test("keep only the source format's target when the model fills every field", () => {
	const args = {
		sourceHash: "hash",
		outputPath: "",
		paragraphNumber: 1,
		quote: "test",
		slideNumber: 1,
		text: "test",
	};
	expect(officeCommentProposal({ ...args, path: "test.docx" })).toEqual([
		{ paragraphNumber: 1, quote: "test", text: "test" },
	]);
	expect(officeCommentProposal({ ...args, path: "deck.PPTX" })).toEqual([
		{ slideNumber: 1, text: "test" },
	]);
});

test("preserves old pending batches and rejects mixed or malformed calls", () => {
	const word = { paragraphNumber: 1, quote: "test", text: "test" };
	const comments = [word];
	expect(officeCommentProposal({ comments })).toEqual(comments);
	expect(officeCommentProposal({ ...word, comments })).toBeNull();
	expect(officeCommentProposal({ comments: word })).toBeNull();
	expect(officeCommentProposal({ comments: { items: comments } })).toBeNull();
	expect(officeCommentProposal({ comment: "test" })).toBeNull();
});
