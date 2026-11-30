import { ArrowRight, Inbox, Layers, Plus } from "lucide-react";
import { useRef, useState } from "react";
import { Link } from "react-router";
import {
	Badge,
	Button,
	P,
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
	Separator,
	Small,
} from "@semoss/ui/next";
import { BriefPanel } from "@/features/dashboard/brief-panel";
import { MailCheckStatus } from "@/features/dashboard/mail-check-status";
import { topicPath } from "@/lib/workspace-paths";
import type { Topic } from "../state/collaboration.types";
import { useCollaborationSession } from "../state/collaboration-session.context";
import { statusLabel } from "../status-label";
import { CollaborationHeroHeader } from "./collaboration-hero-header";
import { CollaborationHeroPage } from "./collaboration-hero-page";
import { TopicDot } from "./topic-dot";
import { TopicEditor } from "./topic-editor";
import { useWorkItems, waitingOn } from "./work-items-list";

type StatusFilter = "current" | Topic["status"] | "all";

// archived topics stay out of the default view; the filter brings them back
const FILTERS: { value: StatusFilter; label: string }[] = [
	{ value: "current", label: "Not archived" },
	{ value: "active", label: statusLabel("active") },
	{ value: "dormant", label: statusLabel("dormant") },
	{ value: "suggested", label: statusLabel("suggested") },
	{ value: "archived", label: statusLabel("archived") },
	{ value: "all", label: "All" },
];

function matchesFilter(topic: Topic, filter: StatusFilter): boolean {
	if (filter === "all") return true;
	if (filter === "current") return topic.status !== "archived";
	return topic.status === filter;
}

function StatItem({ count, label }: { count: number; label: string }) {
	return (
		<span className={count === 0 ? "text-muted-foreground/50" : undefined}>
			{count} {label}
		</span>
	);
}

/** The topics that group the owner's work items, each opening its own page. */
export function WorkTopics() {
	const { state } = useCollaborationSession();
	const { items, isMine } = useWorkItems();
	const [isCreating, setIsCreating] = useState(false);
	const createButtonRef = useRef<HTMLButtonElement>(null);
	const [filter, setFilter] = useState<StatusFilter>("current");
	const topics = state.topics.filter((topic) => matchesFilter(topic, filter));
	const openReviews = state.reviews.filter(
		(review) => review.status === "open",
	).length;

	const create = (
		<Button
			ref={createButtonRef}
			size="sm"
			className="pointer-coarse:min-h-11"
			onClick={() => setIsCreating(true)}
		>
			<Plus aria-hidden="true" /> New topic
		</Button>
	);
	const statusFilter = (
		<Select
			value={filter}
			onValueChange={(value) => setFilter(value as StatusFilter)}
		>
			<SelectTrigger
				aria-label="Filter topics by status"
				className="h-8 w-auto gap-1.5 pointer-coarse:min-h-11"
			>
				<span className="text-muted-foreground">Status:</span>
				<SelectValue />
			</SelectTrigger>
			<SelectContent>
				{FILTERS.map((option) => (
					<SelectItem key={option.value} value={option.value}>
						{option.label}
					</SelectItem>
				))}
			</SelectContent>
		</Select>
	);
	const list = topics.length ? (
		<ul aria-label="Work topics" className="divide-y divide-border">
			{topics.map((topic) => {
				// the owner's kept work items on this topic, and those waiting on someone
				const work = (items ?? []).filter(
					(item) => !item.proposed && item.topicId === topic.id,
				);
				const open = work.length;
				const waiting = work.filter((item) =>
					waitingOn(item, isMine),
				).length;
				return (
					<li key={topic.id}>
						<Link
							to={topicPath(topic.id)}
							// the hero's card has padding of its own, so a row only reaches a little past the text
							className="-mx-2 flex min-w-0 flex-col gap-4 rounded-lg px-2 py-4 transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring sm:flex-row sm:items-center"
						>
							<div className="min-w-0 flex-1 space-y-2">
								<div className="flex flex-wrap items-center gap-2">
									<Small className="break-words font-medium text-base">
										{/* inside the name's first line, so a long name wraps beside its dot, not under it */}
										<TopicDot
											topic={topic}
											className="mr-2 inline-block size-2 rounded-full align-middle"
										/>
										{topic.name}
									</Small>
									<Badge
										variant="outline"
										className="font-normal"
									>
										{statusLabel(topic.status)}
									</Badge>
									{topic.isSample && (
										<Badge variant="secondary">
											Sample
										</Badge>
									)}
								</div>
								<P className="line-clamp-2 max-w-prose break-words text-muted-foreground text-sm leading-relaxed">
									{topic.description || "No description yet."}
								</P>
								<div className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 text-xs tabular-nums">
									<StatItem
										count={topic.stats.threads}
										label="Threads"
									/>
									<StatItem
										count={topic.stats.chats}
										label="Chats"
									/>
									<StatItem
										count={topic.stats.files}
										label="Files"
									/>
									<StatItem
										count={topic.stats.memories}
										label="Memories"
									/>
								</div>
							</div>
							<div className="flex shrink-0 items-center gap-4 text-muted-foreground text-sm tabular-nums">
								{items !== null ? (
									<>
										<span>{open} open</span>
										<span>{waiting} waiting</span>
									</>
								) : null}
								<ArrowRight
									aria-hidden="true"
									className="ml-auto size-4"
								/>
							</div>
						</Link>
					</li>
				);
			})}
		</ul>
	) : state.topics.length ? (
		<P className="text-muted-foreground text-sm">
			No topics match this filter.
		</P>
	) : (
		<div className="space-y-2">
			<P>No topics yet.</P>
			<P className="text-muted-foreground text-sm">
				Create a topic to group your work items.
			</P>
		</div>
	);
	const editor = isCreating && (
		<TopicEditor
			returnFocusRef={createButtonRef}
			onClose={() => setIsCreating(false)}
		/>
	);

	return (
		<CollaborationHeroPage>
			<CollaborationHeroHeader
				title="Your topics."
				description="Choose a topic to focus on its actions, threads, and sessions."
			>
				<MailCheckStatus />
				<Separator
					orientation="vertical"
					className="data-[orientation=vertical]:h-4"
				/>
				<Button
					asChild
					variant="ghost"
					size="sm"
					className="pointer-coarse:min-h-11 text-foreground"
				>
					<Link to="/work">
						<Layers aria-hidden="true" />
						All work
					</Link>
				</Button>
			</CollaborationHeroHeader>
			{openReviews > 0 && (
				<div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-primary/15 bg-primary/5 px-5 py-4">
					<div className="flex min-w-0 items-center gap-3.5">
						<span
							aria-hidden="true"
							className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-background text-foreground shadow-xs"
						>
							<Inbox className="size-4" />
						</span>
						<div className="min-w-0">
							<P className="font-semibold text-sm">
								{openReviews}{" "}
								{openReviews === 1
									? "conversation needs"
									: "conversations need"}{" "}
								topic review
							</P>
							<P className="text-muted-foreground text-xs">
								Confirm which topic these emails and chats
								belong to.
							</P>
						</div>
					</div>
					<Button asChild variant="outline" size="sm">
						<Link to="/brain">
							Review filing
							<ArrowRight aria-hidden="true" className="size-4" />
						</Link>
					</Button>
				</div>
			)}
			<BriefPanel
				title="All topics"
				count={topics.length}
				detail={
					<div className="flex items-center gap-2">
						{statusFilter}
						{create}
					</div>
				}
			>
				{list}
			</BriefPanel>
			{editor}
		</CollaborationHeroPage>
	);
}
