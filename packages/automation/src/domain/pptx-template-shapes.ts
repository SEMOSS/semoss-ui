/**
 * Lists the shapes of a .pptx template that a TemplatePPTX step can replace,
 * reading only the slide XML out of the file. The backend matches top-level slide
 * shapes by name, so that is all this lists.
 */

import type { TemplatePptxReplacement } from "./automation-workflow.types";

export interface PptxTemplateShape {
	shapeName: string;
	type: TemplatePptxReplacement["type"];
}

const EOCD_SIGNATURE = 0x06054b50;
const CENTRAL_ENTRY_SIGNATURE = 0x02014b50;
const LOCAL_ENTRY_SIGNATURE = 0x04034b50;
const SLIDE_ENTRY = /^ppt\/slides\/slide(\d+)\.xml$/;
const PRESENTATIONML =
	"http://schemas.openxmlformats.org/presentationml/2006/main";
const CHART_URI = "http://schemas.openxmlformats.org/drawingml/2006/chart";
const INVALID_FILE = "File is not a valid PowerPoint presentation.";

interface SlideEntry {
	number: number;
	method: number;
	compressedSize: number;
	localHeaderOffset: number;
}

async function inflateRaw(data: Uint8Array): Promise<Uint8Array> {
	if (typeof DecompressionStream === "undefined") {
		throw new Error("This browser cannot read PowerPoint files.");
	}
	const source = new ReadableStream<Uint8Array<ArrayBuffer>>({
		start(controller) {
			controller.enqueue(data.slice());
			controller.close();
		},
	});
	const inflated = source.pipeThrough(new DecompressionStream("deflate-raw"));
	return new Uint8Array(await new Response(inflated).arrayBuffer());
}

/** The slide entries of a zip, found through its central directory. */
function findSlideEntries(zip: Uint8Array, view: DataView): SlideEntry[] {
	let eocd = -1;
	const lowest = Math.max(0, zip.byteLength - 22 - 0xffff);
	for (let i = zip.byteLength - 22; i >= lowest; i--) {
		if (view.getUint32(i, true) === EOCD_SIGNATURE) {
			eocd = i;
			break;
		}
	}
	if (eocd < 0) throw new Error(INVALID_FILE);

	const entryCount = view.getUint16(eocd + 10, true);
	let offset = view.getUint32(eocd + 16, true);
	const decoder = new TextDecoder();
	const entries: SlideEntry[] = [];
	for (let i = 0; i < entryCount; i++) {
		if (view.getUint32(offset, true) !== CENTRAL_ENTRY_SIGNATURE) {
			throw new Error(INVALID_FILE);
		}
		const nameLength = view.getUint16(offset + 28, true);
		const extraLength = view.getUint16(offset + 30, true);
		const commentLength = view.getUint16(offset + 32, true);
		const name = decoder.decode(
			zip.subarray(offset + 46, offset + 46 + nameLength),
		);
		const slide = SLIDE_ENTRY.exec(name);
		if (slide) {
			entries.push({
				number: Number(slide[1]),
				method: view.getUint16(offset + 10, true),
				compressedSize: view.getUint32(offset + 20, true),
				localHeaderOffset: view.getUint32(offset + 42, true),
			});
		}
		offset += 46 + nameLength + extraLength + commentLength;
	}
	return entries;
}

async function readEntry(
	zip: Uint8Array,
	view: DataView,
	entry: SlideEntry,
): Promise<string> {
	const { localHeaderOffset: local, compressedSize } = entry;
	if (view.getUint32(local, true) !== LOCAL_ENTRY_SIGNATURE) {
		throw new Error(INVALID_FILE);
	}
	const start =
		local +
		30 +
		view.getUint16(local + 26, true) +
		view.getUint16(local + 28, true);
	const data = zip.subarray(start, start + compressedSize);
	if (data.byteLength !== compressedSize) throw new Error(INVALID_FILE);
	if (entry.method === 0) return new TextDecoder().decode(data);
	if (entry.method === 8)
		return new TextDecoder().decode(await inflateRaw(data));
	throw new Error(INVALID_FILE);
}

function shapeFromElement(element: Element): PptxTemplateShape | null {
	let type: PptxTemplateShape["type"];
	if (element.localName === "sp") {
		type = "text";
	} else if (element.localName === "pic") {
		type = "image";
	} else if (
		element.localName === "graphicFrame" &&
		Array.from(element.getElementsByTagNameNS("*", "graphicData")).some(
			(data) => data.getAttribute("uri") === CHART_URI,
		)
	) {
		type = "chart";
	} else {
		return null;
	}
	const shapeName = element
		.getElementsByTagNameNS(PRESENTATIONML, "cNvPr")[0]
		?.getAttribute("name");
	return shapeName ? { shapeName, type } : null;
}

/** The replaceable top-level shapes of one slide's XML. */
export function listSlideShapes(xml: string): PptxTemplateShape[] {
	const doc = new DOMParser().parseFromString(xml, "application/xml");
	if (doc.getElementsByTagName("parsererror").length > 0) {
		throw new Error(INVALID_FILE);
	}
	const shapeTree = doc.getElementsByTagNameNS(PRESENTATIONML, "spTree")[0];
	return Array.from(shapeTree?.children ?? []).flatMap((element) => {
		const shape = shapeFromElement(element);
		return shape ? [shape] : [];
	});
}

/**
 * The shapes a template can replace, one per name, in slide order. Only the slide
 * entries are inflated, so images and other media are never decompressed.
 *
 * @param pptx - The bytes of a .pptx file.
 * @throws When the bytes are not a readable presentation.
 */
export async function listPptxTemplateShapes(
	pptx: Uint8Array,
): Promise<PptxTemplateShape[]> {
	const view = new DataView(pptx.buffer, pptx.byteOffset, pptx.byteLength);
	let entries: SlideEntry[];
	try {
		entries = findSlideEntries(pptx, view).sort(
			(a, b) => a.number - b.number,
		);
	} catch (error) {
		throw error instanceof RangeError ? new Error(INVALID_FILE) : error;
	}
	const shapes = new Map<string, PptxTemplateShape>();
	for (const entry of entries) {
		const xml = await readEntry(pptx, view, entry).catch(
			(error: unknown) => {
				throw error instanceof RangeError
					? new Error(INVALID_FILE)
					: error;
			},
		);
		for (const shape of listSlideShapes(xml)) {
			if (!shapes.has(shape.shapeName))
				shapes.set(shape.shapeName, shape);
		}
	}
	return [...shapes.values()];
}
