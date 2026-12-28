import { describe, expect, it } from "vitest";
import {
	countInlineImages,
	getImageMimeType,
	hasInlineImage,
	isImageDataUri,
	splitInlineImages,
} from "./image";

describe("file utilities", () => {
	it("maps image extensions to MIME types", () => {
		expect(getImageMimeType(".JPG")).toBe("image/jpeg");
		expect(getImageMimeType("unknown")).toBe("image/png");
	});

	it("detects and splits inline images", () => {
		const output = 'before <img src="data:image/png;base64,abc"> after';

		expect(hasInlineImage(output)).toBe(true);
		expect(countInlineImages(output)).toBe(1);
		expect(splitInlineImages(output)).toEqual([
			{ kind: "text", value: "before " },
			{ kind: "image", mime: "image/png", data: "abc" },
			{ kind: "text", value: " after" },
		]);
	});
});

describe("isImageDataUri", () => {
	it("accepts base64 SVG, PNG, JPEG and WebP data URIs", () => {
		for (const type of ["svg+xml", "png", "jpeg", "webp"]) {
			expect(isImageDataUri(`data:image/${type};base64,PHN2Zz4=`)).toBe(
				true,
			);
		}
	});

	it("rejects anything that could end the url() or is not a safe image", () => {
		expect(isImageDataUri('data:image/png;base64,abc");}body{x:y')).toBe(
			false,
		);
		expect(isImageDataUri("data:image/png;base64,abc def")).toBe(false);
		expect(isImageDataUri("data:image/svg+xml,<svg/>")).toBe(false);
		expect(isImageDataUri("data:text/html;base64,PGI+")).toBe(false);
		expect(isImageDataUri("data:image/gif;base64,R0lG")).toBe(false);
		expect(isImageDataUri("data:image/png;base64,")).toBe(false);
		expect(isImageDataUri("https://example.com/a.png")).toBe(false);
		expect(isImageDataUri(42)).toBe(false);
	});
});
