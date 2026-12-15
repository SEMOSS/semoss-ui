import { useId } from "react";
import { Card, H3, P } from "@semoss/ui/next";
import { AppName } from "@/components/common/brand";
import { CollaborationPageHeader } from "@/features/collaboration/components/collaboration-page-header";
import { ResetMyData } from "@/features/collaboration/components/reset-my-data";

/** Separates the existing confirmed data reset from routine preferences. */
export function DataSettings() {
	const titleId = useId();
	return (
		<section className="min-w-0" aria-labelledby={titleId}>
			<CollaborationPageHeader
				titleId={titleId}
				title="Data"
				description={
					<>
						Manage your <AppName /> data.
					</>
				}
			/>
			<Card className="gap-5 p-5 shadow-none">
				<div className="space-y-4">
					<H3 className="text-base font-medium">Reset your data</H3>
					<P className="text-muted-foreground text-base">
						Delete your profile, people, topics, threads, rules,
						memories, work items, and routines with their past runs
						and the chats opened from them, then start onboarding
						again. Your other chats, your style, your Digital Twin’s
						name and picture, and your Microsoft sign-in stay. This
						cannot be undone.
					</P>
					<ResetMyData />
				</div>
			</Card>
		</section>
	);
}
