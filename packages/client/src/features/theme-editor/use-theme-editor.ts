import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { useTranslation } from "@semoss/i18n";
import { Session } from "@semoss/sdk/react";
import { DEFAULT_PLATFORM_THEME, type PlatformThemeMap } from "@semoss/shared";
import { toast } from "@semoss/ui/toast";
import { downloadBlob } from "@semoss/utility/browser";
import { getErrorMessage } from "@semoss/utility/error";
import { sanitizeFileNameStem } from "@semoss/utility/file";
import {
	type AdminTheme,
	createAdminTheme,
	deactivateAdminThemes,
	deleteAdminTheme,
	editAdminTheme,
	getAdminThemes,
	setActiveAdminTheme,
} from "@/api/theme";
import { getUniqueThemeName } from "./theme-editor-model";

/** The gallery's address; each theme opens at its own page under it. */
const THEME_GALLERY_PATH = "/settings/admin-theme";

/**
 * The id of the defaults, in the gallery and in the address of their page. They are no saved theme,
 * so their page only shows them, and activating them turns the active theme off.
 */
export const THEME_EDITOR_BUILT_IN = "built-in";

/** What the theme editor needs: the saved themes, the one open in the editor, and the actions. */
export interface ThemeEditorState {
	status: "LOADING" | "READY" | "ERROR";
	/** The saved themes, in the server's order. */
	themes: AdminTheme[];
	/**
	 * The theme open in the editor, as its page's address names it, {@link THEME_EDITOR_BUILT_IN}
	 * for the defaults; undefined on the gallery, or when the address names a theme that does not
	 * exist.
	 */
	opened: AdminTheme | undefined;
	/** Whether every app shows the defaults now; false until the list of themes was read. */
	isBuiltInActive: boolean;
	/** Whether a create, activate or delete is running. */
	isBusy: boolean;
	/** Open a theme on its own page, as a new history entry. */
	open: (id: string) => void;
	/**
	 * Save the open theme: a checked theme from the form, or the JSON tab's text, unchecked.
	 * Rejects on failure, so the form can show the error and keep what was typed.
	 */
	save: (name: string, theme: PlatformThemeMap | string) => Promise<void>;
	/** Save a copy of a theme, inactive, and open it. */
	duplicate: (id: string) => Promise<void>;
	/** Save a theme with every default, inactive, and open it. */
	createBlank: () => Promise<void>;
	/** Save a theme read from a file, inactive; the gallery stays. Rejects on failure. */
	importTheme: (name: string, theme: PlatformThemeMap) => Promise<void>;
	/** Download a saved theme as `<name>.json`, in the format Import reads back. */
	exportTheme: (id: string) => void;
	/** Activate a theme; {@link THEME_EDITOR_BUILT_IN} turns the active theme off. */
	activate: (id: string) => Promise<void>;
	remove: (id: string) => Promise<void>;
}

/**
 * Load, create, save, activate and delete admin themes. A change that the apps read re-reads the
 * config as well, so this page shows the active theme without a reload; other open tabs show it on
 * their next one. Each theme is edited on its own page (`/settings/admin-theme/<id>`), so browser
 * Back and a link work. Nothing here previews a theme on the page: the editor's previews are mocks.
 *
 * @param openId - The theme its page's address names; undefined on the gallery.
 * @returns The editor's state and actions.
 */
export const useThemeEditor = (openId?: string): ThemeEditorState => {
	const { t } = useTranslation("themeEditor");
	const [status, setStatus] = useState<ThemeEditorState["status"]>("LOADING");
	// every row, older versions included, so a new theme never takes a hidden theme's name
	const [themes, setThemes] = useState<AdminTheme[]>([]);
	const navigate = useNavigate();
	/** Go to a theme's page. */
	const setOpenId = useCallback(
		(id: string) =>
			navigate(`${THEME_GALLERY_PATH}/${encodeURIComponent(id)}`),
		[navigate],
	);
	const [isBusy, setIsBusy] = useState(false);

	// a list that failed to load does not say that no theme is active
	const isBuiltInActive =
		status === "READY" && !themes.some((theme) => theme.isActive);
	const opened =
		openId === THEME_EDITOR_BUILT_IN
			? {
					id: THEME_EDITOR_BUILT_IN,
					name: t("gallery.default"),
					isActive: isBuiltInActive,
					theme: DEFAULT_PLATFORM_THEME,
				}
			: themes.find((theme) => theme.id === openId);

	/** Read the list; returns it, or undefined when the read failed and was reported. */
	const load = useCallback(async () => {
		try {
			const list = await getAdminThemes();
			setThemes(list);
			setStatus("READY");
			return list;
		} catch (error) {
			setStatus("ERROR");
			toast.add({
				type: "error",
				title: getErrorMessage(error, t("errors.load")),
			});
			return undefined;
		}
	}, [t]);

	useEffect(() => {
		void load();
	}, [load]);

	/** Run an action, report its outcome, and re-read the list (and the config when asked). */
	const run = async (
		action: () => Promise<void>,
		success: string,
		failure: string,
		reloadConfig: boolean,
	): Promise<AdminTheme[] | undefined> => {
		setIsBusy(true);
		try {
			await action();
			toast.add({ type: "success", title: success });
			const [list] = await Promise.all([
				load(),
				reloadConfig ? Session.config.load({ force: true }) : undefined,
			]);
			return list;
		} catch (error) {
			toast.add({
				type: "error",
				title: getErrorMessage(error, failure),
			});
			return undefined;
		} finally {
			setIsBusy(false);
		}
	};

	/** Create an inactive theme under a free name; the server returns no id, so find it by name. */
	const create = async (base: string, theme: PlatformThemeMap) => {
		const name = getUniqueThemeName(
			base,
			themes.map((item) => item.name),
		);
		const list = await run(
			() => createAdminTheme(name, theme),
			t("toasts.created"),
			t("errors.create"),
			false,
		);
		return list?.find((item) => item.name === name)?.id;
	};

	return {
		status,
		themes,
		opened,
		isBuiltInActive,
		isBusy,
		open: setOpenId,
		save: async (name, theme) => {
			if (!opened) return;
			await editAdminTheme(opened.id, name, theme, opened.isActive);
			toast.add({ type: "success", title: t("toasts.saved") });
			await Promise.all([load(), Session.config.load({ force: true })]);
		},
		duplicate: async (id) => {
			const source = themes.find((theme) => theme.id === id);
			if (!source) return;
			const created = await create(
				t("names.copy", { name: source.name }),
				source.theme,
			);
			if (created) setOpenId(created);
		},
		createBlank: async () => {
			const created = await create(
				t("names.blank"),
				DEFAULT_PLATFORM_THEME,
			);
			if (created) setOpenId(created);
		},
		importTheme: async (name, theme) => {
			const unique = getUniqueThemeName(
				name,
				themes.map((item) => item.name),
			);
			await createAdminTheme(unique, theme);
			toast.add({ type: "success", title: t("toasts.imported") });
			await load();
		},
		exportTheme: (id) => {
			const theme = themes.find((item) => item.id === id);
			if (!theme) return;
			downloadBlob(
				new Blob([JSON.stringify(theme.theme, null, 2)], {
					type: "application/json",
				}),
				`${sanitizeFileNameStem(theme.name) || "theme"}.json`,
			);
		},
		activate: async (id) => {
			if (id === THEME_EDITOR_BUILT_IN) {
				await run(
					deactivateAdminThemes,
					t("toasts.deactivated"),
					t("errors.deactivate"),
					true,
				);
				return;
			}
			await run(
				() => setActiveAdminTheme(id),
				t("toasts.activated"),
				t("errors.activate"),
				true,
			);
		},
		// deleting the open theme leaves its page: ThemeEditor sends a missing theme to the gallery
		remove: async (id) => {
			await run(
				() => deleteAdminTheme(id),
				t("toasts.deleted"),
				t("errors.delete"),
				true,
			);
		},
	};
};
