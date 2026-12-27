// @vitest-environment jsdom
import createDOMPurify from "dompurify";
import { expect, it } from "vitest";
import { sanitizeHtml } from "./html";

it("removes script, event handlers and javascript links", () => {
	const html = sanitizeHtml(
		'<p onclick="steal()">Hi<script>steal()</script></p><img src="x" onerror="steal()"><a href="javascript:steal()">go</a>',
	);
	expect(html).not.toMatch(/script|onclick|onerror|javascript:/i);
	expect(html).toContain("<p>Hi</p>");
	expect(html).toContain("<a>go</a>");
});

it("keeps ordinary markup, links and inline styles", () => {
	const html =
		'<p style="color: red"><strong>Bold</strong> <a href="https://example.com">link</a></p>';
	expect(sanitizeHtml(html)).toBe(html);
});

it("gives empty text for anything but text", () => {
	expect(sanitizeHtml(undefined)).toBe("");
	expect(sanitizeHtml(42)).toBe("");
	expect(sanitizeHtml("")).toBe("");
});

it("applies the options of one call", () => {
	expect(
		sanitizeHtml("<b>Bold</b> text", {
			ALLOWED_TAGS: [],
			ALLOWED_ATTR: [],
		}),
	).toBe("Bold text");
});

it("ignores hooks added to the shared DOMPurify instance", () => {
	const shared = createDOMPurify;
	const strip = (node: Element) => node.removeAttribute("href");
	shared.addHook("afterSanitizeAttributes", strip);
	try {
		expect(sanitizeHtml('<a href="https://example.com">x</a>')).toContain(
			"href",
		);
	} finally {
		shared.removeHook("afterSanitizeAttributes", strip);
	}
});
