import { describe, expect, it } from "vitest";
import { classifyMediaUrl } from "./media-policy";

const PNG = "data:image/png;base64,iVBORw0KGgo=";

describe("classifyMediaUrl", () => {
	it("loads an embedded image and a path on this site at once", () => {
		expect(classifyMediaUrl(PNG, "image")).toEqual({
			kind: "embedded",
			url: PNG,
		});
		expect(classifyMediaUrl("/Monolith/a.png", "image")).toEqual({
			kind: "local",
			url: "/Monolith/a.png",
		});
	});

	it("holds an https URL on another host until the reader asks", () => {
		expect(
			classifyMediaUrl("https://cdn.example.com/a.png?x=1", "image"),
		).toEqual({
			kind: "remote",
			url: "https://cdn.example.com/a.png?x=1",
			host: "cdn.example.com",
		});
		expect(
			classifyMediaUrl("https://cdn.example.com/a.mp4", "video").kind,
		).toBe("remote");
	});

	it("refuses everything else", () => {
		for (const url of [
			"http://example.com/a.png",
			"//evil.example/a.png",
			"https://user:pw@example.com/a.png",
			"javascript:alert(1)",
			"data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=",
			"data:text/html;base64,PGI+",
			"ftp://example.com/a",
			"",
			42,
			undefined,
		]) {
			expect(classifyMediaUrl(url, "image")).toEqual({ kind: "blocked" });
		}
	});

	it("does not embed video or audio", () => {
		expect(classifyMediaUrl("data:video/mp4;base64,AAAA", "video")).toEqual(
			{
				kind: "blocked",
			},
		);
		expect(classifyMediaUrl(PNG, "audio")).toEqual({ kind: "blocked" });
	});
});
