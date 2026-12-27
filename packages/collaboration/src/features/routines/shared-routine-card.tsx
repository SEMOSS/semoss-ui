import { Plus } from "lucide-react";
import { useId, useState } from "react";
import { ConnectorSavedMark } from "@semoss/connectors";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Button } from "@semoss/ui/button";
import { Card } from "@semoss/ui/card";
import { Spinner } from "@semoss/ui/spinner";
import { H2, P } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import type { SharedRoutine } from "./api/routine-shares";
import { DELIVERY_STATUS } from "./custom-routine-schema";
import { RoutineAgentAvatar } from "./routine-agent-avatar";
import { describeDays, formatRunTime } from "./routine-schedule-summary";

interface SharedRoutineCardProps {
	/** The routine as its owner has it now. */
	routine: SharedRoutine;
	/** Saves it as one of the person's own routines; rejects with a message for the card. */
	onAdd: () => Promise<void>;
	/** Takes it off the person's list; rejects with a message for the card. */
	onRemove: () => Promise<void>;
}

/**
 * A routine someone shared with the person: whose it is, what it does and when, and what will not come along, so
 * they can decide before it becomes one of their own.
 */
export function SharedRoutineCard({
	routine,
	onAdd,
	onRemove,
}: SharedRoutineCardProps) {
	const titleId = useId();
	const [busy, setBusy] = useState<"add" | "remove" | null>(null);
	const [error, setError] = useState("");
	const isAdded = routine.addedAt !== null;
	// muted text is too faint on the added card's fill
	const detailColor = isAdded
		? "text-foreground/75"
		: "text-muted-foreground";
	const facts = [
		// the daily brief runs it, so its own days and time do not apply
		routine.delivery === "brief"
			? "Runs with your daily brief"
			: `${describeDays(routine.days)} at ${formatRunTime(routine.time)}, your time`,
		DELIVERY_STATUS[routine.delivery],
	];

	const run = async (action: "add" | "remove"): Promise<void> => {
		setBusy(action);
		setError("");
		try {
			await (action === "add" ? onAdd() : onRemove());
		} catch (cause) {
			setError(
				cause instanceof Error
					? cause.message
					: `The routine could not be ${action === "add" ? "added" : "removed"}. Try again.`,
			);
		} finally {
			setBusy(null);
		}
	};

	return (
		<Card
			role="group"
			aria-labelledby={titleId}
			className={cn("gap-4 px-6", isAdded && "bg-primary/10")}
		>
			<div className="flex items-start gap-4">
				<div className="size-12 shrink-0">
					<RoutineAgentAvatar
						name={routine.name}
						routineId={routine.shareId}
					/>
				</div>
				<div className="flex min-w-0 flex-1 flex-col gap-1">
					<H2
						id={titleId}
						className="text-xl font-medium wrap-anywhere"
					>
						{routine.name}
					</H2>
					<P className="text-sm font-medium wrap-anywhere">
						Shared by {routine.sharedBy}
					</P>
					<P className={cn("text-sm", detailColor)}>
						{facts.join(" · ")}
					</P>
				</div>
			</div>
			<P className="max-w-prose text-sm wrap-anywhere whitespace-pre-wrap">
				{routine.prompt}
			</P>
			{(routine.documents || routine.leftOut > 0) && (
				<ul
					className={cn(
						"flex max-w-prose flex-col gap-1 text-sm",
						detailColor,
					)}
				>
					{routine.documents && (
						<li>Its reference documents come with it.</li>
					)}
					{routine.leftOut > 0 && (
						<li>
							{routine.leftOut === 1
								? "1 skill, tool or agent it uses is not shared with you, so your copy will not have it."
								: `${routine.leftOut} skills, tools or agents it uses are not shared with you, so your copy will not have them.`}
						</li>
					)}
				</ul>
			)}
			{error && (
				<Alert variant="destructive">
					<AlertDescription>{error}</AlertDescription>
				</Alert>
			)}
			<div className="flex flex-wrap items-center gap-3">
				<Button
					type="button"
					variant={isAdded ? "outline" : "default"}
					className="pointer-coarse:min-h-11"
					disabled={busy !== null}
					onClick={() => void run("add")}
				>
					{busy === "add" ? (
						<Spinner aria-hidden="true" data-icon="inline-start" />
					) : (
						<Plus aria-hidden="true" data-icon="inline-start" />
					)}
					{busy === "add"
						? "Adding…"
						: isAdded
							? "Add another copy"
							: "Add to my routines"}
				</Button>
				<Button
					type="button"
					variant="ghost"
					className="pointer-coarse:min-h-11"
					disabled={busy !== null}
					onClick={() => void run("remove")}
				>
					{busy === "remove" && (
						<Spinner aria-hidden="true" data-icon="inline-start" />
					)}
					{busy === "remove" ? "Removing…" : "Remove"}
				</Button>
				{isAdded ? (
					<span className="flex items-center gap-1.5 text-sm font-medium">
						<ConnectorSavedMark />
						Added to My routines
					</span>
				) : (
					<span className={cn("text-sm", detailColor)}>
						Your copy starts turned off and runs only for you.
					</span>
				)}
			</div>
		</Card>
	);
}
