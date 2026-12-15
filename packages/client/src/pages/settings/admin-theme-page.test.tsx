import {
	fireEvent,
	render,
	screen,
	waitFor,
	within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { beforeEach, expect, test, vi } from "vitest";
import en from "../../../../../libs/i18n/src/resources/locales/en/client/themeEditor.json";
import { AdminThemePage } from "./admin-theme-page";

const mocks = vi.hoisted(() => ({
	getAdminThemes: vi.fn(),
	editAdminTheme: vi.fn(),
	createAdminTheme: vi.fn(),
	deleteAdminTheme: vi.fn(),
	deactivateAdminTheme: vi.fn(),
	loadConfig: vi.fn(),
	preview: vi.fn(),
}));

// the English copy, so the test reads the labels admins see; one `t`, as react-i18next keeps it
vi.mock("@semoss/i18n", () => {
	const t = (key: string, values: Record<string, string> = {}) => {
		const text = key
			.split(".")
			.reduce<unknown>(
				(node, part) => (node as Record<string, unknown>)?.[part],
				en,
			);
		return typeof text === "string"
			? text.replace(/\{\{(\w+)\}\}/g, (_, name) => values[name] ?? "")
			: key;
	};
	return { useTranslation: () => ({ t }) };
});
vi.mock("@semoss/shared", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/shared")>()),
	usePlatformThemePreview: () => mocks.preview,
}));
vi.mock("@semoss/sdk/react", async (importOriginal) => {
	const sdk = await importOriginal<typeof import("@semoss/sdk/react")>();
	return { ...sdk, Session: { config: { load: mocks.loadConfig } } };
});
vi.mock("@/hooks", () => ({ useSettings: () => ({ adminMode: true }) }));
vi.mock("@/api/theme", () => ({
	createAdminTheme: mocks.createAdminTheme,
	deactivateAdminTheme: mocks.deactivateAdminTheme,
	deleteAdminTheme: mocks.deleteAdminTheme,
	editAdminTheme: mocks.editAdminTheme,
	getAdminThemes: mocks.getAdminThemes,
	setActiveAdminTheme: vi.fn(),
}));

beforeEach(async () => {
	const { DEFAULT_PLATFORM_THEME } = await import("@semoss/shared");
	vi.clearAllMocks();
	Element.prototype.scrollIntoView = vi.fn();
	mocks.getAdminThemes.mockResolvedValue([
		{
			id: "theme-1",
			name: "Theme",
			isActive: true,
			theme: DEFAULT_PLATFORM_THEME,
			isCurrentShape: true,
		},
	]);
});

/** Open the page and wait for the active theme to load. */
const renderPage = async () => {
	render(
		<MemoryRouter>
			<AdminThemePage />
		</MemoryRouter>,
	);
	await screen.findByLabelText("Theme Name");
};

/** Pick an option of an open Base UI select; it picks on the full press, not a bare click. */
const pick = async (name: string) => {
	const option = await screen.findByRole("option", { name });
	fireEvent.pointerDown(option, { pointerType: "mouse" });
	fireEvent.mouseDown(option);
	fireEvent.pointerUp(option, { pointerType: "mouse" });
	fireEvent.mouseUp(option);
	fireEvent.click(option);
};

const save = () =>
	fireEvent.click(screen.getByRole("button", { name: "Save" }));

test("previews the client section live, and saving applies the theme without a reload", async () => {
	await renderPage();
	expect(screen.getByText("Active")).toBeInTheDocument();
	expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
	fireEvent.change(screen.getByRole("textbox", { name: "Name" }), {
		target: { value: "Acme" },
	});
	expect(screen.getByText("Unsaved changes")).toBeInTheDocument();

	await waitFor(() =>
		expect(mocks.preview).toHaveBeenLastCalledWith(
			expect.objectContaining({
				brand: expect.objectContaining({ name: "Acme" }),
			}),
		),
	);

	save();
	await waitFor(() => expect(mocks.loadConfig).toHaveBeenCalled());
	expect(mocks.editAdminTheme).toHaveBeenCalledWith(
		"theme-1",
		"Theme",
		expect.objectContaining({
			version: 2,
			client: expect.objectContaining({
				brand: expect.objectContaining({ name: "Acme" }),
			}),
		}),
		true,
	);
});

test("the top bar reads picker, New Theme, then Activate, Delete, Save", async () => {
	await renderPage();
	const names = screen
		.getAllByRole("button")
		.map((button) => button.textContent)
		.filter((name) =>
			["New Theme", "Activate", "Delete", "Save"].includes(name ?? ""),
		);
	expect(names).toEqual(["New Theme", "Activate", "Delete", "Save"]);
});

test("the section list jumps to a section", async () => {
	await renderPage();
	fireEvent.click(screen.getByRole("button", { name: "Help Menu" }));
	expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
	expect(
		vi.mocked(Element.prototype.scrollIntoView).mock.contexts[0],
	).toHaveAttribute("id", "theme-client-help");
});

test("help links save as a list", async () => {
	await renderPage();
	fireEvent.click(screen.getByRole("button", { name: "Add Link" }));
	fireEvent.change(screen.getByRole("textbox", { name: "Label" }), {
		target: { value: "Docs" },
	});
	fireEvent.change(screen.getByRole("textbox", { name: "URL" }), {
		target: { value: "https://docs.test" },
	});
	save();
	await waitFor(() => expect(mocks.editAdminTheme).toHaveBeenCalled());
	expect(mocks.editAdminTheme.mock.calls[0][2].client.help.links).toEqual([
		{ label: "Docs", url: "https://docs.test/", disabled: false },
	]);
});

test("the default temperature shows only while Temperature is on", async () => {
	await renderPage();
	fireEvent.click(screen.getByRole("tab", { name: "Playground" }));
	expect(screen.queryByLabelText("Default Temperature")).toBeNull();
	fireEvent.click(screen.getByRole("switch", { name: "Enable Temperature" }));
	expect(screen.getByLabelText("Default Temperature")).toBeInTheDocument();
});

test("agent mode saves as one choice", async () => {
	await renderPage();
	fireEvent.click(screen.getByRole("tab", { name: "Playground" }));
	fireEvent.click(screen.getByRole("combobox", { name: "Agent Mode" }));
	await pick("Users Choose");
	save();
	await waitFor(() => expect(mocks.editAdminTheme).toHaveBeenCalled());
	expect(
		mocks.editAdminTheme.mock.calls[0][2].playground.chat.agentMode,
	).toBe("choice");
});

test("invalid JSON shows in its field and blocks Save", async () => {
	await renderPage();
	fireEvent.click(screen.getByRole("tab", { name: "Playground" }));
	fireEvent.change(screen.getByRole("textbox", { name: "Tour" }), {
		target: { value: "{ nope" },
	});
	save();
	expect(
		await screen.findByText("Enter valid JSON, or leave it empty"),
	).toBeInTheDocument();
	expect(mocks.editAdminTheme).not.toHaveBeenCalled();
});

test("opens on No Theme when no theme is active, and previews the defaults", async () => {
	const { DEFAULT_PLATFORM_THEME } = await import("@semoss/shared");
	mocks.getAdminThemes.mockResolvedValue([
		{
			id: "theme-1",
			name: "Theme",
			isActive: false,
			theme: DEFAULT_PLATFORM_THEME,
			isCurrentShape: true,
			themeMap: "{}",
		},
	]);
	render(
		<MemoryRouter>
			<AdminThemePage />
		</MemoryRouter>,
	);

	expect(await screen.findByText(en.none.description)).toBeInTheDocument();
	expect(screen.queryByLabelText("Theme Name")).not.toBeInTheDocument();
	expect(
		screen.getByRole("button", { name: "Turn Off Active Theme" }),
	).toBeDisabled();
	expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
	expect(mocks.preview).toHaveBeenLastCalledWith(
		DEFAULT_PLATFORM_THEME.client,
	);
});

test("turning off the active theme does not rewrite it", async () => {
	await renderPage();
	mocks.deactivateAdminTheme.mockResolvedValue(undefined);
	fireEvent.click(screen.getByRole("combobox", { name: "Theme" }));
	await pick("No Theme");
	fireEvent.click(
		await screen.findByRole("button", { name: "Turn Off Active Theme" }),
	);

	await waitFor(() =>
		expect(mocks.deactivateAdminTheme).toHaveBeenCalledWith(
			expect.objectContaining({ id: "theme-1" }),
		),
	);
	await waitFor(() => expect(mocks.loadConfig).toHaveBeenCalled());
	expect(mocks.editAdminTheme).not.toHaveBeenCalled();
});

test("a new theme needs a name before Save creates it", async () => {
	await renderPage();
	fireEvent.click(screen.getByRole("button", { name: "New Theme" }));
	expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();

	expect(await screen.findByLabelText("Theme Name")).toHaveValue("");
	expect(screen.getByText("Unsaved changes")).toBeInTheDocument();
	save();
	expect(
		await screen.findByText("Enter a name for the theme"),
	).toBeInTheDocument();
	expect(mocks.createAdminTheme).not.toHaveBeenCalled();

	fireEvent.change(screen.getByLabelText("Theme Name"), {
		target: { value: "Fresh" },
	});
	save();
	await waitFor(() =>
		expect(mocks.createAdminTheme).toHaveBeenCalledWith(
			"Fresh",
			expect.objectContaining({ version: 2 }),
		),
	);
});

test("a failed save keeps the edits and shows the error", async () => {
	await renderPage();
	mocks.editAdminTheme.mockRejectedValue(new Error("Server down"));
	fireEvent.change(screen.getByRole("textbox", { name: "Name" }), {
		target: { value: "Acme" },
	});
	save();
	expect(await screen.findByText("Server down")).toBeInTheDocument();
	expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("Acme");
});

test("Delete asks first", async () => {
	await renderPage();
	mocks.deleteAdminTheme.mockResolvedValue(undefined);
	fireEvent.click(screen.getByRole("button", { name: "Delete" }));
	const dialog = await screen.findByRole("alertdialog");
	expect(mocks.deleteAdminTheme).not.toHaveBeenCalled();
	fireEvent.click(within(dialog).getByRole("button", { name: "Delete" }));
	await waitFor(() =>
		expect(mocks.deleteAdminTheme).toHaveBeenCalledWith("theme-1"),
	);
});
