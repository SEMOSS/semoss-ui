import {
	Check,
	ExternalLink,
	Inbox,
	Mail,
	MessageSquare,
	Plus,
	RefreshCw,
	X,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { useInsight } from "@semoss/sdk/react";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Button } from "@semoss/ui/button";
import { Card } from "@semoss/ui/card";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@semoss/ui/select";
import { Spinner } from "@semoss/ui/spinner";
import { toast } from "@semoss/ui/toast";
import { H3, P } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import { sanitizeErrorMessage } from "@/features/dashboard/dashboard-resource-status";
import {
	scanWhatNeedsMe,
	type TrackedTask,
	trackWhatNeedsMeAsk,
	type WhatNeedsMeAsk,
	type WhatNeedsMeResult,
} from "../api/what-needs-me";
import { useWorkChanged } from "../state/collaboration-session.context";

const askKey = (ask: WhatNeedsMeAsk) =>
	`${ask.conversationId}:${ask.messageId ?? ask.what}`;

const taskPath = (id: string) => `/work/item/${id}`;

function receivedLabel(at: string): string {
	const date = new Date(at);
	if (Number.isNaN(date.getTime())) return "";
	const sameDay = date.toDateString() === new Date().toDateString();
	return sameDay
		? date.toLocaleTimeString(undefined, {
				hour: "numeric",
				minute: "2-digit",
			})
		: date.toLocaleDateString(undefined, {
				weekday: "short",
				month: "short",
				day: "numeric",
			});
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function readLabel(result: WhatNeedsMeResult): string {
	const parts = [plural(result.mailCount, "email")];
	if (!result.teamsSkipped) parts.push(plural(result.chatCount, "chat"));
	return parts.join(" and ");
}

/** One ask: what to do, who asked and when, and either Add task or the task that already covers it. */
function AskRow({
	ask,
	tracked,
	isBusy,
	onTrack,
	onDismiss,
	onOpenMessage,
}: {
	ask: WhatNeedsMeAsk;
	tracked?: TrackedTask;
	isBusy: boolean;
	onTrack: () => void;
	onDismiss: () => void;
	onOpenMessage?: () => void;
}) {
	const meta = [
		ask.who || ask.from,
		ask.subject,
		receivedLabel(ask.receivedAt),
	].filter(Boolean);
	const isLinked = tracked?.match === "linked";
	const isChat = ask.source === "teams";
	const SourceIcon = isChat ? MessageSquare : Mail;
	return (
		<li className="flex min-w-0 flex-col gap-2 py-3 sm:flex-row sm:items-start sm:gap-4">
			<div className="min-w-0 flex-1 space-y-1">
				<P
					className={cn(
						"text-sm leading-snug font-medium wrap-anywhere",
						isLinked && "text-muted-foreground",
					)}
				>
					{ask.what}
				</P>
				<P className="text-muted-foreground flex min-w-0 items-center gap-1.5 text-xs">
					<SourceIcon
						aria-label={isChat ? "Teams chat" : "Email"}
						className="size-3.5 shrink-0"
					/>
					<span className="min-w-0 truncate">
						{meta.join(" \u00b7 ")}
					</span>
				</P>
				{!tracked && ask.quote ? (
					<P className="text-muted-foreground line-clamp-2 text-xs">
						&ldquo;{ask.quote}&rdquo;
					</P>
				) : null}
				{tracked ? (
					<P className="text-muted-foreground flex min-w-0 items-center gap-1.5 text-xs">
						{isLinked ? (
							<Check
								aria-hidden="true"
								className="text-success size-3.5 shrink-0"
							/>
						) : null}
						<span className="shrink-0">
							{isLinked ? "In Tasks:" : "Looks like:"}
						</span>
						<Link
							to={taskPath(tracked.id)}
							className="text-foreground focus-visible:outline-ring min-w-0 truncate rounded-sm hover:underline focus-visible:outline-2"
						>
							{tracked.title || "Open task"}
						</Link>
					</P>
				) : null}
			</div>
			<div className="flex shrink-0 items-center gap-1 sm:pt-0.5">
				{ask.urgency === "high" || ask.due ? (
					<span
						className={cn(
							"mr-2 text-xs tabular-nums",
							ask.urgency === "high"
								? "text-destructive"
								: "text-muted-foreground",
						)}
					>
						{ask.due
							? `Due ${ask.due}`
							: ask.urgency === "high"
								? "Urgent"
								: ""}
					</span>
				) : null}
				{onOpenMessage && ask.messageId ? (
					<Button
						type="button"
						size="sm"
						variant="ghost"
						onClick={onOpenMessage}
					>
						Open
					</Button>
				) : ask.webLink ? (
					<Button
						size="icon-sm"
						variant="ghost"
						className="text-muted-foreground"
						nativeButton={false}
						render={
							<a
								href={ask.webLink}
								target="_blank"
								rel="noreferrer"
								aria-label={
									isChat
										? `Open the chat in Teams: ${ask.subject}`
										: `Open the email in Outlook: ${ask.subject}`
								}
							/>
						}
					>
						<ExternalLink aria-hidden="true" className="size-3.5" />
					</Button>
				) : null}
				{isLinked ? null : (
					<>
						<Button
							type="button"
							size="sm"
							variant={tracked ? "ghost" : "outline"}
							disabled={isBusy}
							onClick={onTrack}
						>
							{isBusy ? (
								<Spinner className="size-3.5" />
							) : (
								<Plus aria-hidden="true" className="size-3.5" />
							)}
							{tracked ? "Add anyway" : "Add task"}
						</Button>
						<Button
							type="button"
							size="icon-sm"
							variant="ghost"
							className="text-muted-foreground"
							aria-label={`Dismiss ${ask.what}`}
							disabled={isBusy}
							onClick={onDismiss}
						>
							<X aria-hidden="true" className="size-3.5" />
						</Button>
					</>
				)}
			</div>
		</li>
	);
}

/**
 * Asks in the owner's Outlook Focused Inbox (`WorkWhatNeedsMe`), each marked when an open
 * To Do task already covers it. Nothing is saved until the owner adds a task.
 */
export function WhatNeedsMeCard({
	compact = false,
	onOpenMessage,
}: {
	compact?: boolean;
	onOpenMessage?: (ask: WhatNeedsMeAsk) => void;
}) {
	const { actions } = useInsight();
	const { markWorkChanged } = useWorkChanged();
	const [days, setDays] = useState("2");
	const [isScanning, setIsScanning] = useState(false);
	const [result, setResult] = useState<WhatNeedsMeResult | null>(null);
	const [error, setError] = useState("");
	const [dismissedKeys, setDismissedKeys] = useState<ReadonlySet<string>>(
		() => new Set(),
	);
	// tasks added from this scan, by ask
	const [added, setAdded] = useState<ReadonlyMap<string, TrackedTask>>(
		() => new Map(),
	);
	const [trackingKey, setTrackingKey] = useState("");
	const [showTracked, setShowTracked] = useState(false);

	const scan = async (): Promise<void> => {
		setIsScanning(true);
		setError("");
		try {
			const next = await scanWhatNeedsMe(actions, Number(days));
			setResult(next);
			setDismissedKeys(new Set());
			setAdded(new Map());
		} catch (cause) {
			setError(
				cause instanceof Error
					? cause.message
					: "Could not read your mail and chats right now.",
			);
		} finally {
			setIsScanning(false);
		}
	};

	const track = async (ask: WhatNeedsMeAsk): Promise<void> => {
		const key = askKey(ask);
		setTrackingKey(key);
		try {
			const out = await trackWhatNeedsMeAsk(actions, ask);
			const id = out.task?.id;
			if (id) {
				setAdded((prev) =>
					new Map(prev).set(key, {
						id,
						title: out.task?.title || ask.what,
						match: "linked",
					}),
				);
			}
			markWorkChanged();
			toast.add({
				type: "success",
				title: "Added to Tasks",
				description: ask.what,
			});
		} catch (cause) {
			toast.add({
				type: "error",
				title: "Could not add this task.",
				description: cause instanceof Error ? cause.message : undefined,
			});
		} finally {
			setTrackingKey("");
		}
	};

	const visible = (result?.asks ?? []).filter(
		(ask) => !dismissedKeys.has(askKey(ask)),
	);
	const trackedOf = (ask: WhatNeedsMeAsk) =>
		added.get(askKey(ask)) ?? ask.trackedTask;
	// asks a task already links to sit apart; a guessed match stays in view to confirm
	const open = visible.filter((ask) => trackedOf(ask)?.match !== "linked");
	const inTasks = visible.filter((ask) => trackedOf(ask)?.match === "linked");

	const row = (ask: WhatNeedsMeAsk) => {
		const key = askKey(ask);
		return (
			<AskRow
				key={key}
				ask={ask}
				tracked={trackedOf(ask)}
				isBusy={trackingKey === key}
				onTrack={() => void track(ask)}
				onDismiss={() =>
					setDismissedKeys((prev) => new Set(prev).add(key))
				}
				onOpenMessage={
					onOpenMessage ? () => onOpenMessage(ask) : undefined
				}
			/>
		);
	};

	return (
		<Card
			className={
				compact
					? "min-w-0 gap-3 overflow-hidden px-4"
					: "min-w-0 gap-4 overflow-hidden px-(--card-spacing)"
			}
		>
			<div className="flex flex-wrap items-start justify-between gap-3">
				<div className="min-w-0 space-y-0.5">
					<H3 className="flex items-center gap-2 text-base font-medium">
						<Inbox
							aria-hidden="true"
							className="text-muted-foreground size-4 shrink-0"
						/>
						Asks waiting on you
					</H3>
					<P className="text-muted-foreground text-xs">
						Reads your Outlook Focused Inbox and Teams chats.
						Threads and chats you already answered are skipped.
					</P>
				</div>
				<div className="flex items-center gap-2">
					<Select
						items={[
							{ value: "1", label: "Last 24h" },
							{ value: "2", label: "Last 2 days" },
							{ value: "3", label: "Last 3 days" },
							{ value: "7", label: "Last 7 days" },
						]}
						value={days}
						onValueChange={setDays}
						disabled={isScanning}
					>
						<SelectTrigger
							aria-label="How far back to read"
							size="sm"
							className="w-37.5"
						>
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							<SelectItem value="1">Last 24h</SelectItem>
							<SelectItem value="2">Last 2 days</SelectItem>
							<SelectItem value="3">Last 3 days</SelectItem>
							<SelectItem value="7">Last 7 days</SelectItem>
						</SelectContent>
					</Select>
					<Button
						type="button"
						size="sm"
						variant={result ? "secondary" : "default"}
						disabled={isScanning}
						onClick={() => void scan()}
					>
						{isScanning ? (
							<Spinner className="size-3.5" />
						) : result ? (
							<RefreshCw
								aria-hidden="true"
								className="size-3.5"
							/>
						) : null}
						{isScanning
							? "Reading..."
							: result
								? "Check again"
								: "Check inbox"}
					</Button>
				</div>
			</div>

			{error ? (
				<Alert
					variant="destructive"
					className="min-w-0 overflow-hidden"
				>
					<AlertDescription className="min-w-0 wrap-anywhere">
						{sanitizeErrorMessage(error)}
					</AlertDescription>
				</Alert>
			) : null}

			{result && !error ? (
				<div className="min-w-0">
					<P className="text-muted-foreground text-xs">
						{visible.length === 0
							? `Read ${readLabel(result)}. Nothing is waiting on you.`
							: `${open.length} to look at \u00b7 ${inTasks.length} already in Tasks \u00b7 read ${readLabel(result)}`}
					</P>
					{result.teamsSkipped ? (
						<P className="text-muted-foreground text-xs">
							Teams left out: {result.teamsSkipped}.
						</P>
					) : null}
					{open.length > 0 ? (
						<ul
							aria-label="Asks to look at"
							className="divide-border divide-y"
						>
							{open.map(row)}
						</ul>
					) : null}
					{inTasks.length > 0 ? (
						<div className="border-t pt-2">
							<Button
								type="button"
								variant="ghost"
								size="xs"
								aria-expanded={showTracked}
								onClick={() => setShowTracked((v) => !v)}
								className="text-muted-foreground -ms-2"
							>
								<Check
									aria-hidden="true"
									className="size-3.5"
								/>
								{inTasks.length} already in Tasks
								<span aria-hidden="true">
									{showTracked ? "(hide)" : "(show)"}
								</span>
							</Button>
							{showTracked ? (
								<ul
									aria-label="Asks already in Tasks"
									className="divide-border divide-y"
								>
									{inTasks.map(row)}
								</ul>
							) : null}
						</div>
					) : null}
				</div>
			) : null}
		</Card>
	);
}
