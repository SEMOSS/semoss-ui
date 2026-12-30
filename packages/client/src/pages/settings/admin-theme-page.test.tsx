import {
	fireEvent,
	render,
	screen,
	waitFor,
	within,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { beforeEach, expect, test, vi } from "vitest";
import adminTheme from "../../../../../libs/i18n/src/resources/locales/en/client/adminTheme.json";
import en from "../../../../../libs/i18n/src/resources/locales/en/client/themeEditor.json";
import mcp from "../../../../../libs/i18n/src/resources/locales/en/shared/mcp.json";
import { AdminThemeEditPage } from "./admin-theme-edit-page";
import { AdminThemePage } from "./admin-theme-page";

const mocks = vi.hoisted(() => ({
	getAdminThemes: vi.fn(),
	editAdminTheme: vi.fn(),
	createAdminTheme: vi.fn(),
	deleteAdminTheme: vi.fn(),
	deactivateAdminThemes: vi.fn(),
	loadConfig: vi.fn(),
	setActiveAdminTheme: vi.fn(),
	downloadBlob: vi.fn(),
	catalogQuery: vi.fn(),
	readSelected: vi.fn(),
}));

/** The catalog the Digital Twin's app picker lists; the SYSTEM app is left out. */
const apps = [
	{ project_id: "billing", project_name: "Billing", tag: "MCP" },
	{
		project_id: "trips",
		project_name: "Trips",
		project_display_name: "Travel desk",
		tag: ["MCP", "Finance"],
	},
	{ project_id: "pixabay", project_name: "Pixabay", tag: ["SYSTEM", "MCP"] },
];

// the English copy, so the test reads the labels admins see; one `t` per namespace, as
// react-i18next keeps it, and a `ns:` prefix reads another namespace
vi.mock("@semoss/i18n", () => {
	const copy: Record<string, unknown> = { themeEditor: en, adminTheme, mcp };
	const ts = new Map<string, (key: string, values?: object) => string>();
	const translator = (ns: string) => {
		const cached = ts.get(ns);
		if (cached) return cached;
		const t = (key: string, values: Record<string, string> = {}) => {
			const [space, path] = key.includes(":")
				? key.split(":")
				: [ns, key];
			const text = path
				.split(".")
				.reduce<unknown>(
					(node, part) => (node as Record<string, unknown>)?.[part],
					copy[space],
				);
			return typeof text === "string"
				? text.replace(
						/\{\{(\w+)\}\}/g,
						(_, name) => values[name] ?? "",
					)
				: key;
		};
		ts.set(ns, t);
		return t;
	};
	return {
		useTranslation: (ns = "themeEditor") => ({ t: translator(ns) }),
	};
});
vi.mock("@semoss/sdk/react", async (importOriginal) => {
	const sdk = await importOriginal<typeof import("@semoss/sdk/react")>();
	return {
		...sdk,
		Session: { config: { load: mocks.loadConfig } },
		useSessionPixel: (query: string) => mocks.readSelected(query),
		useSessionIteratorPixel: (
			query: (limit: number, offset: number) => string,
			_count: unknown,
			map: (data: typeof apps) => unknown[],
		) => {
			mocks.catalogQuery(query(15, 0));
			return {
				data: map(apps),
				isLoading: false,
				isError: false,
				hasMore: false,
				next: () => {},
				reset: () => {},
			};
		},
	};
});
vi.mock("@/hooks", () => ({ useSettings: () => ({ adminMode: true }) }));
// the navbar is not mounted here, so its portal draws in place
vi.mock("@/components/shared/navbar-left", () => ({
	NavbarLeft: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("@semoss/utility/browser", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/utility/browser")>()),
	downloadBlob: mocks.downloadBlob,
}));
// Monaco needs a real browser; a textarea stands in for it
vi.mock("@semoss/ui/code-editor", () => ({
	CodeEditor: ({
		code,
		disabled,
		onChange,
	}: {
		code: string;
		disabled?: boolean;
		onChange: (value: string) => void;
	}) => (
		<textarea
			aria-label="Theme JSON"
			value={code}
			readOnly={disabled}
			onChange={(event) => onChange(event.target.value)}
		/>
	),
}));
vi.mock("@/api/theme", () => ({
	createAdminTheme: mocks.createAdminTheme,
	deactivateAdminThemes: mocks.deactivateAdminThemes,
	deleteAdminTheme: mocks.deleteAdminTheme,
	editAdminTheme: mocks.editAdminTheme,
	getAdminThemes: mocks.getAdminThemes,
	setActiveAdminTheme: mocks.setActiveAdminTheme,
}));

beforeEach(async () => {
	const { DEFAULT_PLATFORM_THEME } = await import("@semoss/shared");
	vi.clearAllMocks();
	Element.prototype.scrollIntoView = vi.fn();
	// jsdom has no ResizeObserver; the mocks only need it to exist
	vi.stubGlobal(
		"ResizeObserver",
		class {
			observe() {}
			disconnect() {}
		},
	);
	mocks.readSelected.mockReturnValue({ status: "INITIAL" });
	mocks.getAdminThemes.mockResolvedValue([
		{
			id: "theme-1",
			name: "Theme",
			isActive: true,
			theme: DEFAULT_PLATFORM_THEME,
		},
	]);
});

/** Shows the current path, so a test can read the address. */
const Address = () => (
	<output aria-label="Address">{useLocation().pathname}</output>
);

/** Open the theme pages at an address: the gallery, or one theme's page. */
const renderAt = (path: string) =>
	render(
		<MemoryRouter initialEntries={[path]}>
			<Routes>
				<Route
					path="/settings/admin-theme"
					element={<AdminThemePage />}
				/>
				<Route
					path="/settings/admin-theme/:id"
					element={<AdminThemeEditPage />}
				/>
			</Routes>
			<Address />
		</MemoryRouter>,
	);

/** Open the page on the gallery. */
const renderGallery = () => renderAt("/settings/admin-theme");

/** Open the page and open the saved theme in the editor from its tile. */
const renderPage = async () => {
	renderGallery();
	fireEvent.click(await screen.findByRole("button", { name: "Edit" }));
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

test("edits show on the mock alone, and saving applies the theme", async () => {
	await renderPage();
	const htmlClass = document.documentElement.className;
	expect(screen.getByText("Active")).toBeInTheDocument();
	// disabled buttons stay hoverable so their tooltips show, so they are aria-disabled
	expect(screen.getByRole("button", { name: "Save" })).toHaveAttribute(
		"aria-disabled",
		"true",
	);
	fireEvent.change(screen.getByRole("textbox", { name: "Name" }), {
		target: { value: "Acme" },
	});
	expect(screen.getByText("Unsaved changes")).toBeInTheDocument();
	expect(
		document.querySelector('[data-slot="theme-editor-mock"]'),
	).toHaveTextContent("Acme");
	expect(
		document.querySelector('style[data-slot="platform-theme"]'),
	).toBeNull();
	expect(document.documentElement.className).toBe(htmlClass);

	save();
	await waitFor(() => expect(mocks.loadConfig).toHaveBeenCalled());
	expect(mocks.editAdminTheme).toHaveBeenCalledWith(
		"theme-1",
		"Theme",
		expect.objectContaining({
			version: 3,
			client: expect.objectContaining({
				brand: expect.objectContaining({ name: "Acme" }),
			}),
		}),
		true,
	);
});

test("the JSON tab edits the whole theme and feeds a theme back into the form", async () => {
	mocks.editAdminTheme.mockResolvedValue(true);
	await renderPage();
	fireEvent.click(screen.getByRole("tab", { name: "JSON" }));
	const editor = screen.getByRole("textbox", { name: "Theme JSON" });
	const theme = JSON.parse((editor as HTMLTextAreaElement).value);
	expect(theme.version).toBe(3);

	theme.playground.brand.name = "Acme Chat";
	fireEvent.change(editor, { target: { value: JSON.stringify(theme) } });
	// back on a form tab, Save sends the form, which now holds the edit
	fireEvent.click(screen.getByRole("tab", { name: "Playground" }));
	save();
	await waitFor(() =>
		expect(mocks.editAdminTheme).toHaveBeenCalledWith(
			"theme-1",
			"Theme",
			expect.objectContaining({
				playground: expect.objectContaining({
					brand: expect.objectContaining({ name: "Acme Chat" }),
				}),
			}),
			true,
		),
	);
});

test("the JSON tab saves its text exactly as written, checked or not", async () => {
	mocks.editAdminTheme.mockResolvedValue(true);
	await renderPage();
	fireEvent.click(screen.getByRole("tab", { name: "JSON" }));
	const editor = screen.getByRole("textbox", { name: "Theme JSON" });
	fireEvent.change(editor, { target: { value: "{ nope" } });
	save();
	await waitFor(() =>
		expect(mocks.editAdminTheme).toHaveBeenCalledWith(
			"theme-1",
			"Theme",
			"{ nope",
			true,
		),
	);
});

test("the top bar is icons: Activate, Delete, Save", async () => {
	await renderPage();
	const names = screen
		.getAllByRole("button")
		.map((button) => button.getAttribute("aria-label"))
		.filter((name) => ["Activate", "Delete", "Save"].includes(name ?? ""));
	expect(names).toEqual(["Activate", "Delete", "Save"]);
	expect(screen.queryByRole("button", { name: "Back" })).toBeNull();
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
		{ label: "Docs", url: "https://docs.test", disabled: false },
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
	await pick("Follows the Agent");
	save();
	await waitFor(() => expect(mocks.editAdminTheme).toHaveBeenCalled());
	expect(
		mocks.editAdminTheme.mock.calls[0][2].playground.chat.agentMode,
	).toBe("followsAgent");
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

test("Save is an icon alone, filled once there is something to save", async () => {
	await renderPage();
	const save = screen.getByRole("button", { name: "Save" });
	expect(save).toHaveTextContent("");
	expect(save.querySelectorAll("svg")).toHaveLength(1);
	expect(save).toHaveAttribute("data-variant", "ghost");
	fireEvent.change(screen.getByRole("textbox", { name: "Name" }), {
		target: { value: "Acme" },
	});
	expect(save).toHaveAttribute("data-variant", "default");
});

test("a disabled icon still shows its tooltip", async () => {
	await renderPage();
	const save = screen.getByRole("button", { name: "Save" });
	fireEvent.mouseEnter(save);
	fireEvent.pointerEnter(save, { pointerType: "mouse" });
	fireEvent.mouseMove(save);
	expect(await screen.findByRole("tooltip")).toHaveTextContent("Save");
});

test("a theme's page opens it in the editor", async () => {
	renderAt("/settings/admin-theme/theme-1");
	expect(await screen.findByLabelText("Theme Name")).toHaveValue("Theme");
});

test("a page for a missing theme goes to the gallery", async () => {
	renderAt("/settings/admin-theme/gone");
	expect(
		await screen.findByRole("button", { name: "Default" }),
	).toBeInTheDocument();
	expect(screen.getByLabelText("Address")).toHaveTextContent(
		"/settings/admin-theme",
	);
});

test("Edit opens the theme's page, named in the breadcrumb, whose link returns to the gallery", async () => {
	renderGallery();
	fireEvent.click(await screen.findByRole("button", { name: "Edit" }));
	await screen.findByLabelText("Theme Name");
	expect(screen.getByLabelText("Address")).toHaveTextContent(
		"/settings/admin-theme/theme-1",
	);
	const breadcrumb = screen.getByRole("navigation", { name: "breadcrumb" });
	expect(breadcrumb).toHaveTextContent("Settings");
	expect(breadcrumb.querySelector('[aria-current="page"]')).toHaveTextContent(
		/^Theme$/,
	);
	expect(
		within(breadcrumb).getByRole("link", { name: "Settings" }),
	).toHaveAttribute("href", "/settings");
	fireEvent.click(
		within(breadcrumb).getByRole("link", { name: "Admin Theme" }),
	);
	expect(
		await screen.findByRole("button", { name: "Default" }),
	).toBeInTheDocument();
	expect(screen.getByLabelText("Address")).toHaveTextContent(
		/^\/settings\/admin-theme$/,
	);
});

test("the gallery shows Default, each theme, New and Import", async () => {
	renderGallery();
	expect(
		await screen.findByRole("button", { name: "Default" }),
	).toBeInTheDocument();
	expect(screen.getByRole("button", { name: "Theme" })).toBeInTheDocument();
	// only Default cannot be edited
	expect(screen.getAllByText("Read-Only")).toHaveLength(1);
	expect(
		screen.getByRole("button", { name: "New Theme" }),
	).toBeInTheDocument();
	expect(screen.getByRole("button", { name: "Import" })).toBeInTheDocument();
	expect(screen.queryByLabelText("Theme Name")).toBeNull();
});

test("View on Default shows every default value with nothing to change or save", async () => {
	const { PLATFORM_THEME_TOKENS } = await import("@semoss/shared");
	renderGallery();
	fireEvent.click(await screen.findByRole("button", { name: "View" }));
	expect(await screen.findByLabelText("Theme Name")).toHaveValue("Default");
	expect(screen.getByLabelText("Address")).toHaveTextContent(
		"/settings/admin-theme/built-in",
	);
	expect(screen.getByText("Read-Only")).toBeInTheDocument();
	expect(screen.getByRole("note")).toHaveTextContent(
		"while no theme is active",
	);
	for (const action of ["Save", "Delete", "Add Link", "Reset"]) {
		expect(screen.queryByRole("button", { name: action })).toBeNull();
	}
	expect(screen.getByRole("textbox", { name: "Name" })).toHaveAttribute(
		"readonly",
	);
	// every color is listed with its value, although the defaults override none
	const [color] = PLATFORM_THEME_TOKENS;
	expect(
		screen.getByRole("row", {
			name: `--${color.name} ${color.light} ${color.dark}`,
		}),
	).toBeInTheDocument();

	fireEvent.click(screen.getByRole("tab", { name: "Playground" }));
	const agentMode = screen.getByRole("combobox", { name: "Agent Mode" });
	expect(agentMode).toHaveTextContent("Users Choose");
	expect(agentMode).toHaveAttribute("aria-readonly", "true");

	fireEvent.click(screen.getByRole("tab", { name: "JSON" }));
	expect(screen.getByLabelText("Theme JSON")).toHaveAttribute("readonly");
	expect(mocks.editAdminTheme).not.toHaveBeenCalled();
});

test("the defaults' page says whether they are active and can turn the active theme off", async () => {
	mocks.deactivateAdminThemes.mockResolvedValue(undefined);
	renderAt("/settings/admin-theme/built-in");
	const activate = await screen.findByRole("button", { name: "Activate" });
	expect(screen.queryByText("Active")).toBeNull();
	mocks.getAdminThemes.mockResolvedValue([]);
	fireEvent.click(activate);
	await waitFor(() => expect(mocks.deactivateAdminThemes).toHaveBeenCalled());
	expect(await screen.findByText("Active")).toBeInTheDocument();
});

test("without the list of themes the defaults are not called active, and can still be activated", async () => {
	mocks.getAdminThemes.mockRejectedValue(new Error("Server down"));
	mocks.deactivateAdminThemes.mockResolvedValue(undefined);
	const { unmount } = renderGallery();
	expect(
		await screen.findByRole("button", { name: "Default" }),
	).toHaveAttribute("aria-pressed", "false");
	expect(screen.queryByText("Active")).toBeNull();
	unmount();

	renderAt("/settings/admin-theme/built-in");
	const activate = await screen.findByRole("button", { name: "Activate" });
	expect(screen.queryByText("Active")).toBeNull();
	mocks.getAdminThemes.mockResolvedValue([]);
	fireEvent.click(activate);
	expect(await screen.findByText("Active")).toBeInTheDocument();
	expect(mocks.deactivateAdminThemes).toHaveBeenCalledOnce();
});

test("clicking Default turns the active theme off, once confirmed", async () => {
	renderGallery();
	mocks.deactivateAdminThemes.mockResolvedValue(undefined);
	fireEvent.click(await screen.findByRole("button", { name: "Default" }));
	const dialog = await screen.findByRole("alertdialog");
	expect(dialog).toHaveTextContent("Activate Theme?");
	fireEvent.click(within(dialog).getByRole("button", { name: "Activate" }));
	await waitFor(() => expect(mocks.deactivateAdminThemes).toHaveBeenCalled());
	await waitFor(() => expect(mocks.loadConfig).toHaveBeenCalled());
	expect(mocks.editAdminTheme).not.toHaveBeenCalled();
});

test("clicking a theme's tile activates it once confirmed, and the active tile does nothing", async () => {
	const { DEFAULT_PLATFORM_THEME } = await import("@semoss/shared");
	mocks.getAdminThemes.mockResolvedValue([
		{
			id: "theme-1",
			name: "Theme",
			isActive: true,
			theme: DEFAULT_PLATFORM_THEME,
		},
		{
			id: "theme-2",
			name: "Other",
			isActive: false,
			theme: DEFAULT_PLATFORM_THEME,
		},
	]);
	mocks.setActiveAdminTheme.mockResolvedValue(undefined);
	renderGallery();
	fireEvent.click(await screen.findByRole("button", { name: "Theme" }));
	expect(mocks.setActiveAdminTheme).not.toHaveBeenCalled();
	fireEvent.click(screen.getByRole("button", { name: "Other" }));
	fireEvent.click(
		within(await screen.findByRole("alertdialog")).getByRole("button", {
			name: "Cancel",
		}),
	);
	await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
	expect(mocks.setActiveAdminTheme).not.toHaveBeenCalled();
	fireEvent.click(screen.getByRole("button", { name: "Other" }));
	const dialog = await screen.findByRole("alertdialog");
	expect(dialog).toHaveTextContent("Everyone will see Other");
	fireEvent.click(within(dialog).getByRole("button", { name: "Activate" }));
	await waitFor(() =>
		expect(mocks.setActiveAdminTheme).toHaveBeenCalledWith("theme-2"),
	);
	expect(screen.queryByLabelText("Theme Name")).toBeNull();
});

test("Export downloads the theme as JSON that Import reads back", async () => {
	const { isPlatformTheme } = await import("@semoss/shared");
	renderGallery();
	fireEvent.click(await screen.findByRole("button", { name: "Export" }));
	expect(mocks.downloadBlob).toHaveBeenCalledWith(
		expect.any(Blob),
		"Theme.json",
	);
	const [blob] = mocks.downloadBlob.mock.calls[0] as [Blob, string];
	expect(isPlatformTheme(JSON.parse(await blob.text()))).toBe(true);
});

test("Expand shows a theme in a full-window preview", async () => {
	renderGallery();
	const [, expand] = await screen.findAllByRole("button", { name: "Expand" });
	fireEvent.click(expand);
	const dialog = await screen.findByRole("dialog");
	expect(within(dialog).getByText("Theme")).toBeInTheDocument();
	expect(
		within(dialog).getByRole("button", { name: "Playground" }),
	).toBeInTheDocument();
});

test("Copy saves an inactive copy under a free name and opens it", async () => {
	const { DEFAULT_PLATFORM_THEME } = await import("@semoss/shared");
	renderGallery();
	mocks.createAdminTheme.mockResolvedValue(undefined);
	fireEvent.click(await screen.findByRole("button", { name: "Copy" }));
	mocks.getAdminThemes.mockResolvedValue([
		{
			id: "theme-1",
			name: "Theme",
			isActive: true,
			theme: DEFAULT_PLATFORM_THEME,
		},
		{
			id: "theme-2",
			name: "Theme Copy",
			isActive: false,
			theme: DEFAULT_PLATFORM_THEME,
		},
	]);
	await waitFor(() =>
		expect(mocks.createAdminTheme).toHaveBeenCalledWith(
			"Theme Copy",
			DEFAULT_PLATFORM_THEME,
		),
	);
	expect(await screen.findByLabelText("Theme Name")).toHaveValue(
		"Theme Copy",
	);
});

test("New Theme saves a blank theme", async () => {
	renderGallery();
	mocks.createAdminTheme.mockResolvedValue(undefined);
	fireEvent.click(await screen.findByRole("button", { name: "New Theme" }));
	await waitFor(() =>
		expect(mocks.createAdminTheme).toHaveBeenCalledWith(
			"Untitled Theme",
			expect.objectContaining({ version: 3 }),
		),
	);
});

test("Import refuses a file that is not a theme and saves one that is", async () => {
	renderGallery();
	mocks.createAdminTheme.mockResolvedValue(undefined);
	fireEvent.click(await screen.findByRole("button", { name: "Import" }));
	const dialog = await screen.findByRole("dialog");
	const input = dialog.querySelector(
		'input[type="file"]',
	) as HTMLInputElement;

	fireEvent.change(input, {
		target: {
			files: [
				new File(["{ nope"], "broken.json", {
					type: "application/json",
				}),
			],
		},
	});
	expect(
		await within(dialog).findByText(en.import.invalid),
	).toBeInTheDocument();
	expect(mocks.createAdminTheme).not.toHaveBeenCalled();

	fireEvent.change(input, {
		target: {
			files: [
				new File(['{"version":3}'], "acme.json", {
					type: "application/json",
				}),
			],
		},
	});
	await waitFor(() =>
		expect(mocks.createAdminTheme).toHaveBeenCalledWith(
			"acme",
			expect.objectContaining({ version: 3 }),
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

test("New Theme never reuses a saved theme's name", async () => {
	const { DEFAULT_PLATFORM_THEME } = await import("@semoss/shared");
	mocks.getAdminThemes.mockResolvedValue([
		{
			id: "theme-0",
			name: "Untitled Theme",
			isActive: false,
			theme: DEFAULT_PLATFORM_THEME,
		},
	]);
	mocks.createAdminTheme.mockResolvedValue(undefined);
	renderGallery();
	fireEvent.click(await screen.findByRole("button", { name: "New Theme" }));
	await waitFor(() =>
		expect(mocks.createAdminTheme).toHaveBeenCalledWith(
			"Untitled Theme 2",
			expect.objectContaining({ version: 3 }),
		),
	);
});

/** Open the saved theme, with these Digital Twin apps, on the Collaboration tab. */
const renderDigitalTwin = async (digitalTwinMcpAppIds: string[]) => {
	const { DEFAULT_PLATFORM_THEME } = await import("@semoss/shared");
	mocks.getAdminThemes.mockResolvedValue([
		{
			id: "theme-1",
			name: "Theme",
			isActive: true,
			theme: {
				...DEFAULT_PLATFORM_THEME,
				collaboration: {
					...DEFAULT_PLATFORM_THEME.collaboration,
					digitalTwinMcpAppIds,
				},
			},
		},
	]);
	await renderPage();
	fireEvent.click(screen.getByRole("tab", { name: "Collaboration" }));
};

test("picks MCP apps, removes unavailable IDs, and saves only IDs", async () => {
	mocks.readSelected.mockReturnValue({ status: "SUCCESS", data: apps });
	mocks.editAdminTheme.mockResolvedValue(true);
	await renderDigitalTwin(["billing", "deleted"]);
	expect(await screen.findByText("Unavailable app")).toBeVisible();
	expect(screen.getByText("Billing")).toBeVisible();
	expect(mocks.readSelected).toHaveBeenCalledWith(
		expect.stringContaining('project=["billing","deleted"]'),
	);
	fireEvent.click(screen.getByRole("button", { name: "Remove deleted" }));
	fireEvent.click(screen.getByRole("combobox", { name: "Default MCP Apps" }));
	expect(await screen.findByText("Travel desk")).toBeVisible();
	expect(screen.queryByText("Pixabay")).not.toBeInTheDocument();
	expect(mocks.catalogQuery).toHaveBeenCalledWith(
		expect.stringContaining(
			'AdminMyProjects(projectType=["CODE","BLOCKS"], metaFilters=[{"tag":["MCP"]}]',
		),
	);
	fireEvent.click(screen.getByText("Travel desk"));
	fireEvent.keyDown(screen.getByPlaceholderText("Search"), {
		key: "Escape",
	});
	expect(
		await screen.findByRole("button", { name: "Remove Travel desk" }),
	).toBeEnabled();
	save();
	await waitFor(() => expect(mocks.editAdminTheme).toHaveBeenCalled());
	expect(
		mocks.editAdminTheme.mock.calls[0][2].collaboration
			.digitalTwinMcpAppIds,
	).toEqual(["billing", "trips"]);
});

test("keeps selected IDs removable when the catalog fails and can clear all defaults", async () => {
	const refresh = vi.fn();
	mocks.readSelected.mockReturnValue({ status: "ERROR", refresh });
	mocks.editAdminTheme.mockResolvedValue(true);
	await renderDigitalTwin(["billing", "deleted"]);
	expect(await screen.findByRole("alert")).toHaveTextContent(
		"Unable to load the catalog.",
	);
	fireEvent.click(screen.getByRole("button", { name: "Try again" }));
	expect(refresh).toHaveBeenCalledOnce();
	fireEvent.click(screen.getByRole("button", { name: "Remove deleted" }));
	fireEvent.click(screen.getByRole("button", { name: "Remove billing" }));
	expect(mocks.readSelected).toHaveBeenLastCalledWith("");
	save();
	await waitFor(() => expect(mocks.editAdminTheme).toHaveBeenCalled());
	expect(
		mocks.editAdminTheme.mock.calls[0][2].collaboration
			.digitalTwinMcpAppIds,
	).toEqual([]);
});
