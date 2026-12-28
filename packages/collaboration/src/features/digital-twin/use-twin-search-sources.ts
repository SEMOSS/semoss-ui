import { useTranslation } from "@semoss/i18n";
import {
	type AppIcon,
	OneDriveIcon,
	OutlookIcon,
	TeamsChatsIcon,
	TeamsFilesIcon,
} from "@/components/common/app-icons";
import type { TWIN_SEARCH_SOURCES } from "./api/twin-suggestions";

/** The same source identifies a checkbox, a progress step and a group of suggestions. */
export interface TwinSearchSource {
	kind: (typeof TWIN_SEARCH_SOURCES)[number];
	label: string;
	place: string;
	icon: AppIcon;
	by: string;
}

/** The sources in display order for both the finder and its progress indicator. */
export function useTwinSearchSources(): readonly TwinSearchSource[] {
	const { t } = useTranslation(["connectors", "workspace"]);
	const chats = t("services.teamsChats");
	const drive = t("services.onedrive");
	const teamsFiles = t("services.teamsFiles");
	return [
		{
			kind: "email",
			label: t("mail.emails"),
			place: t("services.outlook"),
			icon: OutlookIcon,
			by: t("mail.from"),
		},
		{
			kind: "chat",
			label: chats,
			place: chats,
			icon: TeamsChatsIcon,
			by: t("workspace:personaSearch.messageFrom"),
		},
		{
			kind: "file",
			label: drive,
			place: drive,
			icon: OneDriveIcon,
			by: t("workspace:personaSearch.lastChangedBy"),
		},
		{
			kind: "teams-files",
			label: teamsFiles,
			place: teamsFiles,
			icon: TeamsFilesIcon,
			by: t("workspace:personaSearch.lastChangedBy"),
		},
	];
}
