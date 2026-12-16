import { useCallback, useEffect, useId, useState } from "react";
import { useInsight } from "@semoss/sdk/react";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import { Card } from "@semoss/ui/card";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@semoss/ui/select";
import { Switch } from "@semoss/ui/switch";
import { H2, P, Small } from "@semoss/ui/typography";
import {
	type AppIcon,
	OutlookCalendarIcon,
	OutlookIcon,
	TeamsIcon,
} from "@/components/common/app-icons";
import { WorkRefreshStatus } from "@/features/collaboration/live/work-refresh-status";
import { isBrainEnabled } from "@/features/collaboration/state/collaboration.types";
import { useCollaborationSession } from "@/features/collaboration/state/collaboration-session.context";
import {
	type Connection,
	forgetBackgroundAccess,
	getConnection,
	lookForNewTopics,
	saveBackgroundAccess,
} from "../api/connection";
import { connectMicrosoft } from "../api/microsoft";

const message = (cause: unknown, fallback: string) =>
	cause instanceof Error ? cause.message : fallback;

const when = (at?: string | null) =>
	at
		? new Date(at).toLocaleString([], {
				month: "short",
				day: "numeric",
				hour: "numeric",
				minute: "2-digit",
			})
		: "";

const SOURCE_STATUS: Record<
	Connection["sources"][number]["status"],
	{ label: string; variant: "secondary" | "outline" | "destructive" }
> = {
	connected: { label: "Reading", variant: "secondary" },
	needs_permission: { label: "Needs sign-in", variant: "destructive" },
	off: { label: "Off", variant: "outline" },
};

// what is read and skipped, and how many folders file straight into a topic
function folderDetail(folders: NonNullable<Connection["folders"]>): string {
	const made = `${folders.custom} ${folders.custom === 1 ? "folder" : "folders"} you made`;
	const linked = folders.linked
		? ` ${folders.linked} ${folders.linked === 1 ? "folder files" : "folders file"} straight into a topic.`
		: "";
	return `Inbox, Sent, Archive and ${made}. Deleted Items, Junk and Drafts are skipped.${linked}`;
}

// pilot sources the Brain actually reads today
const SHOWN_SOURCES = new Set(["email", "calendar", "teams"]);

// the app each shown source is read from, drawn at the start of its row
const SOURCE_ICONS: Record<string, AppIcon> = {
	email: OutlookIcon,
	calendar: OutlookCalendarIcon,
	teams: TeamsIcon,
};

// what each switch does, on and off; mail and Teams feed threads, topics and work, calendar is read live (no last item)
const SOURCE_DETAIL: Record<string, { on: string; off: string }> = {
	email: {
		on: "New mail feeds your threads, topics and work.",
		off: "Paused. New mail and Teams chats are not read; what is already here stays. Turn on to catch up.",
	},
	calendar: {
		on: "Read live from Outlook; meetings show on Today and in search.",
		off: "Off. Today and search do not show meetings.",
	},
	teams: {
		on: "1:1 and group chats feed your threads, topics and work.",
		off: "Off. Turn on to bring your Teams chats into your work, starting with the chats from your import window.",
	},
};

// how often the server checks mail while the app is closed; the server accepts only these minutes
const SYNC_CHOICES = [
	{ minutes: 15, label: "Every 15 minutes" },
	{ minutes: 30, label: "Every 30 minutes" },
	{ minutes: 60, label: "Every hour" },
	{ minutes: 240, label: "Every 4 hours" },
	{ minutes: 0, label: "Off" },
] as const;

// how often new topics may be proposed from mail that fits none; the server accepts only these hours
const NEW_TOPIC_CHOICES = [
	{ hours: 0, label: "Never" },
	{ hours: 24, label: "Daily" },
	{ hours: 72, label: "Every 3 days" },
	{ hours: 168, label: "Weekly" },
] as const;

/** One row: what it is, its state, and the one action that changes it. */
function Row({
	icon: Icon,
	title,
	titleId,
	detail,
	state,
	action,
}: {
	/** The app the row is about, when it is about one. */
	icon?: AppIcon;
	title: string;
	/** Id for the title, so a control in the row can be named by it. */
	titleId?: string;
	detail?: string;
	state?: React.ReactNode;
	action?: React.ReactNode;
}) {
	return (
		<div className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
			<div className="min-w-0 flex-1">
				{/* the logo sits in the title line, so the text keeps its full width on a phone */}
				<Small
					id={titleId}
					className="flex items-center gap-2 text-sm font-medium"
				>
					{Icon && <Icon />}
					{title}
				</Small>
				{detail && (
					<P className="text-muted-foreground text-sm leading-5">
						{detail}
					</P>
				)}
			</div>
			{state}
			{action}
		</div>
	);
}

/** Microsoft 365 sign-in, background access and automatic updates, in that order. */
export function ConnectionsView() {
	const { actions } = useInsight();
	const { state, dispatch } = useCollaborationSession();
	const brainEnabled = isBrainEnabled(state.settings);
	const syncTitleId = useId();
	const newTopicsTitleId = useId();
	const acrossTitleId = useId();
	const [connection, setConnection] = useState<Connection | null>(null);
	const [busy, setBusy] = useState<string | null>(null);
	const [error, setError] = useState("");
	const [looking, setLooking] = useState(false);
	const [lookResult, setLookResult] = useState("");

	const load = useCallback(async () => {
		setError("");
		try {
			setConnection(await getConnection(actions));
		} catch (cause: unknown) {
			setError(message(cause, "Could not read your connection."));
		}
	}, [actions]);

	useEffect(() => {
		void load();
	}, [load]);

	async function run(key: string, work: () => Promise<unknown>) {
		setBusy(key);
		setError("");
		try {
			await work();
			await load();
		} catch (cause: unknown) {
			setError(message(cause, "That did not work. Try again."));
		} finally {
			setBusy(null);
		}
	}

	const microsoft = connection?.microsoft;
	const background = connection?.background;
	const sources =
		connection?.sources.filter((source) => SHOWN_SOURCES.has(source.id)) ??
		[];
	const hasBackgroundAccess =
		background?.saved === true && background.renewable;
	const syncEveryMinutes = state.settings.syncEveryMinutes;
	const { newTopicsEveryHours, closeAcrossThreads } = state.settings;
	const enabled = state.settings.sourcesJson;

	async function lookNow() {
		setLooking(true);
		setLookResult("");
		setError("");
		try {
			const result = await lookForNewTopics(actions);
			setLookResult(
				result.error
					? "Could not look for new topics right now. Try again later."
					: result.found === 0
						? "Nothing new. No recent conversation points to a new topic."
						: `Found ${result.found} new ${result.found === 1 ? "topic" : "topics"}. ${result.found === 1 ? "A question was" : "Questions were"} added to Review.`,
			);
		} catch (cause: unknown) {
			setError(message(cause, "Could not look for new topics."));
		} finally {
			setLooking(false);
		}
	}

	function toggleSource(id: string, on: boolean) {
		if (
			id === "email" &&
			!on &&
			!window.confirm(
				"Pause mail? New mail and Teams chats stop coming in until you turn it on again. Nothing already here is removed.",
			)
		)
			return;
		dispatch({
			type: "settings.save",
			changes: { sourcesJson: { ...enabled, [id]: on } },
		});
		// the server starts a catch-up read when mail or Teams turns on; show its result once it lands
		if (on && id !== "calendar") setTimeout(() => void load(), 4000);
	}

	return (
		<div className="flex min-w-0 flex-col gap-6">
			{error && (
				<Alert variant="destructive">
					<AlertDescription>{error}</AlertDescription>
				</Alert>
			)}

			<Card className="gap-0 px-(--card-spacing)">
				<header className="flex flex-wrap items-start justify-between gap-4 border-b pb-4">
					<div className="min-w-0">
						<H2 className="text-xl font-medium">Microsoft 365</H2>
						<P className="text-muted-foreground">
							{!connection
								? "Checking your connection..."
								: microsoft?.signedIn
									? `Signed in as ${microsoft.account ?? "your Microsoft account"}.`
									: brainEnabled
										? "Not connected. Connect so your mail, Teams chats and calendar can be read."
										: "Not connected. Connect so your mail, Teams chats, calendar, and OneDrive can be read live when you ask."}
						</P>
						{brainEnabled && connection?.mailbox && (
							<P className="text-muted-foreground text-sm">
								Mail is read from {connection.mailbox}.
							</P>
						)}
					</div>
					{connection && !microsoft?.signedIn && (
						<Button
							type="button"
							disabled={busy !== null}
							onClick={() =>
								void run("connect", connectMicrosoft)
							}
						>
							{busy === "connect"
								? "Connecting..."
								: "Connect Microsoft"}
						</Button>
					)}
				</header>
				<div className="divide-y">
					{brainEnabled && connection?.folders?.known && (
						<Row
							icon={OutlookIcon}
							title="Outlook folders"
							detail={folderDetail(connection.folders)}
							state={
								<Badge variant="secondary">
									{connection.folders.read} read
								</Badge>
							}
						/>
					)}
					{brainEnabled
						? sources.map((source) => {
								const on = enabled[source.id] === true;
								// a switch once the import has run; before that the import turns sources on
								const canToggle = connection?.imported === true;
								// Teams is read by the mail sync, so it waits while mail is paused
								const waitsOnMail =
									source.id === "teams" &&
									on &&
									enabled.email !== true;
								const status =
									SOURCE_STATUS[
										canToggle && !on
											? "off"
											: source.status === "off" && on
												? "connected"
												: source.status
									];
								const words = SOURCE_DETAIL[source.id];
								const detail = waitsOnMail
									? "Paused while mail is paused."
									: [
											words && canToggle
												? on
													? words.on
													: words.off
												: "",
											on &&
											source.id !== "calendar" &&
											source.lastSync
												? `Last new item ${when(source.lastSync)}.`
												: "",
										]
											.filter(Boolean)
											.join(" ") || undefined;
								const titleId = `${syncTitleId}-${source.id}`;
								return (
									<Row
										key={source.id}
										icon={SOURCE_ICONS[source.id]}
										title={source.label}
										titleId={titleId}
										detail={detail}
										state={
											<Badge variant={status.variant}>
												{waitsOnMail
													? "Paused"
													: status.label}
											</Badge>
										}
										action={
											canToggle && (
												<Switch
													aria-labelledby={titleId}
													checked={on}
													disabled={busy !== null}
													onCheckedChange={(next) =>
														toggleSource(
															source.id,
															next,
														)
													}
												/>
											)
										}
									/>
								);
							})
						: [
								{
									id: "email",
									title: "Outlook mail",
									detail: "Read live when you ask: search, read threads, draft replies, and scan what needs you.",
								},
								{
									id: "calendar",
									title: "Outlook calendar",
									detail: "Read live when you ask and shown on Today.",
								},
								{
									id: "teams",
									title: "Teams chats",
									detail: "Read live when you ask in search and chat.",
								},
							].map((item) => (
								<Row
									key={item.id}
									icon={SOURCE_ICONS[item.id]}
									title={item.title}
									detail={item.detail}
									state={
										<Badge
											variant={
												microsoft?.signedIn
													? "secondary"
													: "outline"
											}
										>
											{microsoft?.signedIn
												? "Read live when you ask"
												: "Needs sign-in"}
										</Badge>
									}
								/>
							))}
				</div>
			</Card>

			<Card className="gap-0 px-(--card-spacing)">
				<header className="space-y-1 border-b pb-4">
					<H2 className="text-xl font-medium">
						{brainEnabled
							? "Automatic updates"
							: "Background access"}
					</H2>
					<P className="text-muted-foreground">
						{brainEnabled
							? "How new mail comes in without you pressing Refresh."
							: "Opt-in for scheduled Routines only. Live search, Today, and interactive chat use your active sign-in."}
					</P>
				</header>
				<div className="divide-y">
					{brainEnabled && (
						<Row
							title="Check while the app is open"
							detail="Every minute, and when you come back to the tab."
							state={<WorkRefreshStatus />}
						/>
					)}
					<Row
						title="Background access"
						detail={
							background?.saved
								? background.renewable
									? brainEnabled
										? `Saved for ${background.account ?? "your account"}. Routines and updates keep working with the app closed. Microsoft renews it; if it stops, press Update.`
										: `Saved for ${background.account ?? "your account"}. Opt-in for scheduled Routines only, so they can run when the app is closed.`
									: "Saved, but it can no longer be renewed. Sign out, sign back in with Microsoft, then press Update."
								: background?.otherAccount
									? "You are signed in to a different Microsoft account than the one your mail is read from. Sign out and sign in with that account to turn this on."
									: background?.canSave
										? brainEnabled
											? "Off. Turn on to let routines and updates read your mail when the app is closed."
											: "Off. Opt-in for scheduled Routines only. Turn on if you want scheduled Routines to run while the app is closed."
										: "Off. Sign out and sign back in with Microsoft so a renewable sign-in can be saved."
						}
						state={
							<Badge
								variant={
									background?.saved && background.renewable
										? "secondary"
										: "outline"
								}
							>
								{background?.saved && background.renewable
									? "On"
									: "Off"}
							</Badge>
						}
						action={
							background?.saved ? (
								<div className="flex gap-2">
									{background.canSave && (
										<Button
											type="button"
											variant="ghost"
											size="sm"
											disabled={busy !== null}
											onClick={() =>
												void run("save", () =>
													saveBackgroundAccess(
														actions,
													),
												)
											}
										>
											Update
										</Button>
									)}
									<Button
										type="button"
										variant="outline"
										size="sm"
										disabled={busy !== null}
										onClick={() => {
											if (
												window.confirm(
													"Turn off background access? Scheduled routines and checks while the app is closed stop until you turn it on again.",
												)
											)
												void run("forget", () =>
													forgetBackgroundAccess(
														actions,
													),
												);
										}}
									>
										Turn off
									</Button>
								</div>
							) : (
								<Button
									type="button"
									size="sm"
									disabled={
										busy !== null || !background?.canSave
									}
									onClick={() =>
										void run("save", () =>
											saveBackgroundAccess(actions),
										)
									}
								>
									Turn on
								</Button>
							)
						}
					/>
					{brainEnabled && (
						<>
							<Row
								title="Check while the app is closed"
								titleId={syncTitleId}
								detail={
									!hasBackgroundAccess
										? "Turn on background access to check while the app is closed."
										: syncEveryMinutes === 0
											? "Off. New mail is filed when you next open the app."
											: "New mail and Teams chats are filed while you are away."
								}
								action={
									<Select
										value={String(syncEveryMinutes)}
										items={SYNC_CHOICES.map((choice) => ({
											value: String(choice.minutes),
											label: choice.label,
										}))}
										disabled={!hasBackgroundAccess}
										onValueChange={(value) =>
											dispatch({
												type: "settings.save",
												changes: {
													syncEveryMinutes:
														Number(value),
												},
											})
										}
									>
										<SelectTrigger
											aria-labelledby={syncTitleId}
											className="w-44"
										>
											<SelectValue />
										</SelectTrigger>
										<SelectContent>
											{SYNC_CHOICES.map((choice) => (
												<SelectItem
													key={choice.minutes}
													value={String(
														choice.minutes,
													)}
												>
													{choice.label}
												</SelectItem>
											))}
										</SelectContent>
									</Select>
								}
							/>
							<Row
								title="Suggest new topics"
								titleId={newTopicsTitleId}
								detail="How often new topics may be proposed from incoming mail that fits no topic."
								action={
									<div className="flex flex-wrap items-center gap-2">
										<Select
											value={String(newTopicsEveryHours)}
											items={NEW_TOPIC_CHOICES.map(
												(choice) => ({
													value: String(choice.hours),
													label: choice.label,
												}),
											)}
											onValueChange={(value) =>
												dispatch({
													type: "settings.save",
													changes: {
														newTopicsEveryHours:
															Number(value),
													},
												})
											}
										>
											<SelectTrigger
												aria-labelledby={
													newTopicsTitleId
												}
												className="w-44"
											>
												<SelectValue />
											</SelectTrigger>
											<SelectContent>
												{NEW_TOPIC_CHOICES.map(
													(choice) => (
														<SelectItem
															key={choice.hours}
															value={String(
																choice.hours,
															)}
														>
															{choice.label}
														</SelectItem>
													),
												)}
											</SelectContent>
										</Select>
										<Button
											type="button"
											variant="outline"
											size="sm"
											disabled={looking}
											onClick={() => void lookNow()}
										>
											{looking
												? "Looking..."
												: "Look for new topics now"}
										</Button>
									</div>
								}
							/>
							{lookResult && (
								<output className="text-muted-foreground block pb-3 text-sm">
									{lookResult}
								</output>
							)}
							<Row
								title="Close steps across conversations"
								titleId={acrossTitleId}
								detail="A message in one conversation of a topic may mark a step from another conversation done. Each closed step shows the message that closed it and can be reopened."
								action={
									<Switch
										aria-labelledby={acrossTitleId}
										checked={closeAcrossThreads}
										onCheckedChange={(next) =>
											dispatch({
												type: "settings.save",
												changes: {
													closeAcrossThreads: next,
												},
											})
										}
									/>
								}
							/>
						</>
					)}
				</div>
			</Card>
		</div>
	);
}
