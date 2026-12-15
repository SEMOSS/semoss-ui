import { StoreState } from "@semoss/utility/store";
import type {
	PlatformThemeApp,
	PlatformThemeSections,
} from "./platform-theme.types";

/** What {@link PlatformThemePreviewStore} holds. */
export interface PlatformThemePreviewSnapshot {
	/** The theme editor's unsaved section, or null to show the server's. */
	readonly section: PlatformThemeSections[PlatformThemeApp] | null;
}

/**
 * The theme editor's unsaved section for the app one `<PlatformTheme>` gates. The gate makes one
 * per mount and shows its section in place of the server's, so the page shows a draft while it is
 * edited. Write it through `usePlatformThemePreview`.
 */
export class PlatformThemePreviewStore {
	private readonly state = new StoreState<PlatformThemePreviewSnapshot>({
		section: null,
	});

	/** Read the preview; the same object until it changes. */
	getSnapshot = (): PlatformThemePreviewSnapshot => this.state.getSnapshot();

	/** Hear about each change to the preview. */
	subscribe = (listener: () => void): (() => void) =>
		this.state.subscribe(listener);

	/**
	 * Preview a draft section, or stop previewing.
	 *
	 * @param section - The draft, or null to go back to the server's section.
	 */
	set = (section: PlatformThemeSections[PlatformThemeApp] | null): void => {
		if (this.state.getSnapshot().section !== section) {
			this.state.set({ section });
		}
	};
}
