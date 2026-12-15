import { StoreState } from "@semoss/utility/store";
import type {
	PlatformAppThemes,
	PlatformThemeApp,
} from "./platform-theme.types";

/** What {@link PlatformThemePreviewStore} holds. */
export interface PlatformThemePreviewSnapshot {
	/** The theme editor's unsaved draft of the app's theme, or null to show the server's. */
	readonly theme: PlatformAppThemes[PlatformThemeApp] | null;
}

/**
 * The theme editor's unsaved draft of the theme for the app one `<PlatformTheme>` gates. The gate makes one
 * per mount and shows its theme in place of the server's, so the page shows a draft while it is
 * edited. Write it through `usePlatformThemePreview`.
 */
export class PlatformThemePreviewStore {
	private readonly state = new StoreState<PlatformThemePreviewSnapshot>({
		theme: null,
	});

	/** Read the preview; the same object until it changes. */
	getSnapshot = (): PlatformThemePreviewSnapshot => this.state.getSnapshot();

	/** Hear about each change to the preview. */
	subscribe = (listener: () => void): (() => void) =>
		this.state.subscribe(listener);

	/**
	 * Preview a draft theme, or stop previewing.
	 *
	 * @param theme - The draft, or null to go back to the server's theme.
	 */
	set = (theme: PlatformAppThemes[PlatformThemeApp] | null): void => {
		if (this.state.getSnapshot().theme !== theme) {
			this.state.set({ theme });
		}
	};
}
