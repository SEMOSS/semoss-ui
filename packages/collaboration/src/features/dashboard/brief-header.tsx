import { RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { Button, cn } from "@semoss/ui/next";
import { AppName } from "@/components/common/brand";
import { CollaborationHeroHeader } from "@/features/collaboration/components/collaboration-hero-header";
import { isBrainEnabled } from "@/features/collaboration/state/collaboration.types";
import { useCollaborationSession } from "@/features/collaboration/state/collaboration-session.context";
import { twinContentsPath } from "@/lib/workspace-paths";
import { useDashboard, useTwinUpdates } from "./dashboard.context";
import { dashboardTimeZone, eventStart, isAllDay } from "./dashboard-calendar";
import { dayKey } from "./dashboard-selectors";
import { MailCheckStatus } from "./mail-check-status";
import { useDueToday } from "./use-due-today";

/**
 * One line: what is due today and when the next meeting starts. Under it,
 * when mail was last read and, when a check found any, how many copies in the
 * twins the owner shares wait for them.
 */
export function BriefHeader() {
	const { state } = useCollaborationSession();
	const brainEnabled = isBrainEnabled(state.settings);
	const {
		calendar,
		refreshSources,
		microsoftSignedIn,
		connectMicrosoft365,
		isConnectingMicrosoft,
	} = useDashboard();
	// spins while the live calendar read this button starts is in flight
	const isRefreshing = calendar.isLoading;
	const twinUpdates = useTwinUpdates().data?.updates ?? [];
	// to the Updates of the one twin they are all in; else to the twins, whose cards each say how many
	const isOneTwin =
		new Set(twinUpdates.map((update) => update.twinId)).size === 1;
	const [now, setNow] = useState(() => new Date());
	useEffect(() => {
		const timer = window.setInterval(() => setNow(new Date()), 60_000);
		return () => window.clearInterval(timer);
	}, []);
	const zone = dashboardTimeZone(state.profile.timezone);
	const hour = Number(
		new Intl.DateTimeFormat("en", {
			timeZone: zone,
			hour: "numeric",
			hourCycle: "h23",
		}).format(now),
	);
	// Directory names are often "Last, First"; greet by the given name.
	const [family, given] = state.profile.name.split(",", 2);
	const name = (given?.trim() || family).trim().split(/\s+/)[0];
	const greeting =
		hour < 12
			? "Good morning"
			: hour < 18
				? "Good afternoon"
				: "Good evening";
	const due = useDueToday(now);
	const next = (calendar.data ?? [])
		.flatMap((event) => {
			const start = eventStart(event);
			// a whole day event has no time to meet at
			return start &&
				!isAllDay(event) &&
				start >= now &&
				dayKey(start, zone) === dayKey(now, zone)
				? [start]
				: [];
		})
		.sort((a, b) => a.getTime() - b.getTime())[0];
	const at = next?.toLocaleTimeString(undefined, {
		timeZone: zone,
		hour: "numeric",
		minute: "2-digit",
	});
	// facts first, said gently; the ask box below is the invitation
	const dueLine =
		due === 0
			? "Nothing is due today."
			: due === 1
				? "One thing is due today."
				: `${due} things are due today.`;
	return (
		<CollaborationHeroHeader
			eyebrow={
				<span className="text-xs font-medium tracking-widest uppercase">
					Welcome to <AppName />
				</span>
			}
			title={`${greeting}${name ? `, ${name}` : ""}.`}
			description={`${dueLine}${at ? ` Your next meeting is at ${at}.` : ""}`}
		>
			{brainEnabled ? (
				<MailCheckStatus />
			) : (
				<div className="flex flex-wrap items-center gap-3">
					<Button
						type="button"
						variant="ghost"
						size="sm"
						className="text-muted-foreground hover:text-foreground -ms-2 h-7 px-2"
						onClick={refreshSources}
					>
						<RefreshCw
							aria-hidden="true"
							className={cn(
								"size-3.5",
								isRefreshing && "animate-spin",
							)}
						/>
						Refresh live view
					</Button>
					{microsoftSignedIn === false && connectMicrosoft365 && (
						<Button
							type="button"
							variant="outline"
							size="sm"
							disabled={isConnectingMicrosoft}
							onClick={() => void connectMicrosoft365()}
						>
							{isConnectingMicrosoft
								? "Connecting..."
								: "Connect Microsoft 365"}
						</Button>
					)}
				</div>
			)}
			{twinUpdates.length > 0 && (
				<Link
					to={
						isOneTwin
							? twinContentsPath("updates", twinUpdates[0].twinId)
							: "/twins"
					}
					className="hover:text-foreground focus-visible:outline-ring inline-flex min-h-7 items-center rounded-sm underline underline-offset-2 focus-visible:outline-2 pointer-coarse:min-h-11"
				>
					{twinUpdates.length === 1
						? "1 update in a persona you share"
						: `${twinUpdates.length} updates in ${isOneTwin ? "a persona" : "personas"} you share`}
				</Link>
			)}
		</CollaborationHeroHeader>
	);
}
