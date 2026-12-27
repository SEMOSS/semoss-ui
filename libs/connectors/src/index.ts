// the apps' logos live in @semoss/shared, so every package can show them
export {
	type ConnectorBrand,
	ConnectorBrandIcon,
	type ConnectorBrandIconProps,
} from "@semoss/shared";
export type { CalendarEvent } from "./calendar/calendar.types";
export {
	CalendarAgendaView,
	type CalendarAgendaViewProps,
	type CalendarEventMark,
	type CalendarEventSelection,
} from "./calendar/calendar-agenda-view";
export {
	CalendarEventDetailView,
	type CalendarEventDetailViewProps,
} from "./calendar/calendar-event-detail-view";
export { CALENDAR_TOOL_VIEWS } from "./calendar/calendar-tool-views";
export { ConnectorItemAvatar } from "./components/connector-item-avatar";
export { ConnectorSavedMark } from "./components/connector-saved-mark";
export type {
	ConnectorAccount,
	ConnectorFocusRequest,
	ConnectorPerson,
	ConnectorPersonPhotoProps,
	ConnectorSavedFile,
	ConnectorSavedItems,
	ConnectorSavedItemsProps,
	ConnectorViewerControls,
	ConnectorViewerProps,
	ConnectorViewerService,
} from "./core/connector.types";
export {
	type ConnectorErrorInfo,
	classifyConnectorError,
} from "./core/connector-pixel";
export {
	type CalendarWindow,
	useCalendarWindow,
} from "./core/use-calendar-window";
export {
	GoogleDocsViewer,
	type GoogleDocsViewerProps,
} from "./google/docs/google-docs-viewer";
export {
	GoogleDriveViewer,
	type GoogleDriveViewerProps,
} from "./google/drive/google-drive-viewer";
export {
	buildMailFolderTree,
	type MailFolderNode,
} from "./mail/mail.folders";
export {
	groupMailByConversation,
	type MailConversation,
	normalizeMailSubject,
} from "./mail/mail.threads";
export type { MailFolder, MailMessage } from "./mail/mail.types";
export {
	MailDetailView,
	type MailDetailViewProps,
	type MailSelection,
} from "./mail/mail-detail-view";
export { MAIL_TOOL_VIEWS } from "./mail/mail-tool-views";
export {
	MailboxView,
	type MailboxViewProps,
	type MailSelectAll,
} from "./mail/mailbox-view";
export { type MailFolders, useMailFolders } from "./mail/use-mail-folders";
export {
	type MailListedThread,
	type MailPages,
	type MailThreadListing,
	useMailPages,
} from "./mail/use-mail-pages";
export {
	type MicrosoftItemRef,
	microsoftItemKey,
	type SavedMailAttachments,
	saveMailAttachments,
	saveMicrosoftItem,
} from "./microsoft/microsoft-item-save";
export {
	OneDriveViewer,
	type OneDriveViewerProps,
} from "./microsoft/onedrive/onedrive-viewer";
export type { TeamsFilesSelectAll } from "./microsoft/teams/api/teams-file-selection";
export {
	TeamsChannelViewer,
	type TeamsChannelViewerProps,
} from "./microsoft/teams/teams-channel-viewer";
export {
	TeamsChatViewer,
	type TeamsChatViewerProps,
} from "./microsoft/teams/teams-chat-viewer";
export {
	TeamsConversation,
	type TeamsConversationMessage,
} from "./microsoft/teams/teams-conversation";
export {
	TeamsFilesViewer,
	type TeamsFilesViewerProps,
} from "./microsoft/teams/teams-files-viewer";
