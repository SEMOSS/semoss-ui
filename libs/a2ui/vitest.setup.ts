import { vi } from "vitest";
// The English copy is the contract the tests read, so a renamed key fails here.
import copy from "../i18n/src/resources/locales/en/shared/a2ui.json";

vi.mock("@semoss/i18n", () => ({
	useTranslation: () => ({
		i18n: { language: "en" },
		t: (key: keyof typeof copy, values?: Record<string, unknown>) =>
			String(copy[key] ?? key).replace(/{{(\w+)}}/g, (_, name: string) =>
				String(values?.[name] ?? ""),
			),
	}),
}));

// jsdom lacks these; Base UI and the calendar read them.
globalThis.ResizeObserver ??= class {
	observe() {}
	unobserve() {}
	disconnect() {}
};
Element.prototype.scrollIntoView ??= () => {};
