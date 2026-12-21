import type { BrowserTabInfo, McpToolContext } from "./types/browserEvents";

/** A single remote session's page list and available tab commands. */
export interface BrowserSurfaceTabs {
	tabs: readonly BrowserTabInfo[];
	activeTabId: string;
	isRecording: boolean;
	switchTab: (id: string) => Promise<boolean>;
	closeTab: (id: string) => Promise<boolean>;
}

/** Connects the browser surface to an existing room rather than its app bootstrap. */
export interface BrowserSurfaceHost {
	context: McpToolContext;
	insightId: string;
	engineId?: string;
	cancelled?: boolean;
	onTabsChange: (state: BrowserSurfaceTabs) => void;
	onComplete: (
		result: Record<string, unknown>,
		status: "success" | "error" | "paused",
		parameters?: Record<string, unknown>,
	) => Promise<void>;
}
