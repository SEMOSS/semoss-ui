import DOMPurify from "dompurify";
import { Eye, FileText, RotateCw, Square } from "lucide-react";
import { useId, useState } from "react";
import { Link } from "react-router";
import { useInsight } from "@semoss/sdk/react";
import { usePlatformTheme } from "@semoss/shared";
import { Alert, AlertDescription, AlertTitle } from "@semoss/ui/alert";
import { Badge } from "@semoss/ui/badge";
import { Button, buttonVariants } from "@semoss/ui/button";
import { Markdown } from "@semoss/ui/markdown";
import { ScrollArea, ScrollBar } from "@semoss/ui/scroll-area";
import { Spinner } from "@semoss/ui/spinner";
import { toast } from "@semoss/ui/toast";
import { H3, Muted, P } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import { EmailBody } from "@/features/email/email-body";
import { MESSAGE_PROSE_CLASS_NAME } from "@/features/messages/components/message-prose.styles";
import { roomPath } from "@/lib/workspace-paths";
import { ROUTINE_RUN_DELETED } from "./api/delete-routine-run";
import { ROUTINE_RUNS_CHANGED } from "./api/list-recent-routine-runs";
import { stopRoutineRun } from "./api/stop-routine-run";
import { RoutineChatButton } from "./routine-chat-button";
import { RoutineRunning } from "./routine-running";
import type { RoutineId, RoutineStatus } from "./routine-schema";

/** The words a routine's result view uses for its own output. */
export interface RoutineResultCopy {
	/** Section heading, such as "Latest brief". */
	title: string;
	/** Heading before the first run. */
	emptyTitle: string;
	/** Hint before the first run of an enabled routine. */
	scheduledHint: string;
	/** Hint before the first run of a routine that is off. */
	disabledHint: string;
	/** Status while a run is in progress. */
	running: string;
	/** Heading of a failed run. */
	failed: string;
}

interface RoutineResultProps {
	/** Saved state and the latest durable run. */
	routine: Pick<RoutineStatus, "enabled" | "timezone" | "lastRun"> & {
		id: RoutineId;
	};
	/** The routine's own wording. */
	copy: RoutineResultCopy;
	/** Link the run's room; only an owner's own routine runs in a Collaboration routine room. */
	canOpenRun?: boolean;
	/** Hide the heading when something else already names the section, such as a tab. */
	showTitle?: boolean;
	/** Starts the routine now; given, a failed run offers Retry and a stopped one Run again. */
	onRunNow?: () => Promise<unknown>;
}

/** Opens the run's own room, where its steps show, live while it runs. */
function OpenRunButton({
	roomId,
	live,
	variant = "outline",
}: {
	roomId: string;
	live?: boolean;
	variant?: "outline" | "default";
}) {
	return (
		<Link
			to={roomPath(roomId)}
			className={buttonVariants({ variant, size: "sm" })}
		>
			<Eye aria-hidden="true" data-icon="inline-start" />
			{live ? "Watch it run" : "Open run"}
		</Link>
	);
}

/** Stops the running run; the routine then reads as stopped and Run now starts it again. */
function StopRunButton({ routineId }: { routineId: string }) {
	const { actions } = useInsight();
	const [isStopping, setIsStopping] = useState(false);
	const stop = async (): Promise<void> => {
		setIsStopping(true);
		try {
			await stopRoutineRun(actions, routineId);
			toast.add({ type: "success", title: "Run stopped." });
			// re-read as after a delete, so the result, History and the sidebar show the stop
			window.dispatchEvent(new Event(ROUTINE_RUN_DELETED));
			window.dispatchEvent(new Event(ROUTINE_RUNS_CHANGED));
		} catch (cause) {
			toast.add({
				type: "error",
				title:
					cause instanceof Error
						? cause.message
						: "The run could not be stopped. Try again.",
			});
		} finally {
			setIsStopping(false);
		}
	};
	return (
		<Button
			type="button"
			variant="secondary"
			size="sm"
			disabled={isStopping}
			onClick={() => void stop()}
		>
			{isStopping ? (
				<Spinner aria-hidden="true" data-icon="inline-start" />
			) : (
				<Square aria-hidden="true" data-icon="inline-start" />
			)}
			{isStopping ? "Stopping…" : "Stop run"}
		</Button>
	);
}

/** Starts the routine again after a failed or stopped run; a refusal shows as a toast, as Stop's does. */
function RunAgainButton({
	label,
	onRunNow,
}: {
	label: string;
	onRunNow: () => Promise<unknown>;
}) {
	const [isStarting, setIsStarting] = useState(false);
	const start = async (): Promise<void> => {
		setIsStarting(true);
		try {
			await onRunNow();
		} catch (cause) {
			toast.add({
				type: "error",
				title:
					cause instanceof Error
						? cause.message
						: "The run did not start. Try again.",
			});
		} finally {
			setIsStarting(false);
		}
	};
	return (
		<Button
			type="button"
			variant="secondary"
			size="sm"
			disabled={isStarting}
			onClick={() => void start()}
		>
			{isStarting ? (
				<Spinner aria-hidden="true" data-icon="inline-start" />
			) : (
				<RotateCw aria-hidden="true" data-icon="inline-start" />
			)}
			{label}
		</Button>
	);
}

/** Displays the saved result, distinguishing first run, progress, and failures. */
export function RoutineResult({
	routine,
	copy,
	canOpenRun = false,
	showTitle = true,
	onRunNow,
}: RoutineResultProps) {
	const appName = usePlatformTheme("collaboration").brand.name;
	// only a routine that is on can run; the server refuses the rest
	const runAgain = routine.enabled ? onRunNow : undefined;
	const headingId = useId();
	const run = routine.lastRun;
	const html = run?.html?.trim();
	const runRoomId = canOpenRun ? run?.roomId : null;
	return (
		<section
			aria-labelledby={showTitle ? headingId : undefined}
			aria-label={showTitle ? undefined : copy.title}
			className="flex min-h-0 min-w-0 flex-1 flex-col gap-3"
		>
			<div className="flex flex-wrap items-start justify-between gap-3">
				<div className="flex min-w-0 flex-col gap-1">
					<div className="flex flex-wrap items-center gap-2">
						{showTitle && (
							<H3
								id={headingId}
								className="text-base font-medium"
							>
								{copy.title}
							</H3>
						)}
						{run?.status === "completed" && (
							<Badge variant="success">Completed</Badge>
						)}
					</div>
					{run?.finishedAt && (
						<Muted>
							{new Intl.DateTimeFormat(undefined, {
								dateStyle: "medium",
								timeStyle: "short",
								timeZone: routine.timezone,
							}).format(new Date(run.finishedAt))}{" "}
							· {routine.timezone.replaceAll("_", " ")}
						</Muted>
					)}
				</div>
				<div className="flex flex-wrap gap-2">
					{runRoomId && run?.status !== "running" && (
						<OpenRunButton roomId={runRoomId} />
					)}
					{/* the run's own room holds its output, so a chat would open that same room */}
					{run?.status === "completed" &&
						run.summary?.trim() &&
						!runRoomId && (
							<RoutineChatButton
								key={`${routine.id}:${run.startedAt}`}
								routineId={routine.id}
								startedAt={run.startedAt}
							/>
						)}
				</div>
			</div>
			{/* The frame grows to the bottom of a column beside taller settings and is never shorter than before.
			    The scroll box sits in an out-of-flow wrapper (the scroll area root pins its own position inline),
			    so a long result scrolls inside it instead of stretching the row. */}
			<div className="relative min-h-128 min-w-0 flex-1">
				<div className="absolute inset-0">
					{run?.status === "running" ? (
						<div className="size-full rounded-xl border">
							<RoutineRunning
								message={copy.running}
								startedAt={run.startedAt}
								action={
									<div className="flex flex-wrap justify-center gap-2">
										{runRoomId && (
											<OpenRunButton
												roomId={runRoomId}
												live
												variant="default"
											/>
										)}
										<StopRunButton routineId={routine.id} />
									</div>
								}
							/>
						</div>
					) : (
						<ScrollArea className="focus-within:ring-ring size-full rounded-xl border focus-within:ring-2">
							<article
								// biome-ignore lint/a11y/noNoninteractiveTabindex: Focusing the content lets keyboard users scroll its containing viewport.
								tabIndex={0}
								aria-label={`${copy.title} content`}
								className="min-w-0 outline-none"
							>
								{!run ? (
									<div className="flex items-start gap-3 p-6">
										<FileText
											className="text-muted-foreground mt-0.5 size-5 shrink-0"
											aria-hidden="true"
										/>
										<div className="flex flex-col gap-1">
											<P className="text-sm font-medium">
												{copy.emptyTitle}
											</P>
											<P className="text-muted-foreground text-sm">
												{routine.enabled
													? copy.scheduledHint
													: copy.disabledHint}
											</P>
										</div>
									</div>
								) : run.status === "failed" &&
									run.errorCause === "cancelled" ? (
									<div className="p-4">
										<Alert>
											<AlertTitle>Run stopped</AlertTitle>
											<AlertDescription>
												{run.error ||
													"You stopped this run. Run it again when you are ready."}
												{runAgain && (
													<div className="flex flex-wrap gap-2">
														<RunAgainButton
															label="Run again"
															onRunNow={runAgain}
														/>
													</div>
												)}
											</AlertDescription>
										</Alert>
									</div>
								) : run.status === "failed" ? (
									<div className="p-4">
										<Alert variant="destructive">
											<AlertTitle>
												{copy.failed}
											</AlertTitle>
											<AlertDescription>
												{run.error ||
													`Check your inbox connection and ${appName} model configuration before the next scheduled run.`}
												<div className="flex flex-wrap gap-2">
													{runAgain && (
														<RunAgainButton
															label="Retry"
															onRunNow={runAgain}
														/>
													)}
													{/* the other causes open the run from the header */}
													{(run.errorCause ===
														"connection" ||
														!run.errorCause) && (
														<Link
															to="/brain/sources"
															className={buttonVariants(
																{
																	variant:
																		"outline",
																	size: "sm",
																},
															)}
														>
															Manage inbox
															connection
														</Link>
													)}
												</div>
											</AlertDescription>
										</Alert>
									</div>
								) : (
									<div className="flex min-w-0 flex-col">
										{run.error && (
											<div className="p-4">
												<Alert>
													<AlertDescription>
														{run.error}
													</AlertDescription>
												</Alert>
											</div>
										)}
										{html ? (
											<div
												className={cn(
													"min-w-0",
													routine.id ===
														"weekly-meeting-agendas" &&
														"min-w-lg",
												)}
											>
												<EmailBody
													key={`${routine.id}:${run.startedAt}`}
													html={html}
													title={`${copy.title} email`}
													presentation="reader"
												/>
											</div>
										) : run.summary?.trim() ? (
											<Markdown
												className={cn(
													"min-w-0 p-4",
													MESSAGE_PROSE_CLASS_NAME,
												)}
												components={{ img: () => null }}
											>
												{DOMPurify.sanitize(
													run.summary,
													{
														ALLOWED_TAGS: [],
														ALLOWED_ATTR: [],
													},
												)}
											</Markdown>
										) : (
											<P className="text-muted-foreground p-4 text-sm">
												The run finished without a
												summary.
											</P>
										)}
									</div>
								)}
							</article>
							<ScrollBar orientation="horizontal" />
						</ScrollArea>
					)}
				</div>
			</div>
		</section>
	);
}
