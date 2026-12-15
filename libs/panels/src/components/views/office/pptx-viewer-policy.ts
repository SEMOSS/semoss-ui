import type { ViewerCustomization } from "pptx-react-viewer";

/** Keep presentation editing and basic playback in the supported vendor shell. */
export const PPTX_VIEWER_CUSTOMIZATION = {
	ribbon: {
		hiddenTabs: [
			"file",
			"transitions",
			"animations",
			"record",
			"review",
			"help",
		],
		hiddenGroups: [
			"slideShow.present",
			"slideShow.setUp",
			"slideShow.captions",
		],
		hiddenButtons: [
			"share",
			"broadcast",
			"export",
			"record",
			"notes",
			"slideShow.startSlideShow.customShow",
			"view.presentationViews.notesPage",
			"view.masterViews.handoutMaster",
			"view.masterViews.notesMaster",
			"view.show.notes",
			"view.window.macros",
		],
	},
	hiddenPanels: [
		"notes",
		"accessibilityPane",
		"comparePane",
		"quickAccessToolbar",
	],
	disabledFeatures: ["ai", "collaboration"],
	hiddenDialogs: [
		"options",
		"share",
		"broadcast",
		"print",
		"export",
		"passwordProtection",
		"signatures",
	],
	capabilities: { export: false, print: false, share: false, comment: true },
	contextMenu: {
		hiddenElementCommands: ["ai-ask", "ai-fix", "save-as-picture"],
	},
	keyboard: { disabled: ["toggleShortcuts"] },
	options: {
		locked: {
			"advanced.slideShowShowMenuOnRightClick": false,
			"advanced.slideShowShowPopupToolbar": false,
		},
	},
	inspector: {
		hiddenCards: [
			"presentation",
			"slideTransition",
			"notesHandout",
			"document",
			"tags",
		],
	},
} satisfies ViewerCustomization;

/**
 * The customization for a viewer used only to pick shapes. Also hides the
 * right-hand properties pane, which the toolbar flag does not cover. Slide
 * thumbnails stay: they are the only built-in way to change slides.
 */
export const PPTX_SELECT_ONLY_CUSTOMIZATION = {
	...PPTX_VIEWER_CUSTOMIZATION,
	disabledFeatures: [
		...PPTX_VIEWER_CUSTOMIZATION.disabledFeatures,
		"comments",
	],
	capabilities: { ...PPTX_VIEWER_CUSTOMIZATION.capabilities, comment: false },
	hiddenPanels: [...PPTX_VIEWER_CUSTOMIZATION.hiddenPanels, "inspector"],
} satisfies ViewerCustomization;
