import { describe, expect, it } from "vitest";
import { DEFAULT_PLATFORM_THEME } from "@semoss/shared";
import {
	buildThemeEditorSchema,
	fromThemeEditorFormValues,
	toThemeEditorFormValues,
} from "./theme-editor-form-values";

const schema = buildThemeEditorSchema({
	nameRequired: "name",
	invalidJson: "json",
	invalidTemperature: "temperature",
	invalidLimit: "limit",
});

describe("theme editor form values", () => {
	it("round-trips a theme through the form", () => {
		const values = toThemeEditorFormValues("A", DEFAULT_PLATFORM_THEME);
		expect(fromThemeEditorFormValues(values)).toEqual(
			DEFAULT_PLATFORM_THEME,
		);
	});

	it("turns the typed text into theme values", () => {
		const values = toThemeEditorFormValues("A");
		const { chat } = values.playground;
		const theme = fromThemeEditorFormValues({
			...values,
			playground: {
				...values.playground,
				chat: {
					...chat,
					agentMode: "choice",
					defaults: {
						...chat.defaults,
						temperature: "0.4",
						mode: "agent",
					},
					toolAutoExecutionLimit: "3",
					allowedFileTypes: ".pdf, .docx,",
					gracefulErrors: '[{ "pattern": "429", "text": "Busy" }]',
				},
			},
		});
		expect(theme.playground.chat).toEqual(
			expect.objectContaining({
				agentMode: "choice",
				defaults: expect.objectContaining({
					temperature: 0.4,
					mode: "agent",
				}),
				toolAutoExecutionLimit: 3,
				allowedFileTypes: [".pdf", ".docx"],
				gracefulErrors: [{ pattern: "429", text: "Busy" }],
			}),
		);
	});

	it("leaves half-typed JSON at the default so the preview keeps working", () => {
		const values = toThemeEditorFormValues("A");
		const theme = fromThemeEditorFormValues({
			...values,
			playground: {
				...values.playground,
				navigation: { ...values.playground.navigation, tour: "{ nope" },
			},
		});
		expect(theme.playground.navigation.tour).toBeUndefined();
	});

	it("checks the name, JSON, temperature and limit", () => {
		const values = toThemeEditorFormValues(" ");
		const result = schema.safeParse({
			...values,
			playground: {
				...values.playground,
				navigation: { ...values.playground.navigation, tour: "{" },
				chat: {
					...values.playground.chat,
					defaults: {
						...values.playground.chat.defaults,
						temperature: "2",
					},
					toolAutoExecutionLimit: "1.5",
				},
			},
		});
		expect(
			result.error?.issues.map((issue) => issue.message).sort(),
		).toEqual(["json", "limit", "name", "temperature"]);
		expect(schema.safeParse(toThemeEditorFormValues("A")).success).toBe(
			true,
		);
	});
});
