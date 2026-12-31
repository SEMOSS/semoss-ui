import { describe, expect, it } from "vitest";
import { prefillSubmittedValues } from "./payload-prefill";
import { parseA2uiRequest } from "./payload-request";

const request = parseA2uiRequest(
	JSON.stringify({
		title: "Form",
		messages: [
			{
				version: "1.0",
				createSurface: {
					surfaceId: "s",
					catalogId: "urn:semoss:a2ui:1",
					dataModel: { name: "" },
					components: [
						{
							id: "root",
							component: "Column",
							children: ["name", "go"],
						},
						{
							id: "name",
							component: "TextField",
							label: "Name",
							value: { "@path": "/name" },
						},
						{
							id: "go",
							component: "Button",
							label: "Send",
							action: {
								event: {
									name: "submit",
									context: { name: { "@path": "/name" } },
								},
							},
						},
					],
				},
			},
		],
	}),
);

describe("prefillSubmittedValues", () => {
	it("appends an update for each bound value that was sent", () => {
		const filled = prefillSubmittedValues(request, {
			name: "Ada",
			stray: 1,
		});
		expect(filled.messages.slice(request.messages.length)).toEqual([
			{
				version: "1.0",
				updateDataModel: {
					surfaceId: "s",
					path: "/name",
					value: "Ada",
				},
			},
		]);
	});

	it("writes a nested path and ignores a row-relative or unsafe one", () => {
		const nested = prefillSubmittedValues(
			{
				title: "Form",
				messages: [
					{
						version: "1.0",
						createSurface: {
							surfaceId: "s",
							catalogId: "urn:semoss:a2ui:1",
							components: [
								{
									id: "go",
									component: "Button",
									action: {
										event: {
											name: "submit",
											context: {
												email: {
													"@path": "/contact/email",
												},
												row: { "@path": "name" },
												bad: {
													"@path": "/__proto__/x",
												},
											},
										},
									},
								},
							],
						},
					},
				],
			},
			{ email: "a@b.co", row: "x", bad: "y" },
		);
		expect(nested.messages.slice(1)).toEqual([
			{
				version: "1.0",
				updateDataModel: {
					surfaceId: "s",
					path: "/contact/email",
					value: "a@b.co",
				},
			},
		]);
	});

	it("returns the request untouched when nothing matches", () => {
		expect(prefillSubmittedValues(request, { other: 1 })).toBe(request);
	});
});
