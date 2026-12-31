import { describe, expect, it } from "vitest";
import contactForm from "./spec-contact-form.fixture.json";
import { createA2uiProcessor } from "./surface-processor";

// The contact form is the example stream in the A2UI 1.0 protocol specification, kept as published.
function build(messages: unknown) {
	return createA2uiProcessor(
		JSON.stringify({ title: "Contact", messages }),
		() => {},
	);
}

describe("A2UI 1.0 specification example", () => {
	it("builds exactly as published, with the basic catalog's id", () => {
		const result = build(contactForm);
		expect(result.surface.componentsModel.size).toBeGreaterThan(20);
		// nested paths and a later updateDataModel behave as the data binding page says
		expect(result.surface.dataModel.get("/contact/email")).toBe(
			"john.doe@example.com",
		);
		expect(result.surface.dataModel.get("/contact/preference")).toEqual([
			"email",
		]);
		result.processor.dispose();
	});

	it("still takes our own catalog id", () => {
		const messages = JSON.parse(JSON.stringify(contactForm)) as Array<{
			createSurface?: { catalogId?: string };
		}>;
		if (messages[0].createSurface) {
			messages[0].createSurface.catalogId = "urn:semoss:a2ui:1";
		}
		build(messages).processor.dispose();
	});

	it("rejects any other catalog id", () => {
		const messages = JSON.parse(JSON.stringify(contactForm)) as Array<{
			createSurface?: { catalogId?: string };
		}>;
		if (messages[0].createSurface) {
			messages[0].createSurface.catalogId =
				"https://example.com/other.json";
		}
		expect(() => build(messages)).toThrow(/catalogId/);
	});
});
