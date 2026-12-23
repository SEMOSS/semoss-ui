import { useState } from "react";
import { useInsight } from "@semoss/sdk/react";
import { Alert, AlertDescription, AlertTitle } from "@semoss/ui/alert";
import { Button } from "@semoss/ui/button";
import { Skeleton } from "@semoss/ui/skeleton";
import { H2, P } from "@semoss/ui/typography";
import { useRoutineShares } from "@/features/dashboard/dashboard.context";
import {
	type AddedRoutine,
	addSharedRoutine,
	removeSharedRoutine,
} from "./api/routine-shares";
import { SharedRoutineCard } from "./shared-routine-card";

interface SharedRoutinesTabProps {
	/** Receives the routine made from a shared one, which then opens in My routines. */
	onAdded: (added: AddedRoutine) => void;
}

/**
 * The routines other people shared with the person, each to add as one of their own or to remove. It reads the
 * shell's list, the one the menu counts, so the two always agree.
 */
export function SharedRoutinesTab({ onAdded }: SharedRoutinesTabProps) {
	const { actions } = useInsight();
	const shares = useRoutineShares();
	// off the list at once; the next read of it agrees
	const [removed, setRemoved] = useState<ReadonlySet<string>>(new Set());
	if (!shares.data) {
		if (shares.error) {
			return (
				<Alert variant="destructive">
					<AlertTitle>
						Could not load the routines shared with you
					</AlertTitle>
					<AlertDescription>
						{shares.error}
						<Button
							type="button"
							variant="outline"
							onClick={shares.refresh}
						>
							Try again
						</Button>
					</AlertDescription>
				</Alert>
			);
		}
		return (
			<div className="flex flex-col gap-4">
				<Skeleton className="h-40 w-full" />
				<Skeleton className="h-40 w-full" />
				<output className="sr-only">
					Loading the routines shared with you...
				</output>
			</div>
		);
	}
	const list = shares.data.filter((routine) => !removed.has(routine.shareId));
	if (list.length === 0) {
		return (
			<div className="flex flex-col items-start gap-3 rounded-xl border border-dashed p-6">
				<H2 className="text-xl font-medium">
					Nothing shared with you yet
				</H2>
				<P className="text-muted-foreground max-w-prose text-sm">
					A routine someone shares with you shows here. Add it to get
					your own copy, which runs as you and sends its results only
					to you.
				</P>
			</div>
		);
	}
	return (
		<div className="flex flex-col gap-4">
			<P className="text-muted-foreground max-w-prose text-sm">
				Routines other people shared with you. Add one to get your own
				copy, which runs as you and sends its results only to you.
			</P>
			{list.map((routine) => (
				<SharedRoutineCard
					key={routine.shareId}
					routine={routine}
					onAdd={async () => {
						const added = await addSharedRoutine(
							actions,
							routine.shareId,
						);
						shares.refresh();
						onAdded(added);
					}}
					onRemove={async () => {
						await removeSharedRoutine(actions, routine.shareId);
						setRemoved((current) =>
							new Set(current).add(routine.shareId),
						);
						shares.refresh();
					}}
				/>
			))}
		</div>
	);
}
