import { useRef, useState } from "react";
import { useConfig } from "@semoss/sdk/react";
import { type AddMembersCandidate, MembersTable } from "@semoss/shared";
import { Button, H2, P } from "@semoss/ui/next";
import { TwinInviteDialog } from "./twin-invite-dialog";
import { useTwinPeopleSource } from "./use-twin-people-source";

interface TwinPeopleProps {
	/** The owner's twin. */
	twin: { id: string; name: string };
}

/** The people given access last, until the owner leaves the page. */
interface AddedPeople {
	people: AddMembersCandidate[];
	/** The day their access ends, as it is shown; empty for no end. */
	endsOn: string;
	/** Whether a note went to them. */
	isTold: boolean;
}

/**
 * Who an owner's twin is shared with: the list, how long the people added
 * next keep their access, and a note to the ones just added.
 */
export function TwinPeople({ twin }: TwinPeopleProps) {
	const isDirectoryAvailable = useConfig(
		(config) => config.config?.msGraphLookup === true,
	);
	const [added, setAdded] = useState<AddedPeople | null>(null);
	const [isInviteOpen, setIsInviteOpen] = useState(false);
	const tellRef = useRef<HTMLButtonElement>(null);

	const people = useTwinPeopleSource(twin.id, {
		onAdded: (list, accessEnds) =>
			setAdded({
				people: list,
				endsOn: accessEnds
					? new Date(`${accessEnds}T00:00:00`).toLocaleDateString(
							undefined,
							{ dateStyle: "medium" },
						)
					: "",
				isTold: false,
			}),
	});

	const names =
		added?.people.map(
			(person) => person.name || person.email || person.id,
		) ?? [];

	return (
		<>
			<div className="flex min-w-0 flex-col items-start justify-between gap-3">
				<div className="min-w-0 space-y-1">
					<H2 className="text-xl font-semibold tracking-tight">
						People with access
					</H2>
					<P className="text-muted-foreground text-sm">
						These people can chat with this persona and read its
						shared files and instructions. Only you see this list.
					</P>
				</div>
			</div>
			{added && (
				<div className="bg-card flex flex-col items-start gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between">
					<output className="min-w-0 text-sm wrap-anywhere">
						{names.length > 2
							? `${names[0]} and ${names.length - 1} others`
							: names.join(" and ")}{" "}
						can chat with it now
						{added.endsOn ? `, until ${added.endsOn}` : ""}.{" "}
						{added.isTold
							? "You sent them a note."
							: "Nothing has been sent to them."}
					</output>
					<Button
						ref={tellRef}
						type="button"
						variant="outline"
						size="sm"
						className="shrink-0 pointer-coarse:min-h-11"
						onClick={() => setIsInviteOpen(true)}
					>
						{added.isTold ? "Send again" : "Tell them"}
					</Button>
				</div>
			)}
			<MembersTable
				source={people}
				isDirectoryAvailable={isDirectoryAvailable}
			/>
			{added && isInviteOpen && (
				<TwinInviteDialog
					twin={twin}
					people={added.people}
					accessEnds={added.endsOn || undefined}
					returnFocusRef={tellRef}
					onClose={(isSent) => {
						setIsInviteOpen(false);
						if (isSent) setAdded({ ...added, isTold: true });
					}}
				/>
			)}
		</>
	);
}
