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
	deactivateAdminTheme,
	deleteAdminTheme,
	editAdminTheme,
	getAdminThemes,
	setActiveAdminTheme,
} from "@/api/theme";
import { getUniqueThemeName } from "./theme-editor-model";

/** The gallery's address; each theme opens at its own page under it. */
const THEME_GALLERY_PATH = "/settings/admin-theme";

/** The gallery's id for the defaults: activating it turns the active theme off. */
export const THEME_EDITOR_NONE = "__none__";

/** What the theme editor needs: the saved themes, the one open in the editor, and the actions. */
export interface ThemeEditorState {
	status: "LOADING" | "READY" | "ERROR";
	/**
	 * The themes saved with the current theme version. Older rows stay on the server but are left
	 * out: they read as the defaults, so their tile and editor could not show what they hold.
	 */
	themes: AdminTheme[];
	/**
	 * The theme open in the editor, as its page's address names it; undefined on the gallery, or
	 * when the address names a theme that does not exist.
	 */
	opened: AdminTheme | undefined;
	/**
	 * The theme every app shows now; undefined when none is active, or when the active row is from an
	 * older version, since the apps then show the defaults.
	 */
	active: AdminTheme | undefined;
	/** Whether a create, activate or delete is running. */
	isBusy: boolean;
	/** Open a saved theme on its own page, as a new history entry. */
	open: (id: string) => void;
	/**
	 * Save the open theme. Rejects on failure, so the form can show the error and keep what was
	 * typed.
	 */
	save: (name: string, theme: PlatformThemeMap) => Promise<void>;
	/** Save a copy of a theme, inactive, and open it. */
	duplicate: (id: string) => Promise<void>;
	/** Save a theme with every default, inactive, and open it. */
	createBlank: () => Promise<void>;
	/** Save a theme read from a file, inactive; the gallery stays. Rejects on failure. */
	importTheme: (name: string, theme: PlatformThemeMap) => Promise<void>;
	/** Download a saved theme as `<name>.json`, in the format Import reads back. */
	exportTheme: (id: string) => void;
	/** Activate a theme; {@link THEME_EDITOR_NONE} turns the active theme off. */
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
	const [rows, setRows] = useState<AdminTheme[]>([]);
	const navigate = useNavigate();
	/** Go to a theme's page. */
	const setOpenId = useCallback(
		(id: string) =>
			navigate(`${THEME_GALLERY_PATH}/${encodeURIComponent(id)}`),
		[navigate],
	);
	const [isBusy, setIsBusy] = useState(false);

	const themes = rows.filter((theme) => theme.isCurrentShape);
	const opened = themes.find((theme) => theme.id === openId);
	const active = themes.find((theme) => theme.isActive);

	/** Read the list; returns it, or undefined when the read failed and was reported. */
	const load = useCallback(async () => {
		try {
			const list = await getAdminThemes();
			setRows(list);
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
			rows.map((item) => item.name),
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
		active,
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
				rows.map((item) => item.name),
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
			if (id === THEME_EDITOR_NONE) {
				if (!active) return;
				await run(
					() => deactivateAdminTheme(active),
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
