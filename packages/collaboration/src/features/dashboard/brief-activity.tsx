import {
	Calendar,
	FileText,
	type LucideIcon,
	Mail,
	MessageSquare,
} from "lucide-react";
import { type ReactNode, useCallback } from "react";
import { Link } from "react-router";
import { useInsight } from "@semoss/sdk/react";
import { Spinner } from "@semoss/ui/spinner";
import { P } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import {
	formatDateToRelative,
	parseTimestampWithUtcDefault,
} from "@semoss/utility/date";
import { isBrainEnabled } from "@/features/collaboration/state/collaboration.types";
import { useCollaborationSession } from "@/features/collaboration/state/collaboration-session.context";
import { listRecentFiles } from "@/features/connectors/api/microsoft";
import { threadPath } from "@/lib/workspace-paths";
import { BriefPanel } from "./brief-panel";
import { useDashboard } from "./dashboard.context";
import { DashboardResourceStatus } from "./dashboard-resource-status";
import { useOpenFileRoom } from "./use-open-file-room";
import { useVisibleResource } from "./use-visible-resource";

/** How many rows the card lists. */
const SHOWN = 6;
/** How many of those rows files may take, so a busy inbox cannot push every file out. */
const FILES_SHOWN = 3;
/** Files are read again when the window regains focus and on Today's refresh; otherwise this often. */
const FILES_INTERVAL = 5 * 60_000;

/** Each channel's plain icon and kind; the board draws these rows with outline icons, not app logos. */
const CHANNEL_KIND: Record<
	"email" | "teams" | "calendar",
	{ label: string; icon: LucideIcon }
> = {
	email: { label: "Email", icon: Mail },
	teams: { label: "Teams", icon: MessageSquare },
	calendar: { label: "Meeting", icon: Calendar },
};

/** Stretched over its row, so the whole row opens it. */
const ROW_LINK =
	"block max-w-full truncate font-medium after:absolute after:inset-0 after:rounded-xl hover:underline focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring";

interface ActivityRow {
	id: string;
	/** What it is, for a screen reader; the logo beside it says the same to the eye. */
	kind: string;
	title: string;
	/** When it last changed. */
	at: string;
	icon: ReactNode;
	/** A conversation opens on its own page. */
	to?: string;
	/** A file opens in a room of its own, which takes a moment to get ready. */
	onOpen?: () => void;
	isOpening?: boolean;
}

const time = (at: string): number =>
	parseTimestampWithUtcDefault(at).valueOf() || 0;

/** What changed last: the newest mail, chats and meetings Collaboration has read, and the files changed lately in the owner's OneDrive. */
export function BriefActivity() {
	const { state } = useCollaborationSession();
	const brainEnabled = isBrainEnabled(state.settings);
	const { actions } = useInsight();
	const {
		refreshRevision,
		microsoftSignedIn,
		connectMicrosoft365,
		isConnectingMicrosoft,
	} = useDashboard();
	const loadFiles = useCallback(() => {
		// Today's refresh bumps the revision, and a new loader is read at once
		void refreshRevision;
		return listRecentFiles(actions, brainEnabled ? FILES_SHOWN : SHOWN);
	}, [actions, brainEnabled, refreshRevision]);
	const sources = state.settings.sourcesJson;
	const isCheckingConnection =
		!brainEnabled && microsoftSignedIn === undefined;
	const isFilesConnected = brainEnabled
		? Boolean(sources.email || sources.teams || sources.calendar)
		: microsoftSignedIn === true;
	// OneDrive has no switch of its own: it is read whenever Microsoft 365 is connected at all
	const files = useVisibleResource(
		loadFiles,
		isFilesConnected,
		FILES_INTERVAL,
	);
	const { open, openingId } = useOpenFileRoom();

	const fileRows = (files.data ?? []).map(
		(file): ActivityRow => ({
			id: `file:${file.id}`,
			kind: "File",
			title: file.name,
			at: file.lastModifiedDateTime,
			icon: <FileText aria-hidden="true" className="size-4" />,
			onOpen: () => open(file),
			isOpening: openingId === file.id,
		}),
	);
	const threadRows = brainEnabled
		? state.threads
				.filter(
					(thread) =>
						!thread.muted &&
						!thread.automated &&
						(thread.channel === "email" ||
							thread.channel === "teams" ||
							thread.channel === "calendar"),
				)
				.sort((a, b) => time(b.lastAt) - time(a.lastAt))
				.slice(0, SHOWN - fileRows.length)
				.map((thread): ActivityRow => {
					const { label, icon: Icon } =
						CHANNEL_KIND[
							thread.channel as "email" | "teams" | "calendar"
						];
					return {
						id: thread.id,
						kind: label,
						title: thread.subject || "No subject",
						at: thread.lastAt,
						icon: <Icon aria-hidden="true" className="size-4" />,
						to: threadPath(thread.id),
					};
				})
		: [];
	const rows = [...fileRows, ...threadRows].sort(
		(a, b) => time(b.at) - time(a.at),
	);

	return (
		<BriefPanel title={brainEnabled ? "Recent activity" : "Recent files"}>
			{isCheckingConnection ? (
				<DashboardResourceStatus loading />
			) : !brainEnabled && microsoftSignedIn === false ? (
				<DashboardResourceStatus
					disconnected="Connect Microsoft 365 above to see your recent OneDrive files."
					hideDisconnectedAction
				/>
			) : rows.length > 0 ? (
				<ul>
					{rows.map((row) => {
						// the kind goes ahead of the name: a hidden label after a long, cut-off name lands outside the row and widens the page
						const name = (
							<>
								<span className="sr-only">{row.kind}: </span>
								{row.title}
							</>
						);
						return (
							<li
								key={row.id}
								className="group relative flex gap-2.5"
							>
								{/* the kind's plain muted icon, level with the name */}
								<span className="text-muted-foreground mt-2.5 flex shrink-0">
									{row.icon}
								</span>
								{/* the rule starts at the text, not under the icon */}
								<div className="flex min-w-0 flex-1 items-baseline gap-3 border-b py-2 group-last:border-b-0">
									<div className="min-w-0 flex-1">
										{row.to ? (
											<Link
												to={row.to}
												data-testid={`brief-activity-row-${row.id}`}
												title={row.title}
												className={ROW_LINK}
											>
												{name}
											</Link>
										) : (
											<button
												type="button"
												data-testid={`brief-activity-row-${row.id}`}
												title={row.title}
												// one room at a time: a second file waits until the first has opened
												disabled={Boolean(openingId)}
												aria-busy={row.isOpening}
												className={cn(
													ROW_LINK,
													"cursor-pointer text-left disabled:cursor-default",
												)}
												onClick={row.onOpen}
											>
												{name}
											</button>
										)}
										{/* the context line; a screen reader has the kind ahead of the name already */}
										<P
											aria-hidden="true"
											className="text-muted-foreground truncate text-xs"
										>
											{row.kind}
										</P>
									</div>
									{row.isOpening ? (
										<Spinner
											aria-label="Opening"
											className="text-muted-foreground size-4 shrink-0 self-center"
										/>
									) : (
										<span className="text-muted-foreground shrink-0 text-sm">
											{formatDateToRelative(row.at)}
										</span>
									)}
								</div>
							</li>
						);
					})}
				</ul>
			) : (
				!files.error &&
				!(!brainEnabled && files.isLoading && !files.data) && (
					<P className="text-muted-foreground text-sm">
						{brainEnabled
							? "Nothing yet. New mail, chats, meetings and changed files show up here."
							: "No recent OneDrive files this week."}
					</P>
				)
			)}
			{/* the conversations above stay when only the files could not be read */}
			{(brainEnabled || isFilesConnected) && (
				<DashboardResourceStatus
					error={files.error}
					loading={!brainEnabled && files.isLoading && !files.data}
					onRetry={files.refresh}
					onConnect={!brainEnabled ? connectMicrosoft365 : undefined}
					isConnecting={isConnectingMicrosoft}
				/>
			)}
		</BriefPanel>
	);
}
