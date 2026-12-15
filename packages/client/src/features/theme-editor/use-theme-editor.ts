import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { Session } from "@semoss/sdk/react";
import type { PlatformThemeMap } from "@semoss/shared";
import { toast } from "@semoss/ui/toast";
import { getErrorMessage } from "@semoss/utility/error";
import {
	type AdminTheme,
	createAdminTheme,
	deactivateAdminTheme,
	deleteAdminTheme,
	editAdminTheme,
	getAdminThemes,
	setActiveAdminTheme,
} from "@/api/theme";

/** The picker's value for No Theme: every app shows its defaults. */
export const THEME_EDITOR_NONE = "__none__";

/** The picker's value for a new, unsaved theme. */
export const THEME_EDITOR_NEW = "__new__";

/** What the theme editor needs: the saved themes, the selection, and the actions on them. */
export interface ThemeEditorState {
	status: "LOADING" | "READY" | "ERROR";
	themes: AdminTheme[];
	/** A saved theme's id, {@link THEME_EDITOR_NEW} or {@link THEME_EDITOR_NONE}. */
	selectedId: string;
	/** The selected saved theme; undefined for a new theme or No Theme. */
	selected: AdminTheme | undefined;
	/** The theme every app shows now; undefined when none is active. */
	active: AdminTheme | undefined;
	/** Whether an activate or delete is running. */
	isBusy: boolean;
	select: (id: string) => void;
	/**
	 * Save the selected theme, or create it when it is new. Rejects on failure, so the form can
	 * show the error and keep what was typed.
	 */
	save: (name: string, theme: PlatformThemeMap) => Promise<void>;
	/** Activate the selected theme; with No Theme selected, turn the active theme off. */
	activate: () => Promise<void>;
	remove: () => Promise<void>;
}

/**
 * Load, save, activate and delete admin themes. Each change re-reads the config, and with it the
 * active theme, so this page shows it without a reload; other open tabs show it on their next one.
 * The theme's values live in the form.
 *
 * @returns The editor's state and actions.
 */
export const useThemeEditor = (): ThemeEditorState => {
	const { t } = useTranslation("themeEditor");
	const [status, setStatus] = useState<ThemeEditorState["status"]>("LOADING");
	const [themes, setThemes] = useState<AdminTheme[]>([]);
	const [selectedId, setSelectedId] = useState(THEME_EDITOR_NONE);
	const [isBusy, setIsBusy] = useState(false);

	const selected = themes.find((theme) => theme.id === selectedId);
	const active = themes.find((theme) => theme.isActive);

	/** Read the list, then select the theme named, else the active one, else No Theme. */
	const load = useCallback(
		async (selectId?: string) => {
			try {
				const list = await getAdminThemes();
				setThemes(list);
				const next =
					selectId === THEME_EDITOR_NONE
						? undefined
						: (list.find((theme) => theme.id === selectId) ??
							list.find((theme) => theme.isActive));
				setSelectedId(next?.id ?? THEME_EDITOR_NONE);
				setStatus("READY");
			} catch (error) {
				setStatus("ERROR");
				toast.add({
					type: "error",
					title: getErrorMessage(error, t("errors.load")),
				});
			}
		},
		[t],
	);

	useEffect(() => {
		void load();
	}, [load]);

	/** Run an activate or delete, report its outcome, and re-read the list and active theme. */
	const run = async (
		action: () => Promise<string | undefined>,
		success: string,
		failure: string,
	) => {
		setIsBusy(true);
		try {
			const selectId = await action();
			toast.add({ type: "success", title: success });
			await Promise.all([
				load(selectId),
				Session.config.load({ force: true }),
			]);
		} catch (error) {
			toast.add({
				type: "error",
				title: getErrorMessage(error, failure),
			});
		} finally {
			setIsBusy(false);
		}
	};

	return {
		status,
		themes,
		selectedId,
		selected,
		active,
		isBusy,
		select: setSelectedId,
		save: async (name, theme) => {
			let id = selected?.id;
			if (selected) {
				await editAdminTheme(
					selected.id,
					name,
					theme,
					selected.isActive,
				);
			} else {
				await createAdminTheme(name, theme);
				// the server does not return the new id; find it by its name
				id = (await getAdminThemes()).find(
					(item) => item.name === name,
				)?.id;
			}
			toast.add({ type: "success", title: t("toasts.saved") });
			await Promise.all([load(id), Session.config.load({ force: true })]);
		},
		activate: () => {
			if (!selected) {
				if (selectedId !== THEME_EDITOR_NONE || !active) {
					return Promise.resolve();
				}
				return run(
					async () => {
						await deactivateAdminTheme(active);
						return THEME_EDITOR_NONE;
					},
					t("toasts.deactivated"),
					t("errors.deactivate"),
				);
			}
			const { id } = selected;
			return run(
				async () => {
					await setActiveAdminTheme(id);
					return id;
				},
				t("toasts.activated"),
				t("errors.activate"),
			);
		},
		remove: () => {
			const id = selected?.id;
			if (!id) return Promise.resolve();
			return run(
				async () => {
					await deleteAdminTheme(id);
					return undefined;
				},
				t("toasts.deleted"),
				t("errors.delete"),
			);
		},
	};
};
