import { ArrowDown, ShieldCheck } from "lucide-react";
import { Fragment, type ReactNode, useContext } from "react";
import { Button } from "@semoss/ui/button";
import { Markdown } from "@semoss/ui/markdown";
import { Separator } from "@semoss/ui/separator";
import { Spinner } from "@semoss/ui/spinner";
import { Muted, P } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import { EmptyView } from "@/components/common/empty-view";
import type { AgentConfiguration } from "@/features/agents/types/agent";
import { MessageActivityPart } from "@/features/messages/components/message-activity-part";
import { MESSAGE_PROSE_CLASS_NAME } from "@/features/messages/components/message-prose.styles";
import { MessageTimelineEntry } from "@/features/messages/components/message-timeline-entry";
import { useFollowScroll } from "@/features/messages/hooks/use-follow-scroll";
import type {
	ConversationMessage,
	PlaygroundTurnPhase,
} from "@/features/messages/types/message";
import { formatMessageDay } from "@/features/messages/utils/message-metadata";
import { presentMessages } from "@/features/messages/utils/message-presentation";
import { RoomEmailContext } from "@/features/room-email/room-email.context";
import { ToolWorkbenchContext } from "@/features/tools/tool-workbench.context";
import { RoomSourceWelcome } from "./room-source-welcome";

/** Scrollable Playground-style transcript with loading and empty states. */
export function RoomThread({
	agent,
	agentImage,
	thread,
	isLoadingHistory,
	roomId,
	resumeSignal = 0,
	phase = null,
	hasObservationIssue = false,
	children,
}: {
	agent: AgentConfiguration;
	/** The picture on each of the agent's messages; left out, they keep its initials. */
	agentImage?: string;
	thread: ConversationMessage[];
	isLoadingHistory: boolean;
	roomId: string;
	resumeSignal?: number;
	phase?: PlaygroundTurnPhase | null;
	hasObservationIssue?: boolean;
	/** Source-thread actions stay alongside the shared room transcript. */
	children?: ReactNode;
}) {
	const scroll = useFollowScroll({ resetKey: roomId, resumeSignal });
	const workbench = useContext(ToolWorkbenchContext);
	const source = useContext(RoomEmailContext)?.source;
	const greeting = agent.config_json?.greeting_enabled
		? agent.config_json.greeting?.trim()
		: "";
	const entries = presentMessages(thread, workbench?.tools);
	const latestMessage = thread.at(-1);
	const liveMessage = latestMessage?.live ? latestMessage : undefined;
	const activityMessage: ConversationMessage = {
		id: "activity",
		role: "assistant",
		parts:
			liveMessage?.parts.map((part) =>
				part.type === "tool"
					? {
							...part,
							tool: workbench?.tools[part.tool.id] ?? part.tool,
						}
					: part,
			) ?? [],
		live: phase
			? { ...liveMessage?.live, phase, hasObservationIssue }
			: liveMessage?.live,
	};

	return (
		<div className="relative min-h-0 flex-1 overflow-hidden">
			<div
				aria-hidden="true"
				className="from-background pointer-events-none absolute inset-x-0 top-0 z-10 h-5 bg-gradient-to-b to-transparent"
			/>
			<section
				className="focus-visible:outline-ring size-full overflow-y-auto px-4 pt-5 pb-4 focus-visible:outline-2 focus-visible:-outline-offset-2 sm:px-5 lg:px-7"
				ref={scroll.viewportRef}
				aria-label="Conversation messages"
				// biome-ignore lint/a11y/noNoninteractiveTabindex: transcript must support keyboard scrolling
				tabIndex={0}
			>
				<div
					ref={scroll.contentRef}
					className="mx-auto flex w-full max-w-4xl flex-col"
				>
					{thread.length === 0 && isLoadingHistory && (
						<output className="text-muted-foreground flex items-center justify-center gap-2 px-5 py-12">
							<Spinner
								aria-hidden="true"
								className="size-4 motion-reduce:animate-none"
							/>
							<Muted className="text-base">
								Loading this conversation…
							</Muted>
						</output>
					)}
					{!isLoadingHistory && greeting && (
						<section
							aria-label={`Greeting from ${agent.name}`}
							className="min-w-0 space-y-2 py-4"
						>
							<P className="text-sm font-medium">{agent.name}</P>
							<Markdown
								dir="auto"
								className={cn(
									"min-w-0",
									MESSAGE_PROSE_CLASS_NAME,
								)}
							>
								{greeting}
							</Markdown>
						</section>
					)}
					{thread.length === 0 &&
						!isLoadingHistory &&
						(!greeting || source) &&
						(source ? (
							<RoomSourceWelcome source={source} />
						) : (
							<EmptyView
								title={`A fresh start with ${agent.name}`}
								action={
									<Muted className="flex items-center gap-2 text-base">
										<ShieldCheck
											aria-hidden="true"
											className="size-4"
										/>
										No previous conversation included
									</Muted>
								}
							>
								What would you like to work on?
							</EmptyView>
						))}
					{entries.map(
						({ message, parts, createdAt, dateSeparator }) => {
							return (
								<Fragment key={message.id}>
									{dateSeparator && (
										<div
											className="mt-6 flex items-center gap-4"
											data-scroll-anchor={`day-${message.id}`}
										>
											<Separator className="bg-border/50 flex-1" />
											<time
												dateTime={dateSeparator}
												className="text-muted-foreground text-xs"
											>
												{formatMessageDay(
													dateSeparator,
												)}
											</time>
											<Separator className="bg-border/50 flex-1" />
										</div>
									)}
									<MessageTimelineEntry
										message={message}
										parts={parts}
										agent={agent}
										agentImage={agentImage}
										createdAt={createdAt}
									/>
								</Fragment>
							);
						},
					)}
					<div className="min-h-10 pt-2">
						<MessageActivityPart message={activityMessage} />
					</div>
					{children}
				</div>
			</section>
			{!scroll.isFollowing && scroll.hasMoreBelow && (
				<Button
					type="button"
					variant="outline"
					size="sm"
					onClick={scroll.scrollToLatest}
					className="absolute bottom-2 left-1/2 -translate-x-1/2 shadow-sm"
				>
					<ArrowDown aria-hidden="true" />
					Latest activity
				</Button>
			)}
		</div>
	);
}
