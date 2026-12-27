import { useId } from "react";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@semoss/ui/card";
import { H3, P } from "@semoss/ui/typography";
import { AppName } from "@/components/common/brand";
import { ResetMyData } from "@/features/collaboration/components/reset-my-data";

/** Separates the existing confirmed data reset from routine preferences. */
export function DataSettings() {
	const titleId = useId();
	return (
		<section className="min-w-0" aria-labelledby={titleId}>
			<Card>
				<CardHeader className="border-b">
					<CardTitle id={titleId}>Data</CardTitle>
					<CardDescription>
						Manage your <AppName /> data.
					</CardDescription>
				</CardHeader>
				<CardContent>
					<div className="space-y-4">
						<H3 className="text-base font-medium">
							Reset your data
						</H3>
						<P className="text-muted-foreground text-base">
							Delete your profile, people, topics, threads, rules,
							memories, work items, and routines with their past
							runs and the chats opened from them, then start
							onboarding again. Your other chats, your style, your
							Digital Twin’s name and picture, and your Microsoft
							sign-in stay. This cannot be undone.
						</P>
						<ResetMyData />
					</div>
				</CardContent>
			</Card>
		</section>
	);
}
