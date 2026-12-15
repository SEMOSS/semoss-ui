import { configure } from "mobx";
import type { PlaygroundTheme } from "@semoss/shared";

// The playground's remaining MobX stores (chat, room, message, tool) mutate
// state only inside actions.
configure({
	enforceActions: "always",
});

/**
 * The playground's theme, for views that still read it from `useRoot()`.
 *
 * @deprecated Read the theme with `usePlatformTheme<"playground">()` from
 * `@semoss/shared`. This holds
 * no state of its own and goes away once the playground's stores move off MobX.
 */
export class RootStore {
	private readonly _theme: PlaygroundTheme;

	/**
	 * @param theme - The complete theme, as `usePlatformTheme()` returns it.
	 */
	constructor(theme: PlaygroundTheme) {
		this._theme = theme;
	}

	/**
	 * The playground's theme.
	 *
	 * @deprecated Use `usePlatformTheme<"playground">()`.
	 */
	get theme(): PlaygroundTheme {
		return this._theme;
	}
}
