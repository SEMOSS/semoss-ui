import { useEffect, useId, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import {
	type AgentQueueStore,
	getQueuedAgentRunState,
	type QueuedAgentRun,
} from "@semoss/sdk";
import { useAgentQueue } from "@semoss/sdk/react";
import { Button } from "@semoss/ui/button";
import { Item, ItemActions, ItemContent } from "@semoss/ui/item";
import { Muted } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";

/** How long a removal that did not happen stays written out. */
const FAILURE_VISIBLE_MS = 10000;

export interface ChatWaitingMessagesProps {
	/** The room's queue. This list keeps it current while it is mounted. */
	queue: AgentQueueStore;

	/**
	 * What the room's agent is called inside a sentence, such as "the
	 * assistant" or its name. Left out, "the agent" in the reader's language.
	 */
	agentName?: string;

	/**
	 * Called once a message was removed, for the chat to move focus back to
	 * its composer: the button that had it is gone.
	 */
	onRemoved?: () => void;

	/** Classes for the list's box, applied only while it shows something. */
	className?: string;
}

/**
 * The words of a waiting message. A rich one is markup, read here as text
 * only; nothing in it is run or shown as markup.
 */
const toPlainText = (message: QueuedAgentRun): string =>
	message.userContentFormat
		? (new DOMParser().parseFromString(message.input, "text/html").body
				.textContent ?? "")
		: message.input;

/**
 * The messages a person sent while the room's agent worked, shown above the
 * chat's composer until each is read, starts or is removed: its words, how
 * it stands, and a button that removes it. Every change is announced once to
 * screen readers. Renders nothing visible while no message waits.
 */
export const ChatWaitingMessages = ({
	queue,
	agentName,
	onRemoved,
	className,
}: ChatWaitingMessagesProps) => {
	const { t } = useTranslation("transcript");
	const snapshot = useAgentQueue(queue);
	const id = useId();

	const agent = agentName ?? t("queue.agent");
	// both forms: a sentence can start with the agent
	const names = {
		agent: agent,
		Agent: agent.charAt(0).toLocaleUpperCase() + agent.slice(1),
	};

	const notice = snapshot.notice;
	const failureId =
		notice?.kind.startsWith("NOT_REMOVED") === true ? notice.id : null;

	// a removal that did not happen is also written out, for a while
	const [hiddenFailureId, setHiddenFailureId] = useState<number | null>(null);
	useEffect(() => {
		if (failureId === null) {
			return;
		}
		const timer = window.setTimeout(
			() => setHiddenFailureId(failureId),
			FAILURE_VISIBLE_MS,
		);
		return () => window.clearTimeout(timer);
	}, [failureId]);
	const isFailureShown = failureId !== null && failureId !== hiddenFailureId;

	const hasWaiting = snapshot.waiting.length > 0;
	const isLoadFailed = snapshot.status === "ERROR";

	return (
		<div
			className={cn(
				(hasWaiting || isFailureShown || isLoadFailed) &&
					cn("flex flex-col gap-1", className),
			)}
		>
			{/* keyed by the notice, so the same words twice are said twice */}
			<div role="status" aria-live="polite" className="sr-only">
				{notice ? (
					<span key={notice.id}>
						{t(`queue.notice.${notice.kind}`, names)}
					</span>
				) : null}
			</div>
			{hasWaiting ? (
				<section
					aria-labelledby={`${id}-title`}
					className="flex flex-col gap-1"
				>
					<h3
						id={`${id}-title`}
						className="text-foreground px-1 text-xs font-medium"
					>
						{t("queue.title")}
					</h3>
					<ul className="flex max-h-48 flex-col gap-1 overflow-y-auto">
						{snapshot.waiting.map((message) => {
							const state = getQueuedAgentRunState(
								message,
								snapshot,
							);
							const textId = `${id}-${message.runId}`;
							return (
								<Item
									key={message.runId}
									variant="outline"
									size="sm"
									render={<li />}
								>
									<span
										aria-hidden="true"
										className={cn(
											"size-2 shrink-0 rounded-full",
											state === "STALLED"
												? "bg-destructive"
												: "bg-primary animate-pulse",
										)}
									/>
									<ItemContent className="gap-0.5">
										<p
											id={textId}
											className="line-clamp-2 text-sm break-words whitespace-pre-wrap"
										>
											{toPlainText(message)}
										</p>
										<Muted
											className={cn(
												state === "STALLED" &&
													"text-destructive",
											)}
										>
											{t(`queue.state.${state}`, names)}
										</Muted>
									</ItemContent>
									<ItemActions>
										<Button
											type="button"
											variant="ghost"
											size="sm"
											className="pointer-coarse:min-h-11"
											aria-label={t("queue.removeLabel")}
											aria-describedby={textId}
											disabled={state === "REMOVING"}
											onClick={() => {
												void queue
													.remove(message.runId)
													.then((isRemoved) => {
														if (isRemoved) {
															onRemoved?.();
														}
													});
											}}
										>
											{t("queue.remove")}
										</Button>
									</ItemActions>
								</Item>
							);
						})}
					</ul>
				</section>
			) : null}
			{isFailureShown && notice ? (
				<p className="text-destructive px-1 text-xs">
					{t(`queue.notice.${notice.kind}`, names)}
				</p>
			) : null}
			{isLoadFailed ? (
				<p className="text-destructive px-1 text-xs">
					{t("queue.loadError")}
				</p>
			) : null}
		</div>
	);
};
