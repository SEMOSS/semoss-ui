import { describe, expect, it } from "vitest";
import { sanitizeCssColor, sanitizeImageSource } from "./sanitize";

describe("sanitizeCssColor", () => {
	it("keeps hex and colour-function values, trimmed", () => {
		expect(sanitizeCssColor(" #ff0000 ")).toBe("#ff0000");
		expect(sanitizeCssColor("rgb(0 0 0 / 0.5)")).toBe("rgb(0 0 0 / 0.5)");
	});

	it("drops anything that could carry more than a colour", () => {
		expect(sanitizeCssColor("red;}")).toBe("");
		expect(sanitizeCssColor("url(x)")).toBe("");
		expect(sanitizeCssColor("rgb(var(--x))")).toBe("");
		expect(sanitizeCssColor(1)).toBe("");
	});
});

describe("sanitizeImageSource", () => {
	it("keeps https URLs, server paths and base64 image data URIs", () => {
		expect(sanitizeImageSource("https://x.test/a.png")).toBe(
			"https://x.test/a.png",
		);
		expect(sanitizeImageSource("/img/a.png")).toBe("/img/a.png");
		const uri = "data:image/svg+xml;base64,PHN2Zz4=";
		expect(sanitizeImageSource(uri)).toBe(uri);
	});

	it("drops other schemes and anything that could end a url()", () => {
		expect(sanitizeImageSource("javascript:alert(1)")).toBe("");
		expect(sanitizeImageSource("//evil.test/a.png")).toBe("");
		expect(sanitizeImageSource('https://x.test/a.png")}body{')).toBe("");
		expect(sanitizeImageSource('data:image/png;base64,abc")}')).toBe("");
		expect(sanitizeImageSource("")).toBe("");
	});
});
