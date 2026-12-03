/**
 * Panel type ids the room's Workspace can dock, and the keys a host's
 * `ChatConfig.workbenchPanels` uses to replace a panel.
 *
 * They sit with the config, under every feature, because the stores open these
 * panels and the blueprints render them, and neither may import the other.
 */
export const ROOM_PANEL_TYPES = {
	/** A tool call's view, moved out of the conversation. */
	TOOL: "room-tool",
	/** A subagent's run. */
	SUBAGENT: "room-subagent",
	/** The room's Settings. */
	SETTINGS: "room-configuration",
	/** The room's activity log. */
	ACTIVITY_LOG: "room-audit-log",
	/** The user's OneDrive. */
	ONEDRIVE: "room-onedrive",
	/** The user's Outlook mail. */
	OUTLOOK_MAIL: "room-outlook-mail",
	/** The user's Outlook calendar. */
	OUTLOOK_CALENDAR: "room-outlook-calendar",
	/** The user's Teams channels and their threads. */
	TEAMS_CHANNELS: "room-teams-channels",
	/** The files shared in the user's Teams channels. */
	TEAMS_FILES: "room-teams-files",
	/** The user's Teams chats. */
	TEAMS_CHATS: "room-teams-chats",
	/** The user's Google Drive. */
	GOOGLE_DRIVE: "room-google-drive",
	/** The user's Gmail. */
	GMAIL: "room-gmail",
	/** The user's Google Calendar. */
	GOOGLE_CALENDAR: "room-google-calendar",
	/** The user's Google Docs. */
	GOOGLE_DOCS: "room-google-docs",
} as const;
