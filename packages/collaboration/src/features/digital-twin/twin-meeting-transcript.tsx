import { useCallback, useState } from "react";
import { useInsight } from "@semoss/sdk/react";
import { Button } from "@semoss/ui/button";
import { Spinner } from "@semoss/ui/spinner";
import { P } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import type { InsightActions } from "@/lib/pixel";
import {
	type MeetingTranscript,
	readMeetingTranscript,
} from "./api/digital-twin";
import { useTwinRead } from "./use-twin-read";

interface TwinMeetingTranscriptProps {
	/** The Teams meeting, as the calendar names its event. */
	eventId: string;
	/** Copies what was said into the twin. Resolves to whether it is in. */
	onAdd: (
		transcript: Extract<MeetingTranscript, { text: string }>,
	) => Promise<boolean>;
}

/**
 * Whether an opened Teams meeting has a transcript, said as soon as the
 * meeting is opened, and a way to add it to the twin on its own: the owner
 * should not have to add the meeting first to find out. Why there is none is
 * said in the server's words.
 */
export function TwinMeetingTranscript({
	eventId,
	onAdd,
}: TwinMeetingTranscriptProps) {
	const { actions } = useInsight();
	// the first page says whether there is one, and is all of a short meeting
	const read = useCallback(
		(actions: InsightActions) => readMeetingTranscript(actions, eventId, 1),
		[eventId],
	);
	const first = useTwinRead(read);
	const [step, setStep] = useState<"offered" | "adding" | "added">("offered");
	// what a read before gave stays while it is read again, when it is not known to be there
	const transcript =
		!first.isLoading && first.data && "text" in first.data
			? first.data
			: undefined;

	const handleAdd = async (): Promise<void> => {
		if (!transcript) return;
		setStep("adding");
		// the rest of a long meeting; a short one was read whole already
		const whole = transcript.isCutShort
			? await readMeetingTranscript(actions, eventId).catch(
					() => undefined,
				)
			: transcript;
		if (whole && "text" in whole && (await onAdd(whole))) {
			setStep("added");
			return;
		}
		setStep("offered");
		// read again, so a transcript that can no longer be read says why
		if (!whole || "message" in whole) first.reload();
	};

	let note: string;
	if (first.isLoading) note = "Looking for a transcript…";
	else if (step === "added") note = "Its transcript is in this persona.";
	else if (transcript) note = "This meeting has a transcript.";
	else
		note =
			first.error ||
			(first.data && "message" in first.data ? first.data.message : "");
	return (
		<div
			aria-live="polite"
			className="bg-muted/30 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-md border px-3 py-2"
		>
			{first.isLoading && <Spinner aria-hidden="true" />}
			<P
				className={cn(
					"min-w-0 flex-1 basis-48 text-sm",
					!transcript && "text-muted-foreground",
				)}
			>
				{note}
			</P>
			{transcript && step !== "added" && (
				<Button
					type="button"
					variant="outline"
					size="sm"
					className="shrink-0 pointer-coarse:min-h-11"
					disabled={step === "adding"}
					onClick={() => void handleAdd()}
				>
					{step === "adding" && <Spinner aria-hidden="true" />}
					Add transcript to this persona
				</Button>
			)}
		</div>
	);
}
