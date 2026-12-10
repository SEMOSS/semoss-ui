import { Brain, Folder } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { Button, buttonVariants } from "@semoss/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@semoss/ui/tabs";
import { P, Small } from "@semoss/ui/typography";
import { useCollaborationSession } from "../state/collaboration-session.context";
import { learnedMemories, suggestedMemories } from "../state/memory";
import { BrainOverview } from "./brain-overview";
import { CollaborationPageHeader } from "./collaboration-page-header";
import { CollaborationSurface } from "./collaboration-surface";
import { collaborationTabsStyles } from "./collaboration-tabs.styles";
import { MemoryRow } from "./memory-list";
import { ReviewCard } from "./review-card";

/** Human review of topic suggestions, memberships, and memories Brain suggests or the assistant learned. */
export function BrainReview() {
	const { state, dispatch } = useCollaborationSession();
	const [tab, setTab] = useState("needs");
	const open = state.reviews.filter((review) => review.status === "open");
	const resolved = state.reviews.filter((review) => review.status !== "open");
	const suggestions = suggestedMemories(state.memories);
	const learnedInChat = learnedMemories(state.memories);
	const learned = state.threads.flatMap((thread) =>
		thread.topicLinks
			.filter((link) => link.source === "confirmed")
			.map((link) => ({
				thread,
				link,
				topic: state.topics.find((topic) => topic.id === link.topicId),
			})),
	);
	return (
		<CollaborationSurface
			header={
				<CollaborationPageHeader
					title="Review"
					description="Check how mail is filed into topics. Brain asks here instead of on Today."
				/>
			}
			aside={
				<>
					<BrainOverview />
					<Link
						to="/brain/sources"
						className={buttonVariants({ variant: "outline" })}
					>
						Connections
					</Link>
				</>
			}
			asideTitle="Overview"
		>
			<Tabs value={tab} onValueChange={setTab} className="gap-0">
				<div className="border-b p-4 md:px-6">
					<TabsList className={collaborationTabsStyles.list}>
						<TabsTrigger
							value="needs"
							className={collaborationTabsStyles.trigger}
						>
							Needs you ({open.length + suggestions.length})
						</TabsTrigger>
						<TabsTrigger
							value="learned"
							className={collaborationTabsStyles.trigger}
						>
							Learned recently
						</TabsTrigger>
					</TabsList>
				</div>
				<TabsContent value="needs" className="mt-0">
					{open.map((review) => (
						<ReviewCard key={review.id} review={review} />
					))}
					{suggestions.length > 0 && (
						<section
							aria-label="Memories to check"
							className="flex items-start gap-3 border-b px-4 py-4 md:gap-4 md:px-6"
						>
							<div className="bg-info/10 text-info flex size-9 shrink-0 items-center justify-center rounded-xl">
								<Brain className="size-4" aria-hidden="true" />
							</div>
							<div className="min-w-0 flex-1">
								<Small className="text-sm font-medium">
									Suggested memories
								</Small>
								<P className="text-muted-foreground text-xs leading-5">
									From your chats. Your Digital Twin asks
									before it changes a memory you wrote or
									confirmed, and does not use these until you
									keep them.
								</P>
								{suggestions.map((memory) => (
									<MemoryRow
										key={memory.id}
										memory={memory}
									/>
								))}
							</div>
						</section>
					)}
					{!open.length && !suggestions.length && (
						<P className="text-muted-foreground p-6">
							All caught up. Nothing is waiting for your review.
						</P>
					)}
				</TabsContent>
				<TabsContent value="learned" className="mt-0">
					<P className="text-muted-foreground border-b px-4 py-3 text-xs leading-5 md:px-6">
						Confirmed topics, your recent review decisions, and what
						your Digital Twin learned in chats.
					</P>
					{learnedInChat.length > 0 && (
						<section
							aria-label="Learned in chats"
							className="border-b px-4 py-3 md:px-6"
						>
							<Small className="text-sm font-medium">
								Learned in chats
							</Small>
							<P className="text-muted-foreground text-xs leading-5">
								In use now. Confirm the ones your Digital Twin
								should act on.
							</P>
							{learnedInChat.map((memory) => (
								<MemoryRow key={memory.id} memory={memory} />
							))}
						</section>
					)}
					{resolved.map((review) => (
						<ReviewCard key={review.id} review={review} />
					))}
					{learned.map(({ thread, link, topic }) => (
						<article
							key={`${thread.id}-${link.topicId}`}
							className="hover:bg-muted/30 flex flex-wrap items-center gap-3 border-b px-4 py-3 md:px-6"
						>
							<div className="bg-info/10 text-info flex size-9 shrink-0 items-center justify-center rounded-xl">
								<Folder className="size-4" aria-hidden="true" />
							</div>
							<div className="min-w-0 flex-1">
								<Link
									to={`/brain/threads/${encodeURIComponent(thread.id)}`}
									className="text-sm font-medium break-words hover:underline"
								>
									{thread.subject}
								</Link>
								<Small className="text-muted-foreground mt-1 text-xs font-normal">
									Filed under {topic?.short || "Topic"}
								</Small>
							</div>
							<Button
								variant="ghost"
								size="sm"
								onClick={() =>
									dispatch({
										type: "thread.link",
										threadId: thread.id,
										topicId: link.topicId,
										operation: "remove",
									})
								}
							>
								Wrong topic
							</Button>
						</article>
					))}
				</TabsContent>
			</Tabs>
		</CollaborationSurface>
	);
}
