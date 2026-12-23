import { ListChecksIcon } from "lucide-react";
import { useMemo } from "react";
import { useTranslation } from "@semoss/i18n";
import { useInsight } from "@semoss/sdk/react";
import { Muted } from "@semoss/ui/typography";
import { ConnectorFileExplorer } from "../../components/connector-file-explorer";
import { ConnectorViewerStatus } from "../../components/connector-viewer-status";
import { useConnectorSaver } from "../../core/use-connector-saver";
import { MICROSOFT_PIXELS } from "../microsoft.pixels";
import type { MicrosoftDriveItem, TeamsTeam } from "../microsoft.types";
import {
	createTeamsFilesAdapter,
	type DriveViewerProps,
	getDriveItem,
	getDriveItemAction,
	getDriveSaveRequest,
} from "../microsoft-drive.adapters";
import {
	type TeamsFilesSelectAll,
	teamsFileSelection,
} from "./api/teams-file-selection";
import { TeamsChannelPicker } from "./teams-channel-picker";
import { TeamsViewLabel } from "./teams-view-label";
import { useTeamsChannelChoice } from "./use-teams-channel-choice";

/**
 * A channel file's download pixel, for the name it is saved under. A file
 * without its drive cannot be downloaded.
 *
 * @param item - The file.
 * @return The pixel builder, or null.
 */
const getDownload = (item: MicrosoftDriveItem) => {
	const { driveId } = item;
	return driveId
		? (fileName: string) =>
				MICROSOFT_PIXELS.teamsDownloadFile({
					itemId: item.id,
					driveId: driveId,
					fileName: fileName,
				})
		: null;
};

/** Props for {@link TeamsFilesViewer}. */
export interface TeamsFilesViewerProps extends DriveViewerProps {
	/** When supplied, offer all files under a team, channel, or folder for review. */
	onSelectAll?: (selection: TeamsFilesSelectAll) => void;
}

/**
 * Browse the files shared in a Teams channel: pick a team and channel, then
 * move through its folders in the file explorer SEMOSS browses every file
 * tree with, and bring files into the insight.
 */
export const TeamsFilesViewer = (props: TeamsFilesViewerProps) => {
	const {
		onSignIn,
		isVisible,
		refreshRequestId,
		getFileAction,
		onSelectAll,
	} = props;
	const { insightId } = useInsight();
	const { t } = useTranslation("connectors");
	const saver = useConnectorSaver("teams-files", props);
	const choice = useTeamsChannelChoice();
	const { team, channel } = choice;
	const serviceName = t("services.teamsFiles");

	// one adapter per channel, so another channel starts at its top
	const adapter = useMemo(
		() =>
			team && channel
				? createTeamsFilesAdapter(team.id, channel.id)
				: null,
		[team, channel],
	);

	const selectTeamFiles =
		onSelectAll &&
		((selected: TeamsTeam) =>
			onSelectAll(teamsFileSelection(insightId, selected)));

	const renderBody = () => {
		if (choice.teamsQuery.status !== "ready") {
			return (
				<ConnectorViewerStatus
					query={choice.teamsQuery}
					serviceName={serviceName}
					onSignIn={onSignIn}
				/>
			);
		}
		if (!team) {
			return choice.teamsQuery.data?.length ? null : (
				<div className="px-4 py-8 text-center">
					<Muted>{t("teams.noTeams")}</Muted>
				</div>
			);
		}
		if (
			choice.channelsQuery.status === "error" ||
			choice.channelsQuery.status === "signedOut"
		) {
			return (
				<ConnectorViewerStatus
					query={choice.channelsQuery}
					serviceName={serviceName}
					onSignIn={onSignIn}
				/>
			);
		}
		if (choice.channelsQuery.status === "ready" && !channel) {
			return (
				<div className="px-4 py-8 text-center">
					<Muted>
						{t(
							choice.channelsQuery.data?.length
								? "teams.chooseChannel"
								: "teams.noChannels",
						)}
					</Muted>
				</div>
			);
		}
		if (!adapter || !channel) {
			return null;
		}
		const getFolderAction =
			onSelectAll &&
			((path: string, name?: string) => ({
				name: name
					? t("teams.selectNamedFolder", { folder: name })
					: t(
							path === "/"
								? "teams.selectChannelFiles"
								: "teams.selectFolderFiles",
						),
				icon: <ListChecksIcon aria-hidden />,
				action: async () =>
					onSelectAll(
						teamsFileSelection(insightId, team, channel, path),
					),
			}));
		return (
			<div className="min-h-0 flex-1">
				<ConnectorFileExplorer
					key={`${team.id}|${channel.id}`}
					adapter={adapter}
					serviceName={t("services.teams")}
					saver={saver}
					getSaveRequest={(row) =>
						getDriveSaveRequest(row, getDownload)
					}
					getWebUrl={(row) => getDriveItem(row)?.webUrl}
					getItemAction={getDriveItemAction(getFileAction)}
					getFolderAction={getFolderAction}
					onSignIn={onSignIn}
					isVisible={isVisible}
					refreshRequestId={refreshRequestId}
				/>
			</div>
		);
	};

	return (
		<div className="@container flex h-full min-h-0 flex-col">
			{choice.teamsQuery.status === "ready" &&
			(choice.teamsQuery.data?.length ?? 0) > 0 ? (
				<div className="border-border bg-muted/20 flex shrink-0 items-center gap-2 border-b px-3 py-2">
					<TeamsViewLabel label={t("teams.filesLabel")} />
					<div className="min-w-0 flex-1">
						<TeamsChannelPicker
							choice={choice}
							onSignIn={onSignIn}
							onSelectTeamFiles={selectTeamFiles}
						/>
					</div>
				</div>
			) : null}
			{renderBody()}
		</div>
	);
};
