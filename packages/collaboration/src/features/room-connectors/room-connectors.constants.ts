import { FILE_PANEL_TYPES } from "@semoss/panels";
import type { WorkbenchLayout } from "@semoss/workbench";
import { NOTES_BROWSER_PANEL } from "../notes/notes.constants";
import { createToolWorkbenchLayout } from "../tools/tool-workbench.constants";

export const ROOM_TASK_PANEL_TYPE = "collaboration-room-task";
/** The rail tab that lists the work under the topics a chat is linked to. */
export const TOPIC_WORK_PANEL_TYPE = "collaboration-topic-work";
export const EMAIL_BROWSER_PANEL = "collaboration-emails";
export const CALENDAR_BROWSER_PANEL = "collaboration-calendar";
export const MAIL_DETAIL_PANEL = "collaboration-mail-detail";
export const EVENT_DETAIL_PANEL = "collaboration-event-detail";
export const FULL_CALENDAR_PANEL = "collaboration-full-calendar";
// opened on demand from the composer's + menu, so they are not in the starting layout
export const ONEDRIVE_BROWSER_PANEL = "collaboration-onedrive";
export const TEAMS_CHATS_PANEL = "collaboration-teams-chats";
export const TEAMS_CHANNELS_PANEL = "collaboration-teams-channels";
export const TEAMS_FILES_PANEL = "collaboration-teams-files";

/** Retain collapsed browsers, deferring draft file space until explicitly needed. */
export function createRoomConnectorLayout(
	insightId: string,
	includeFiles = true,
	// a room on a work item gets its steps and threads first in the rail, open
	hasTask = false,
	// a room linked to a topic gets that topic's work, last in the rail
	hasTopic = false,
): WorkbenchLayout {
	const base = createToolWorkbenchLayout(insightId);
	const files = base.panels[FILE_PANEL_TYPES.FILE_EXPLORER];
	return {
		...base,
		panels: {
			...(includeFiles
				? {
						[files.id]: {
							...files,
							minWidth: 300,
							canDrag: false,
						},
					}
				: {}),
			...(hasTask
				? {
						[ROOM_TASK_PANEL_TYPE]: {
							id: ROOM_TASK_PANEL_TYPE,
							type: ROOM_TASK_PANEL_TYPE,
							name: "Task",
							config: {},
							minWidth: 300,
						},
					}
				: {}),
			...(hasTopic
				? {
						[TOPIC_WORK_PANEL_TYPE]: {
							id: TOPIC_WORK_PANEL_TYPE,
							type: TOPIC_WORK_PANEL_TYPE,
							name: "Topic Work",
							config: {},
							minWidth: 300,
						},
					}
				: {}),
			[EMAIL_BROWSER_PANEL]: {
				id: EMAIL_BROWSER_PANEL,
				type: EMAIL_BROWSER_PANEL,
				name: "Emails",
				config: { provider: "microsoft" },
				minWidth: 300,
			},
			[CALENDAR_BROWSER_PANEL]: {
				id: CALENDAR_BROWSER_PANEL,
				type: CALENDAR_BROWSER_PANEL,
				name: "Calendar",
				config: { provider: "microsoft" },
				minWidth: 300,
			},
			[NOTES_BROWSER_PANEL]: {
				id: NOTES_BROWSER_PANEL,
				type: NOTES_BROWSER_PANEL,
				name: "Notes",
				config: {},
				minWidth: 300,
			},
		},
		borders: {
			left: {
				panelIds: [
					...(hasTask ? [ROOM_TASK_PANEL_TYPE] : []),
					...(includeFiles ? [files.id] : []),
					EMAIL_BROWSER_PANEL,
					CALENDAR_BROWSER_PANEL,
					NOTES_BROWSER_PANEL,
					...(hasTopic ? [TOPIC_WORK_PANEL_TYPE] : []),
				],
				activeId: hasTask ? ROOM_TASK_PANEL_TYPE : null,
				size: 300,
			},
		},
	};
}
