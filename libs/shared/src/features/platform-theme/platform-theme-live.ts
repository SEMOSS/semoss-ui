import { Session } from "@semoss/sdk/react";
import { StoreState } from "@semoss/utility/store";
import type {
	PlatformThemeApp,
	PlatformThemeSections,
} from "./platform-theme.types";

/** The localStorage key the theme editor bumps after a save, so other open tabs re-read it. */
const CHANGED_KEY = "smss.platform-theme.changed";

/** The least time between two re-reads when a tab comes back into view. */
const FOCUS_REFRESH_MS = 15_000;

/**
 * Unsaved sections the theme editor is previewing, by app. `usePlatformTheme` returns a preview
 * in place of the server's section, so the whole app shows the draft while it is edited.
 */
export const platformThemePreview = new StoreState<
	Partial<{ [A in PlatformThemeApp]: PlatformThemeSections[A] }>
>({});

/**
 * Preview an unsaved section across this page, or stop previewing it.
 *
 * @param app - The app.
 * @param section - The draft section, or null to go back to the server's.
 */
export const setPlatformThemePreview = <A extends PlatformThemeApp>(
	app: A,
	section: PlatformThemeSections[A] | null,
): void => {
	platformThemePreview.set((previews) => {
		const { [app]: _current, ...rest } = previews;
		return section ? { ...rest, [app]: section } : rest;
	});
};

/**
 * Re-read the config, and with it the active theme, so a saved or activated theme shows without a
 * reload. Other open tabs, the playground and collaboration apps included, hear about it through
 * localStorage and re-read theirs.
 *
 * @returns Settles once this page has the new theme.
 */
export const refreshPlatformTheme = async (): Promise<void> => {
	try {
		window.localStorage.setItem(CHANGED_KEY, String(Date.now()));
	} catch {
		// storage is blocked: other tabs pick it up when they come back into view
	}
	await Session.config.load({ force: true });
};

/**
 * Keep this tab's theme current while it stays open: re-read the config when another tab saves a
 * theme, and when the tab comes back into view (at most every 15 seconds), since a theme saved
 * from another browser sends no signal.
 *
 * @returns Stops listening.
 */
export const watchPlatformThemeChanges = (): (() => void) => {
	let lastRead = Date.now();
	const reload = () => {
		lastRead = Date.now();
		// a failed read keeps the theme on screen; the next signal tries again
		Session.config.load({ force: true }).catch(() => undefined);
	};
	const onStorage = (event: StorageEvent) => {
		if (event.key === CHANGED_KEY) reload();
	};
	const onVisible = () => {
		if (
			document.visibilityState === "visible" &&
			Date.now() - lastRead > FOCUS_REFRESH_MS
		) {
			reload();
		}
	};
	window.addEventListener("storage", onStorage);
	document.addEventListener("visibilitychange", onVisible);
	return () => {
		window.removeEventListener("storage", onStorage);
		document.removeEventListener("visibilitychange", onVisible);
	};
};
