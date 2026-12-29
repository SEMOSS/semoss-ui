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
	it("keeps http and https URLs, absolute and relative paths, and base64 image data URIs", () => {
		expect(sanitizeImageSource("https://x.test/a.png")).toBe(
			"https://x.test/a.png",
		);
		expect(sanitizeImageSource("http://x.test/a.png")).toBe(
			"http://x.test/a.png",
		);
		expect(sanitizeImageSource("/img/a.png")).toBe("/img/a.png");
		expect(sanitizeImageSource("assets/a.png")).toBe("assets/a.png");
		expect(sanitizeImageSource("../img/a.png?v=2")).toBe(
			"../img/a.png?v=2",
		);
		const uri = "data:image/svg+xml;base64,PHN2Zz4=";
		expect(sanitizeImageSource(uri)).toBe(uri);
	});

	it("drops other schemes and anything that could end a url()", () => {
		expect(sanitizeImageSource("javascript:alert(1)")).toBe("");
		expect(sanitizeImageSource("//evil.test/a.png")).toBe("");
		expect(sanitizeImageSource("ftp://x.test/a.png")).toBe("");
		expect(sanitizeImageSource("data:text/html,hi")).toBe("");
		expect(sanitizeImageSource('assets/a.png")}body{')).toBe("");
		expect(sanitizeImageSource("assets/a b.png")).toBe("");
		expect(sanitizeImageSource('http://x.test/a.png")}body{')).toBe("");
		expect(sanitizeImageSource('https://x.test/a.png")}body{')).toBe("");
		expect(sanitizeImageSource('data:image/png;base64,abc")}')).toBe("");
		expect(sanitizeImageSource("")).toBe("");
	});
});
