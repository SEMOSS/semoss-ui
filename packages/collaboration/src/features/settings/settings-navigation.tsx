import { Fragment, type ReactNode } from "react";
import { NavLink } from "react-router";
import { usePlatformTheme } from "@semoss/shared";
import { buttonVariants } from "@semoss/ui/button";
import { cn } from "@semoss/ui/utils";
import { threadNeedsTopic } from "@/features/collaboration/state/collaboration.selectors";
import {
	type CollaborationState,
	isBrainEnabled,
} from "@/features/collaboration/state/collaboration.types";
import { useCollaborationSession } from "@/features/collaboration/state/collaboration-session.context";
import { suggestedMemories } from "@/features/collaboration/state/memory";

// Old Brain routes stay as they are so links and bookmarks keep working.
// Order: your account and connections, then what the assistant knows, then the app itself.
// Topics is not among them: it has its own place in the sidebar.
const SETUP_DESTINATIONS: {
	to: string;
	label: string;
	count?: (state: CollaborationState) => number;
	/** Starts a new group, shown with a divider before it. */
	startsGroup?: boolean;
	/** Only shown when Brain pre-ingestion & Topics are enabled. */
	brainOnly?: boolean;
	/** Only shown when the platform theme lets users choose dark mode. */
	darkModeOnly?: boolean;
}[] = [
	{ to: "/settings/about-you", label: "About you" },
	{ to: "/brain/sources", label: "Connections" },
	{ to: "/settings/email", label: "Email" },
	{
		to: "/brain",
		label: "Review",
		count: (state) =>
			state.reviews.filter((review) => review.status === "open").length,
		startsGroup: true,
		brainOnly: true,
	},
	{
		to: "/brain/threads",
		label: "Conversations",
		count: (state) => state.threads.filter(threadNeedsTopic).length,
		brainOnly: true,
	},
	{ to: "/brain/people", label: "People", brainOnly: true },
	{
		to: "/brain/memory",
		label: "Memory",
		count: (state) => suggestedMemories(state.memories).length,
	},
	{ to: "/settings/wiki", label: "Notes" },
	{ to: "/settings/skills", label: "Skills" },
	{ to: "/settings/rules", label: "Rules" },
	{
		to: "/settings/appearance",
		label: "Appearance",
		startsGroup: true,
		darkModeOnly: true,
	},
	{ to: "/settings/data", label: "Data" },
];

/**
 * Everything the owner sets up once, in one vertical list shared by Settings and the setup pages.
 * Appearance only offers the colour mode, so it is left out when the platform theme turns dark
 * mode off.
 */
function SettingsNavigation({
	onNavigate,
}: {
	/** Runs after choosing a destination. */
	onNavigate?: () => void;
}) {
	const { state } = useCollaborationSession();
	const brainEnabled = isBrainEnabled(state.settings);
	const { enableDarkMode } = usePlatformTheme<"collaboration">().featureFlags;
	const destinations = SETUP_DESTINATIONS.filter(
		(item) =>
			(brainEnabled || !item.brainOnly) &&
			(enableDarkMode || !item.darkModeOnly),
	);
	return (
		<nav
			aria-label="Settings"
			className="flex max-w-full gap-0.5 overflow-x-auto @3xl/settings:w-44 @3xl/settings:flex-col @3xl/settings:overflow-visible"
		>
			{destinations.map(({ to, label, count, startsGroup }) => {
				const total = count?.(state) ?? 0;
				const showDivider =
					startsGroup ||
					(!brainEnabled && to === "/brain/memory") ||
					// Data opens the app's group when Appearance is hidden
					(!enableDarkMode && to === "/settings/data");
				return (
					<Fragment key={to}>
						{showDivider && (
							<span
								aria-hidden="true"
								className="bg-border mx-1 my-1 w-px shrink-0 self-stretch @3xl/settings:mx-3 @3xl/settings:my-1.5 @3xl/settings:h-px @3xl/settings:w-auto @3xl/settings:self-auto"
							/>
						)}
						<NavLink
							to={to}
							data-testid={`settings-navigation-link-${to}`}
							end={to === "/brain"}
							onClick={onNavigate}
							className={cn(
								buttonVariants({
									variant: "ghost",
									size: "sm",
								}),
								"text-muted-foreground aria-[current=page]:bg-accent aria-[current=page]:text-accent-foreground h-8 shrink-0 justify-start gap-1.5 rounded-xl px-3 font-normal aria-[current=page]:font-medium aria-[current=page]:shadow-sm pointer-coarse:min-h-11",
							)}
						>
							{label}
							{total > 0 && (
								<span className="text-muted-foreground text-xs tabular-nums">
									{total}
								</span>
							)}
						</NavLink>
					</Fragment>
				);
			})}
		</nav>
	);
}

/**
 * The setup list on the left with the page beside it, as the Settings board draws it. Narrow
 * screens put the list on top as a scrolling row.
 */
export function SettingsLayout({ children }: { children: ReactNode }) {
	return (
		<div className="@container/settings mx-auto flex min-h-0 w-full max-w-screen-2xl flex-1 flex-col px-4 pt-2 sm:px-6">
			<div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 @3xl/settings:flex-row @3xl/settings:gap-4">
				<div className="min-w-0 shrink-0">
					<SettingsNavigation />
				</div>
				<div className="flex min-h-0 min-w-0 flex-1 flex-col">
					{children}
				</div>
			</div>
		</div>
	);
}
