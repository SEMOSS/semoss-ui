import { TriangleAlert } from "lucide-react";
import { useCallback, useEffect } from "react";
import { Link } from "react-router";
import { useInsight } from "@semoss/sdk/react";
import { Button } from "@semoss/ui/button";
import { Spinner } from "@semoss/ui/spinner";
import { cn } from "@semoss/ui/utils";
import { formatDateTimeWithRelativeDay } from "@semoss/utility/date";
import { useVisibleResource } from "@/features/dashboard/use-visible-resource";
import {
	listRecentRoutineRuns,
	ROUTINE_RUNS_CHANGED,
} from "./api/list-recent-routine-runs";
import { RoutineAgentAvatar } from "./routine-agent-avatar";
import { findSystemRoutine } from "./system-routines";

// scheduled runs start and finish without anything on this page asking; runs started here re-read at once
const POLL_MS = 30_000;

// first in the sidebar's scroller, whose top padding it rises into, so it sits 2px under Routines like the links do;
// the margin lines the avatars up with the Routines label above
const SIDEBAR_SPOT = "-mt-1.5 flex shrink-0 ms-6";

interface RoutineRecentRunsProps {
	/** Closes mobile navigation after a routine opens. */
	onNavigate?: () => void;
}

/**
 * The routines that ran last, under Routines in the sidebar: one row each, with the routine's avatar and name and how
 * its latest run went (running, failed, or when it ran). The row opens the routine on the Routines page, where every
 * run lives. The sidebar keeps it folded until the person unfolds Routines.
 */
export function RoutineRecentRuns({ onNavigate }: RoutineRecentRunsProps) {
	const { actions } = useInsight();
	const load = useCallback(() => listRecentRoutineRuns(actions), [actions]);
	const recent = useVisibleResource(load, true, POLL_MS);
	const { refresh } = recent;
	useEffect(() => {
		window.addEventListener(ROUTINE_RUNS_CHANGED, refresh);
		return () => window.removeEventListener(ROUTINE_RUNS_CHANGED, refresh);
	}, [refresh]);

	if (!recent.data && recent.error) {
		return (
			<div
				role="alert"
				className={cn(
					SIDEBAR_SPOT,
					"text-muted-foreground min-h-8 items-center gap-1 px-2 text-xs",
				)}
			>
				Recent runs did not load.
				<Button
					type="button"
					variant="ghost"
					size="sm"
					className="h-7 px-2 text-xs pointer-coarse:min-h-11"
					onClick={refresh}
				>
					Retry
				</Button>
			</div>
		);
	}
	// the first read is still out
	if (!recent.data) return null;
	// said, not left blank: the person unfolded Routines to get here
	if (!recent.data.length)
		return (
			<p
				className={cn(
					SIDEBAR_SPOT,
					"text-muted-foreground min-h-8 items-center px-2 text-xs",
				)}
			>
				No routines have run yet.
			</p>
		);
	return (
		<ul
			aria-label="Recent routines"
			className={cn(SIDEBAR_SPOT, "flex-col gap-0.5")}
		>
			{recent.data.map((routine) => {
				const system = findSystemRoutine(routine.routineId);
				const name =
					system?.name ?? (routine.name || "Untitled routine");
				const routinePath = `/routines?${new URLSearchParams({ routine: routine.routineId })}`;
				// runs come newest first
				const latest = routine.runs[0];
				return (
					<li key={routine.routineId}>
						<Link
							to={routinePath}
							onClick={onNavigate}
							title={name}
							className="hover:bg-sidebar-accent focus-visible:outline-ring flex h-8 min-w-0 items-center gap-2 rounded-xl px-2 text-sm focus-visible:outline-2 pointer-coarse:min-h-11"
						>
							{/* the same robot as the routine's own card: a system agent's, or the owner's routine's own color */}
							<span
								aria-hidden="true"
								className="flex size-5 shrink-0"
							>
								<RoutineAgentAvatar
									routineId={routine.routineId}
								/>
							</span>
							<span className="min-w-0 flex-1 truncate">
								{name}
							</span>
							{latest && <LatestRun run={latest} />}
						</Link>
					</li>
				);
			})}
			<li>
				<Link
					to="/routines"
					onClick={onNavigate}
					className="text-muted-foreground hover:bg-sidebar-accent focus-visible:outline-ring flex h-7 items-center rounded-xl px-2 text-xs focus-visible:outline-2 pointer-coarse:min-h-11"
				>
					All routines
				</Link>
			</li>
		</ul>
	);
}

/** How a routine's latest run went, at the row's right edge. */
function LatestRun({ run }: { run: { status: string; startedAt: string } }) {
	if (run.status === "running")
		return (
			<span className="flex shrink-0 items-center gap-1 text-xs">
				<Spinner
					aria-hidden="true"
					className="text-primary size-3 motion-reduce:animate-none"
				/>
				Running
			</span>
		);
	if (run.status === "failed")
		return (
			// red text drops under 4.5:1 on the hover fill, so the icon carries the color
			<span className="text-muted-foreground flex shrink-0 items-center gap-1 text-xs">
				<TriangleAlert
					aria-hidden="true"
					className="text-destructive size-3"
				/>
				Failed
			</span>
		);
	return (
		<span className="text-muted-foreground shrink-0 text-xs tabular-nums">
			{formatDateTimeWithRelativeDay(run.startedAt)}
		</span>
	);
}
