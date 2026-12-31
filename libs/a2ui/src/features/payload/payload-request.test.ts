import { describe, expect, it } from "vitest";
import { formRequest } from "../surface/surface.fixtures";
import { A2uiPayloadError } from "./payload-errors";
import { parseA2uiRequest } from "./payload-request";

const parse = (value: unknown) => parseA2uiRequest(JSON.stringify(value));

function withComponents(components: unknown[]) {
	return {
		title: "Test",
		messages: [
			{
				version: "1.0",
				createSurface: {
					surfaceId: "s",
					catalogId: "urn:semoss:a2ui:1",
					components,
				},
			},
		],
	};
}

describe("parseA2uiRequest", () => {
	it("accepts the form fixture", () => {
		expect(parse(formRequest).title).toBe("Choose the next task");
	});

	it("reads messages handed over as JSON text", () => {
		const request = parse({
			...formRequest,
			messages: JSON.stringify(formRequest.messages),
		});
		expect(request.messages).toHaveLength(1);
	});

	it("points at where messages text stops being JSON", () => {
		expect(() =>
			parse({ title: "T", messages: '[{"version": "1.0",' }),
		).toThrow(/messages is not valid JSON/);
	});

	it("rejects arguments that are not JSON", () => {
		expect(() => parseA2uiRequest("{nope")).toThrow(A2uiPayloadError);
	});

	it("rejects payloads over the size cap", () => {
		expect(() =>
			parse({ title: "T", messages: [], filler: "x".repeat(70_000) }),
		).toThrow("64 KiB");
	});

	it("rejects the retired collaboration catalog id", () => {
		const request = structuredClone(formRequest);
		request.messages[0].createSurface.catalogId =
			"urn:semoss:collaboration:a2ui:1";
		expect(() => parse(request)).toThrow(A2uiPayloadError);
	});

	it("gives a concise error for a bad component id", () => {
		expect(() =>
			parse(
				withComponents([{ id: "1 bad", component: "Text", text: "x" }]),
			),
		).toThrow("Each component requires a unique id");
	});

	it("rejects forbidden keys anywhere in the payload", () => {
		expect(() =>
			parse(
				withComponents([
					{
						id: "root",
						component: "Text",
						text: "x",
						functionCall: {},
					},
				]),
			),
		).toThrow(A2uiPayloadError);
	});

	it("allows validation calls but rejects every other function", () => {
		const check = (call: string) =>
			withComponents([
				{
					id: "root",
					component: "TextField",
					label: "Name",
					value: { "@path": "/name" },
					"@checks": [
						{
							condition: {
								"@call": call,
								args: { value: { "@path": "/name" } },
							},
							message: "Required",
						},
					],
				},
			]);
		expect(() => parse(check("required"))).not.toThrow();
		expect(() => parse(check("openUrl"))).toThrow(A2uiPayloadError);
	});

	it("allows the formatting functions in bindings", () => {
		const request = parse(
			withComponents([
				{
					id: "root",
					component: "Text",
					text: {
						"@call": "formatCurrency",
						args: { value: 1234.5, currency: "USD" },
					},
				},
			]),
		);
		expect(request.messages).toHaveLength(1);
	});

	const buttonWith = (action: unknown) =>
		withComponents([
			{ id: "root", component: "Column", children: ["go"] },
			{ id: "go", component: "Button", child: "go_text", action },
			{ id: "go_text", component: "Text", text: "Open" },
		]);

	it("allows a button to openUrl, and nothing else", () => {
		const open = (url: string) =>
			buttonWith({
				functionCall: { "@call": "openUrl", args: { url } },
			});
		expect(() => parse(open("https://example.com/docs"))).not.toThrow();
		expect(() => parse(open("mailto:a@example.com"))).not.toThrow();
		expect(() => parse(open("/Monolith/docs"))).not.toThrow();
		expect(() => parse(open("javascript:alert(1)"))).toThrow(
			A2uiPayloadError,
		);
		expect(() => parse(open("//evil.example"))).toThrow(A2uiPayloadError);
		expect(() =>
			parse(
				buttonWith({
					functionCall: {
						"@call": "formatString",
						args: { value: "x" },
					},
				}),
			),
		).toThrow(A2uiPayloadError);
	});

	it("rejects openUrl used as a binding", () => {
		expect(() =>
			parse(
				withComponents([
					{
						id: "root",
						component: "Text",
						text: {
							"@call": "openUrl",
							args: { url: "https://example.com" },
						},
					},
				]),
			),
		).toThrow("can only run from a button");
	});

	it("rejects a functionCall that is not a button action", () => {
		expect(() =>
			parse(
				withComponents([
					{
						id: "root",
						component: "Text",
						text: "x",
						functionCall: {
							"@call": "openUrl",
							args: { url: "https://example.com" },
						},
					},
				]),
			),
		).toThrow(A2uiPayloadError);
	});
});
