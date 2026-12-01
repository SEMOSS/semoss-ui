// @vitest-environment jsdom
/// <reference types="node" />

import { beforeAll, describe, expect, it, vi } from "vitest";
import { DecompressionStream, ReadableStream } from "node:stream/web";
import { deflateRawSync } from "node:zlib";
import { listPptxTemplateShapes } from "./pptx-template-shapes";

// jsdom does not expose Node's streams, which a browser provides natively.
beforeAll(() => {
	vi.stubGlobal("DecompressionStream", DecompressionStream);
	vi.stubGlobal("ReadableStream", ReadableStream);
});

const NAMESPACES =
	'xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"';
const CHART = "http://schemas.openxmlformats.org/drawingml/2006/chart";
const TABLE = "http://schemas.openxmlformats.org/drawingml/2006/table";

const slide = (...shapes: string[]) =>
	`<p:sld ${NAMESPACES}><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/></p:nvGrpSpPr>${shapes.join("")}</p:spTree></p:cSld></p:sld>`;
const text = (name: string) =>
	`<p:sp><p:nvSpPr><p:cNvPr id="2" name="${name}"/></p:nvSpPr></p:sp>`;
const picture = (name: string) =>
	`<p:pic><p:nvPicPr><p:cNvPr id="3" name="${name}"/></p:nvPicPr></p:pic>`;
const frame = (name: string, uri: string) =>
	`<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="4" name="${name}"/></p:nvGraphicFramePr><a:graphic><a:graphicData uri="${uri}"/></a:graphic></p:graphicFrame>`;

/** A minimal zip: deflated entries, or stored ones when `stored` is set. */
function zip(files: Record<string, string>, stored = false): Uint8Array {
	const locals: Buffer[] = [];
	const centrals: Buffer[] = [];
	let offset = 0;
	for (const [name, content] of Object.entries(files)) {
		const raw = Buffer.from(content);
		const data = stored ? raw : deflateRawSync(raw);
		const method = stored ? 0 : 8;
		const nameBytes = Buffer.from(name);

		const local = Buffer.alloc(30);
		local.writeUInt32LE(0x04034b50, 0);
		local.writeUInt16LE(method, 8);
		local.writeUInt32LE(data.length, 18);
		local.writeUInt32LE(raw.length, 22);
		local.writeUInt16LE(nameBytes.length, 26);
		locals.push(Buffer.concat([local, nameBytes, data]));

		const central = Buffer.alloc(46);
		central.writeUInt32LE(0x02014b50, 0);
		central.writeUInt16LE(method, 10);
		central.writeUInt32LE(data.length, 20);
		central.writeUInt32LE(raw.length, 24);
		central.writeUInt16LE(nameBytes.length, 28);
		central.writeUInt32LE(offset, 42);
		centrals.push(Buffer.concat([central, nameBytes]));
		offset += locals.at(-1)?.length ?? 0;
	}
	const directory = Buffer.concat(centrals);
	const end = Buffer.alloc(22);
	end.writeUInt32LE(0x06054b50, 0);
	end.writeUInt16LE(centrals.length, 10);
	end.writeUInt32LE(directory.length, 12);
	end.writeUInt32LE(offset, 16);
	return new Uint8Array(Buffer.concat([...locals, directory, end]));
}

describe("listPptxTemplateShapes", () => {
	it("lists the top-level text, picture and chart shapes the backend can replace", async () => {
		const pptx = zip({
			"ppt/slides/slide1.xml": slide(
				text("title_text"),
				picture("company_logo"),
				frame("revenue_chart", CHART),
				frame("grid", TABLE),
				`<p:grpSp><p:nvGrpSpPr><p:cNvPr id="5" name="cluster"/></p:nvGrpSpPr>${text("nested")}</p:grpSp>`,
				'<p:cxnSp><p:nvCxnSpPr><p:cNvPr id="6" name="line"/></p:nvCxnSpPr></p:cxnSp>',
			),
		});

		expect(await listPptxTemplateShapes(pptx)).toEqual([
			{ shapeName: "title_text", type: "text" },
			{ shapeName: "company_logo", type: "image" },
			{ shapeName: "revenue_chart", type: "chart" },
		]);
	});

	it("reads only slides, in slide order, listing each name once", async () => {
		const pptx = zip({
			"ppt/slides/slide2.xml": slide(text("b"), text("a")),
			"ppt/slides/slide1.xml": slide(text("a"), picture("c")),
			"ppt/slideLayouts/slideLayout1.xml": slide(text("layout_only")),
			"ppt/media/image1.png": "not xml",
		});

		expect(
			(await listPptxTemplateShapes(pptx)).map((s) => s.shapeName),
		).toEqual(["a", "c", "b"]);
	});

	it("reads stored entries as well as deflated ones", async () => {
		const pptx = zip({ "ppt/slides/slide1.xml": slide(text("a")) }, true);

		expect(await listPptxTemplateShapes(pptx)).toEqual([
			{ shapeName: "a", type: "text" },
		]);
	});

	it("rejects bytes that are not a presentation", async () => {
		await expect(
			listPptxTemplateShapes(new TextEncoder().encode("just some text")),
		).rejects.toThrow("not a valid PowerPoint presentation");
	});
});
