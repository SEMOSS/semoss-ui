import {
	createContext,
	type ReactNode,
	startTransition,
	useCallback,
	useContext,
	useEffect,
	useLayoutEffect,
	useMemo,
	useState,
} from "react";

/** The theme choice: `dark` or `light`, or `system` to follow `prefers-color-scheme`. */
export type Theme = "dark" | "light" | "system";

/** Props for `ThemeProvider`. */
type ThemeProviderProps = {
	children: ReactNode;
	/** Default theme to use when no stored preference exists */
	defaultTheme?: Theme;
	/** LocalStorage key for persisting theme preference */
	storageKey?: string;
};

/** What `useTheme` returns. */
type ThemeProviderState = {
	/** Current active theme */
	theme: Theme;
	/** Resolved theme currently applied to the document */
	resolvedTheme: Exclude<Theme, "system">;
	/** Function to update the theme and persist to storage */
	setTheme: (theme: Theme) => void;
};

/** What `useTheme` returns outside a provider: light, with a no-op setter. */
const initialState: ThemeProviderState = {
	theme: "system",
	resolvedTheme: "light",
	setTheme: () => null,
};

const ThemeProviderContext = createContext<ThemeProviderState>(initialState);

const THEME_VALUES = new Set<Theme>(["dark", "light", "system"]);
/** Dispatched on `window` with `{ theme }` when the applied theme changes, for code outside React. */
const THEME_CHANGE_EVENT = "smss-theme-change";
const DISABLE_TRANSITIONS_STYLE_ID = "smss-disable-theme-transitions";
let transitionResetFrame: number | null = null;

const isTheme = (value: string | null): value is Theme =>
	value !== null && THEME_VALUES.has(value as Theme);

const getSystemTheme = (): Exclude<Theme, "system"> => {
	if (typeof window === "undefined") {
		return "light";
	}

	return window.matchMedia("(prefers-color-scheme: dark)").matches
		? "dark"
		: "light";
};

const getStoredTheme = (storageKey: string, defaultTheme: Theme): Theme => {
	if (typeof window === "undefined") {
		return defaultTheme;
	}

	const storedTheme = localStorage.getItem(storageKey);
	return isTheme(storedTheme) ? storedTheme : defaultTheme;
};

const resolveTheme = (theme: Theme): Exclude<Theme, "system"> =>
	theme === "system" ? getSystemTheme() : theme;

const temporarilyDisableThemeTransitions = () => {
	if (typeof document === "undefined" || typeof window === "undefined") {
		return;
	}

	if (!document.getElementById(DISABLE_TRANSITIONS_STYLE_ID)) {
		const style = document.createElement("style");
		style.id = DISABLE_TRANSITIONS_STYLE_ID;
		style.appendChild(
			document.createTextNode(
				"*, *::before, *::after { transition: none !important; animation: none !important; }",
			),
		);
		document.head.appendChild(style);
	}

	if (transitionResetFrame !== null) {
		window.cancelAnimationFrame(transitionResetFrame);
	}

	transitionResetFrame = window.requestAnimationFrame(() => {
		transitionResetFrame = window.requestAnimationFrame(() => {
			document.getElementById(DISABLE_TRANSITIONS_STYLE_ID)?.remove();
			transitionResetFrame = null;
		});
	});
};

const applyDocumentTheme = (theme: Exclude<Theme, "system">) => {
	if (typeof document === "undefined") {
		return;
	}

	const root = document.documentElement;
	const previousTheme = root.classList.contains("dark") ? "dark" : "light";
	const isThemeAlreadyApplied = root.classList.contains(theme);

	if (isThemeAlreadyApplied) {
		root.style.colorScheme = theme;
		return;
	}

	temporarilyDisableThemeTransitions();

	root.classList.remove("light", "dark");
	root.classList.add(theme);
	root.style.colorScheme = theme;

	if (previousTheme !== theme && typeof window !== "undefined") {
		window.dispatchEvent(
			new CustomEvent(THEME_CHANGE_EVENT, { detail: { theme } }),
		);
	}
};

/**
 * Owns the light/dark choice: persists it to localStorage under `storageKey`, follows the system
 * preference for `system`, and puts the `light` or `dark` class and `color-scheme` on `<html>`,
 * which is what the tokens switch on. Transitions are paused for the switch so nothing animates
 * between themes.
 */
export function ThemeProvider({
	children,
	defaultTheme = "system",
	storageKey = "vite-ui-theme",
}: ThemeProviderProps) {
	const [theme, setThemeState] = useState<Theme>(() =>
		getStoredTheme(storageKey, defaultTheme),
	);
	const [systemTheme, setSystemTheme] =
		useState<Exclude<Theme, "system">>(getSystemTheme);
	const resolvedTheme = theme === "system" ? systemTheme : theme;

	useLayoutEffect(() => {
		applyDocumentTheme(resolvedTheme);
	}, [resolvedTheme]);

	useEffect(() => {
		if (theme !== "system") {
			return;
		}

		const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");

		const updateSystemTheme = () => {
			setSystemTheme(mediaQuery.matches ? "dark" : "light");
		};

		updateSystemTheme();

		mediaQuery.addEventListener("change", updateSystemTheme);

		return () => {
			mediaQuery.removeEventListener("change", updateSystemTheme);
		};
	}, [theme]);

	// Applies the class at once rather than waiting for the state update, so the switch paints
	// in the same frame as the click.
	const setTheme = useCallback(
		(nextTheme: Theme) => {
			if (typeof window !== "undefined") {
				localStorage.setItem(storageKey, nextTheme);
			}

			applyDocumentTheme(resolveTheme(nextTheme));
			startTransition(() => {
				setThemeState((currentTheme) =>
					currentTheme === nextTheme ? currentTheme : nextTheme,
				);
			});
		},
		[storageKey],
	);

	const value = useMemo(
		() => ({
			theme,
			resolvedTheme,
			setTheme,
		}),
		[resolvedTheme, setTheme, theme],
	);

	return (
		<ThemeProviderContext.Provider value={value}>
			{children}
		</ThemeProviderContext.Provider>
	);
}

/**
 * The current theme choice, the resolved `light` or `dark`, and the setter. Outside a
 * `ThemeProvider` it reads light with a no-op setter.
 */
export const useTheme = (): ThemeProviderState =>
	useContext(ThemeProviderContext);
