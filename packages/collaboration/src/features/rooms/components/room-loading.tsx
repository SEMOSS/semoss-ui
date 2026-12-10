import { Bot, DoorOpen, FileText, MessagesSquare } from "lucide-react";
import { type CSSProperties, useEffect, useState } from "react";
import { ConnectorBrandIcon } from "@semoss/shared";
import { cn } from "@semoss/ui/utils";
import type { Channel } from "@/features/collaboration/state/collaboration.types";
import { PhaseRow } from "@/features/onboarding/onboarding-ui";
import "./room-loading.css";

/** A thread's import into a room, in order; each step lands one orbiting mark in the room. */
const STEPS = [
	"Load the thread",
	"Open a room",
	"Save the thread to room files",
];

const RIPPLE_DELAYS = ["0s", "-1.2s", "-2.4s"];

// a loader that replaces one on screen (a thread handing over to its room renders before the old one unmounts) carries its scene on
const clock = { startedAt: 0, shown: 0 };

interface RoomLoadingProps {
	/** The import step underway, from 0; omitted while a saved room opens. */
	step?: number;
	/** What the room is for, such as the imported thread's subject. */
	subject?: string;
	/** Where the thread came from, which its orbiting mark shows. */
	channel?: Channel;
}

/**
 * The wait before a room appears: the room's tile with the thread, the agent,
 * and the room files orbiting it, each landing as its import step finishes.
 */
export function RoomLoading({ step, subject, channel }: RoomLoadingProps) {
	const [scene] = useState(() => {
		const now = performance.now();
		const startedAt = clock.shown > 0 ? clock.startedAt : now;
		return { startedAt, elapsed: now - startedAt };
	});
	useEffect(() => {
		clock.startedAt = scene.startedAt;
		clock.shown += 1;
		return () => {
			clock.shown -= 1;
		};
	}, [scene]);
	const brand =
		channel === "email" ? "outlook" : channel === "teams" ? "teams" : null;
	const marks = [
		{
			id: "thread",
			icon: brand ? (
				<ConnectorBrandIcon brand={brand} className="size-5" />
			) : (
				<MessagesSquare className="text-primary size-5" />
			),
		},
		{ id: "agent", icon: <Bot className="text-primary size-5" /> },
		{ id: "files", icon: <FileText className="text-primary size-5" /> },
	];
	const landed = step ?? 0;
	return (
		<div
			className="room-loading relative flex min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto p-4 md:p-6"
			style={
				{ "--room-loading-t": `${-scene.elapsed}ms` } as CSSProperties
			}
		>
			{/* m-auto centers it, yet scrolls from the top when zoomed text outgrows the pane */}
			<div className="m-auto flex flex-col items-center gap-6">
				<div
					aria-hidden="true"
					className="room-loading-stage relative h-56 w-72 shrink-0"
				>
					<div className="room-loading-aura from-primary via-chart-2 to-primary absolute inset-0 m-auto size-48 rounded-full bg-conic opacity-40 blur-2xl dark:opacity-50" />
					<div className="room-loading-plane absolute inset-0">
						{RIPPLE_DELAYS.map((delay) => (
							<span
								key={delay}
								className="room-loading-ripple border-primary/40 absolute inset-0 m-auto size-56 rounded-full border-2"
								style={
									{ "--ripple-delay": delay } as CSSProperties
								}
							/>
						))}
						<span className="border-primary/25 absolute inset-0 m-auto size-56 rounded-full border" />
						<span className="room-loading-drift border-primary/20 absolute inset-0 m-auto size-72 rounded-full border border-dashed" />
						<div className="room-loading-tile absolute inset-0 m-auto size-24">
							<div
								key={landed}
								className={cn(
									"bg-primary text-primary-foreground shadow-primary/30 ring-primary-foreground/20 relative grid size-full place-items-center rounded-3xl shadow-xl ring-1 ring-inset",
									landed > 0 && "room-loading-absorb",
								)}
							>
								<span className="from-primary-foreground/45 absolute inset-0 rounded-3xl bg-radial-[at_30%_20%] to-transparent to-65%" />
								<DoorOpen className="relative size-10" />
							</div>
						</div>
						{marks.map((mark, index) => (
							<div
								key={mark.id}
								className="room-loading-arm absolute inset-0"
								style={
									{
										"--orbit-start": `${30 + index * 120}deg`,
										"--arrive-delay": `${250 + index * 150}ms`,
									} as CSSProperties
								}
							>
								<div
									className="room-loading-holder absolute inset-0 m-auto size-10"
									data-docked={
										step !== undefined && index < step
											? ""
											: undefined
									}
								>
									<div className="room-loading-chip size-10">
										<span className="room-loading-bubble bg-card ring-border grid size-10 place-items-center rounded-full shadow-md ring-1">
											{mark.icon}
										</span>
									</div>
								</div>
							</div>
						))}
					</div>
				</div>
				{/* reserves the checklist's height, so the scene holds still when a thread hands over to its room */}
				<div className="flex min-h-40 max-w-md flex-col items-center gap-5 text-center">
					<output className="flex flex-col items-center gap-2">
						<span className="text-3xl leading-tight font-medium">
							Opening room
						</span>
						{subject && (
							<span className="text-muted-foreground line-clamp-2 text-sm break-words">
								{subject}
								{brand &&
									` · from ${brand === "outlook" ? "Outlook" : "Teams"}`}
							</span>
						)}
						{step !== undefined && (
							<span className="sr-only">
								{`Step ${step + 1} of ${STEPS.length}: ${STEPS[step]}`}
							</span>
						)}
					</output>
					{step !== undefined && (
						<ol className="flex flex-col gap-2 text-start">
							{STEPS.map((label, index) => (
								<PhaseRow
									key={label}
									state={
										index < step
											? "done"
											: index === step
												? "active"
												: "todo"
									}
								>
									{label}
								</PhaseRow>
							))}
						</ol>
					)}
				</div>
			</div>
		</div>
	);
}
