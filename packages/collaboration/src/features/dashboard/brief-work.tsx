import {
	ArrowRight,
	CircleDashed,
	CornerDownRight,
	Hourglass,
} from "lucide-react";
import type { FocusEvent, PointerEvent, ReactNode } from "react";
import { Link } from "react-router";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { buttonVariants } from "@semoss/ui/button";
import { Skeleton } from "@semoss/ui/skeleton";
import { P } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import {
	dueLabel,
	itemPath,
	useWorkItems,
} from "@/features/collaboration/components/work-items-list";
import { isBrainEnabled } from "@/features/collaboration/state/collaboration.types";
import { useOptionalCollaborationSession } from "@/features/collaboration/state/collaboration-session.context";
import { BriefPanel } from "./brief-panel";

/** How many of the owner's items Today shows; the rest wait behind Work. */
const SHOWN = 6;

/** Moves the row highlight onto this row: in place the first time, a glide after that. */
function glideTo(event: PointerEvent<HTMLElement> | FocusEvent<HTMLElement>) {
	const row = event.currentTarget;
	const track = row.closest<HTMLElement>("[data-glide-track]");
	if (!track) return;
	track.style.setProperty("--glide-y", `${row.offsetTop}px`);
	track.style.setProperty("--glide-h", `${row.offsetHeight}px`);
	if (track.hasAttribute("data-glide")) return;
	// a layout read commits the position before the glide transition switches on
	track.getBoundingClientRect();
	track.setAttribute("data-glide", "");
}

function hideGlide(event: { currentTarget: HTMLElement }) {
	event.currentTarget
		.closest("[data-glide-track]")
		?.removeAttribute("data-glide");
}

/** Today's view of Work: the owner's top open items, each with its next step. */
export function BriefWork({
	hideWhenEmpty = false,
}: {
	hideWhenEmpty?: boolean;
}) {
	const brainEnabled = isBrainEnabled(
		useOptionalCollaborationSession()?.state.settings,
	);
	const { items, error } = useWorkItems();
	const all = items ?? [];
	const shown = all.slice(0, SHOWN);
	if (hideWhenEmpty && items !== null && !shown.length && !error) return null;

	let content: ReactNode;
	if (items === null) {
		content = error ? (
			<Alert variant="destructive">
				<AlertDescription>{error}</AlertDescription>
			</Alert>
		) : (
			<output className="block space-y-3">
				<span className="sr-only">Loading your work</span>
				<Skeleton className="h-5 w-3/4" />
				<Skeleton className="h-4 w-2/5" />
				<Skeleton className="h-5 w-full" />
				<Skeleton className="h-4 w-5/6" />
			</output>
		);
	} else if (!shown.length) {
		content = (
			<P className="text-muted-foreground text-sm">
				{brainEnabled
					? "No open tasks. Add one on the Tasks page, or ask in chat."
					: "No open tasks. Check your inbox for asks, or add one in chat."}
			</P>
		);
	} else {
		content = (
			<>
				{error ? (
					<P className="text-destructive text-sm">{error}</P>
				) : null}
				<div data-glide-track className="relative">
					<span
						aria-hidden="true"
						className="bg-accent pointer-events-none absolute -inset-x-2 top-0 h-(--glide-h,0px) translate-y-(--glide-y,0px) rounded-xl opacity-0 transition-opacity duration-200 ease-out in-data-glide:opacity-100 in-data-glide:transition-[opacity,translate,height] in-data-glide:duration-350 in-data-glide:ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:in-data-glide:transition-opacity"
					/>
					<ol
						aria-label="Your tasks"
						onPointerLeave={hideGlide}
						onBlur={(event) => {
							if (
								!event.currentTarget.contains(
									event.relatedTarget,
								)
							)
								hideGlide(event);
						}}
					>
						{shown.map((item) => {
							const next = item.openSteps[0];
							const isWaiting = item.status === "waiting";
							const due = dueLabel(item.due);
							// what is next; the line under the title says the same in words
							const MoveIcon = next
								? CornerDownRight
								: isWaiting
									? Hourglass
									: CircleDashed;
							return (
								<li
									key={item.id}
									className="group relative flex gap-2.5"
									onPointerEnter={glideTo}
									onFocus={glideTo}
								>
									<MoveIcon
										aria-hidden="true"
										className="text-chart-2 mt-2.5 size-4 shrink-0"
									/>
									{/* the rule starts at the text, not under the icon */}
									<div className="flex min-w-0 flex-1 items-baseline gap-3 border-b py-2 group-last:border-b-0">
										<div className="min-w-0 flex-1">
											{/* stretched over the row, so the whole row opens it */}
											<Link
												to={itemPath(item)}
												title={item.title}
												className="focus-visible:after:ring-ring line-clamp-2 text-sm font-medium after:absolute after:-inset-x-2 after:inset-y-0 after:rounded-xl focus-visible:outline-none focus-visible:after:ring-2"
											>
												{item.title}
											</Link>
											<P className="text-muted-foreground truncate text-xs">
												{next
													? `Next: ${next.text}`
													: isWaiting
														? "Waiting"
														: "No open steps"}
											</P>
										</div>
										{due ? (
											<span
												className={cn(
													"text-muted-foreground shrink-0 text-sm tabular-nums",
													due.soon &&
														"text-destructive",
												)}
											>
												{due.text}
											</span>
										) : null}
									</div>
								</li>
							);
						})}
					</ol>
				</div>
				{all.length > SHOWN ? (
					<Link
						to="/work"
						className={cn(
							buttonVariants({ variant: "ghost", size: "xs" }),
							"self-end",
						)}
					>
						See all {all.length}
					</Link>
				) : null}
			</>
		);
	}

	return (
		<BriefPanel
			title="Tasks"
			count={items === null ? undefined : all.length}
			detail={
				<Link
					to="/work"
					className={buttonVariants({ variant: "ghost", size: "xs" })}
				>
					All tasks
					<ArrowRight aria-hidden="true" />
				</Link>
			}
		>
			{content}
		</BriefPanel>
	);
}
