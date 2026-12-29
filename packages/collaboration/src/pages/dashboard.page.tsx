import { Navigate } from "react-router";
import { CollaborationHeroPage } from "@/features/collaboration/components/collaboration-hero-page";
import { isBrainEnabled } from "@/features/collaboration/state/collaboration.types";
import { useOptionalCollaborationSession } from "@/features/collaboration/state/collaboration-session.context";
import { LandingChatComposer } from "@/features/daily-chat/landing-chat-composer";
import { BriefActivity } from "@/features/dashboard/brief-activity";
import { BriefDay } from "@/features/dashboard/brief-day";
import { BriefHeader } from "@/features/dashboard/brief-header";
import { BriefInbox } from "@/features/dashboard/brief-inbox";
import { BriefWork } from "@/features/dashboard/brief-work";
import { TodaySuggestions } from "@/features/dashboard/today-suggestions";
import { useTodayScene } from "@/features/dashboard/use-today-scene";
import { useNeedsOnboarding } from "@/features/onboarding/use-needs-onboarding";

/** Today: a greeting over the hero photo, an ask box, then the live day/inbox/files or Brain work items. */
export function DashboardPage() {
	const state = useOptionalCollaborationSession()?.state;
	const brainEnabled = isBrainEnabled(state?.settings);
	const onboarding = useNeedsOnboarding();
	const scene = useTodayScene(
		!onboarding && state?.settings.twinStudio && state.mainTwin?.hasStudio
			? state.mainTwin.avatar
			: undefined,
	);
	// until the owner finishes or skips setup, Today sends them back to it; other pages keep their deep links
	if (onboarding) return <Navigate to="/onboarding" replace />;

	return (
		<CollaborationHeroPage scene={scene}>
			<BriefHeader />
			{/* the ask box leads; today's cards wait below it */}
			<div className="mx-auto flex w-full max-w-6xl flex-col gap-3.5">
				<LandingChatComposer isHero />
				<TodaySuggestions />
			</div>
			{brainEnabled ? (
				<div className="grid grid-cols-1 gap-4 @3xl:grid-cols-2 @6xl:grid-cols-[1.15fr_1fr_1fr]">
					<div className="min-w-0 @3xl:col-span-2 @6xl:col-span-1">
						<BriefWork />
					</div>
					<div className="min-w-0">
						<BriefDay />
					</div>
					<div className="min-w-0">
						<BriefActivity />
					</div>
				</div>
			) : (
				<div className="flex flex-col gap-4">
					<div className="grid grid-cols-1 gap-4 @3xl:grid-cols-2 @6xl:grid-cols-12">
						<div className="min-w-0 @6xl:col-span-4">
							<BriefDay />
						</div>
						<div className="min-w-0 @6xl:col-span-5">
							<BriefInbox />
						</div>
						<div className="min-w-0 @6xl:col-span-3">
							<BriefActivity />
						</div>
					</div>
					<BriefWork hideWhenEmpty />
				</div>
			)}
		</CollaborationHeroPage>
	);
}
