import { MoveDownIcon, MoveUpIcon, TriangleAlertIcon } from "lucide-react";
import { observer } from "mobx-react-lite";
import React, { useCallback, useContext, useEffect, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import type { MCPToolResponse } from "@semoss/sdk";
import { ChatGeneratingIndicator } from "@semoss/shared";
import {
	Button,
	cn,
	Muted,
	P,
	ScrollArea,
	Separator,
	Tooltip,
	TooltipContent,
	TooltipTrigger,
	toast,
} from "@semoss/ui/next";
import { useStoreSelector } from "@semoss/utility/react/use-store-selector";
import { InputMessage } from "@/components/message/input-message";
import { ResponseMessage } from "@/components/message/response-message";
import { RoomInput, type SendButtonState } from "@/components/room/room-input";
import { useFileDrag } from "@/contexts/file-drag-context";
import { AgentQueueSteerMessage } from "@/features/agent-queue/agent-queue-steer-message";
import { ConversationScrollContext } from "@/features/conversation/conversation-scroll.context";
import { ModelRouterAttribution } from "@/features/conversation/model-router-attribution";
import { useChat } from "@/hooks/use-chat";
import { useGracefulErrors } from "@/hooks/use-graceful-errors";
import { decideAgentToolAction } from "@/stores/message/agent-harness";
import type { InputMessageStore } from "@/stores/message/input-message.store";
import { ResponseMessageStore } from "@/stores/message/response-message.store";
import type { RoomStore } from "@/stores/room/room.store";
import { isAskExecutionMode } from "@/utility/mcp-utils";
import { RoomCompactionIndicator } from "./room-compaction-indicator";
import { RoomGreeting } from "./room-greeting";
import { RoomSuggestions } from "./room-suggestions";

const SCROLL_THRESHOLD = 150;

interface RoomContentProps {
	/** Room to load */
	room: RoomStore;
}

/**
 * A room's conversation and its composer
 */
export const RoomContent = observer(({ room }: RoomContentProps) => {
	const { chat } = useChat();
	const { t } = useTranslation("room");
	const { t: tChat } = useTranslation("chat");
	const { getGracefulErrorMessage } = useGracefulErrors();
	const { isDragging } = useFileDrag();
	const [scrollEle, setScrollEle] = useState<HTMLDivElement | null>(null);
	const [contentEle, setContentEle] = useState<HTMLDivElement | null>(null);
	const [contentHeight, setContentHeight] = useState(0);
	const [showScrollup, setShowScrollup] = useState(false);
	const [showScrolldown, setShowScrolldown] = useState(false);
	const [isScrollLocked, setIsScrollLocked] = useState(false);

	// While the room's agent works, or messages wait for it, a message sent
	// now waits too instead of starting a turn
	const hasQueued = useStoreSelector(
		room.agentQueue,
		(queue) =>
			queue.activeRun !== null ||
			queue.waiting.length > 0 ||
			queue.started.length > 0,
	);
	const isAgentBusy =
		room.mode === "agent" && (room.hasActiveAgentRun || hasQueued);

	/**
	 * Functions
	 */
	const handlePrompt = async (prompt: string, files: File[]) => {
		// ask the room, which saves its options first — let errors propagate
		// so room-input can restore files
		await room.askMessage(prompt, files);

		// An agent run can change the room's tools on the server and only
		// resolves once the run is over, so re-sync the options then,
		// preserving workspace MCPs that are only held in memory. A chat turn
		// re-syncs when its last tool result is saved instead. Skipped when the
		// turn just errored (e.g. a cancel that failed to persist) — a
		// successful sync clears the room's error state, which would otherwise
		// wipe the message the user just needs to see.
		if (room.mode === "agent" && !room.error) {
			await room.syncRoomOptions();
		}

		return true;
	};

	/**
	 * Compact messages in the room
	 */
	const handleCompactMessages = async (
		strategy?: "TOOL_PRUNE" | "SUMMARY" | "AUTO",
	) => {
		try {
			const result = await room.compactMessages(strategy);
			if (result === "skipped") {
				toast.info(t("settings.compactSkipped"));
			} else {
				toast.success(t("settings.compactSuccess"));
			}
		} catch {
			toast.error(t("settings.compactError"));
		}
	};

	// the room header floats over the conversation and blurs once it scrolls
	const reportConversationScrolled = useContext(ConversationScrollContext);

	/**
	 * Handle scroll events to detect user scrolling
	 */
	const handleScroll = useCallback(() => {
		// the effect that calls this only does so once the element exists
		if (!scrollEle) return;

		reportConversationScrolled?.(scrollEle.scrollTop > 0);

		// show scroll up if near the top
		if (scrollEle.scrollTop > SCROLL_THRESHOLD) {
			setShowScrollup(true);
		} else {
			setShowScrollup(false);
		}

		// Check if user is at the bottom
		const isAtBottom =
			scrollEle.scrollHeight -
				scrollEle.scrollTop -
				scrollEle.clientHeight <=
			SCROLL_THRESHOLD;

		// show scroll down if not at bottom
		if (isAtBottom) {
			setShowScrolldown(false);
			// Unlock scroll when user scrolls back to bottom
			setIsScrollLocked(false);
		} else {
			setShowScrolldown(true);
			// Lock scroll when user scrolls away from bottom
			setIsScrollLocked(true);
		}
	}, [scrollEle, reportConversationScrolled]);

	/**
	 * Scroll to target position based on direction
	 */
	const scrollToTarget = useCallback(
		(target: number = 0) => {
			if (!scrollEle) {
				return;
			}

			scrollEle.scrollTo({
				top: target,
				behavior: "smooth",
			});
		},
		[scrollEle],
	);

	/**
	 * Effects
	 */

	// create a listener to process messages from the room
	useEffect(() => {
		const returningBrowserTools = new Set<string>();
		const handleMessage = async (
			event: MessageEvent<{
				type: "SMSS_EXEC_TOOL";
				tool: MCPToolResponse;
			}>,
		) => {
			try {
				if (event.data?.type !== "SMSS_EXEC_TOOL") {
					return;
				}

				const tool = event.data.tool;

				const liveTool = room.getTool(tool.id);
				if (
					event.origin === window.location.origin &&
					event.source &&
					event.source !== window &&
					tool.roomId === room.roomId &&
					liveTool &&
					tool.message === liveTool.message?.id &&
					tool.tool_status === "success" &&
					liveTool.json._meta?.SMSS_MCP_UI?.resourceURI ===
						"system://browser-automation/"
				) {
					let outcome: Record<string, unknown> | null = null;
					try {
						const parsed = JSON.parse(tool.response);
						if (
							parsed?.saved === true &&
							parsed.returnToPlayground === true
						)
							outcome = parsed;
					} catch {
						// The generic tool handler also accepts plain-text results.
					}

					if (outcome) {
						if (returningBrowserTools.has(tool.id)) return;
						returningBrowserTools.add(tool.id);
						try {
							if (liveTool.pendingAction) {
								await decideAgentToolAction(
									liveTool,
									"respond",
									outcome,
								);
							} else if (liveTool.message) {
								await liveTool.message.saveToolExecution(
									liveTool,
									tool.response,
									"success",
									tool.executedParameters ?? {},
								);
								if (liveTool.status !== "SUCCESS") {
									throw new Error(
										"Browser tool completion failed",
									);
								}
							}
							liveTool.closeTool();
						} catch {
							toast.error(
								"Recording saved, but Playground could not complete the tool.",
							);
						} finally {
							returningBrowserTools.delete(tool.id);
						}
						return;
					}
				}

				// An agent-run tool paused on a decision must resume through
				// the AGENT_RUN_ACTION row.
				if (liveTool?.pendingAction) {
					const isCancelled =
						tool.tool_status === "cancelled" ||
						tool.tool_status === "paused";
					await decideAgentToolAction(
						liveTool,
						isCancelled ? "reject" : "submit",
						tool.executedParameters ?? {},
					);
					return;
				}

				room.processTool(
					tool.message,
					tool.id,
					tool.response,
					// "paused" is retired — fold any legacy iframe status into cancelled
					tool.tool_status === "paused"
						? "cancelled"
						: tool.tool_status,
					tool.executedParameters ?? {},
				);
			} catch {
				// noop
			}
		};

		window.addEventListener("message", handleMessage);

		return () => {
			window.removeEventListener("message", handleMessage);
		};
	}, [room]);

	// Initial scroll to bottom when scroll element is first available
	useEffect(() => {
		if (!scrollEle) {
			return;
		}

		setIsScrollLocked(false);
		requestAnimationFrame(() => {
			scrollEle.scrollTop = scrollEle.scrollHeight;
		});
	}, [scrollEle]);

	const isAnyMessageStreaming = room.history.some(
		(msg) => msg instanceof ResponseMessageStore && msg.isThinking,
	);

	// Scroll once when an active stream settles. Scheduling from the transition
	// itself prevents a stale completion request from being consumed by a later,
	// unrelated resize such as the user opening a grouped tool.
	const wasMessageStreamingRef = React.useRef(false);
	useEffect(() => {
		const wasMessageStreaming = wasMessageStreamingRef.current;
		wasMessageStreamingRef.current = isAnyMessageStreaming;

		if (isAnyMessageStreaming || !wasMessageStreaming || !scrollEle) {
			return;
		}

		setIsScrollLocked(false);
		const frame = requestAnimationFrame(() => {
			scrollEle.scrollTo({
				top: scrollEle.scrollHeight,
				behavior: "smooth",
			});
		});

		return () => cancelAnimationFrame(frame);
	}, [isAnyMessageStreaming, scrollEle]);

	// Auto-scroll to bottom when content grows (streaming), unless user has scrolled away intentionally
	// biome-ignore lint/correctness/useExhaustiveDependencies: contentHeight is used as a trigger
	useEffect(() => {
		if (!scrollEle || isScrollLocked) {
			return;
		}

		// Only auto-scroll if actively streaming to avoid jumping after completion
		if (!isAnyMessageStreaming) {
			return;
		}

		requestAnimationFrame(() => {
			scrollEle.scrollTop = scrollEle.scrollHeight;
		});
	}, [scrollEle, isScrollLocked, contentHeight, isAnyMessageStreaming]);

	/**
	 * Set up scroll event listener
	 */
	useEffect(() => {
		if (!scrollEle) {
			return;
		}

		// Throttle scroll events for better performance
		let ticking = false;

		const throttledHandleScroll = () => {
			if (!ticking) {
				requestAnimationFrame(() => {
					handleScroll();
					ticking = false;
				});
				ticking = true;
			}
		};

		scrollEle.addEventListener("scroll", throttledHandleScroll, {
			passive: true,
		});

		// Initial check
		handleScroll();

		return () => {
			scrollEle.removeEventListener("scroll", throttledHandleScroll);
		};
	}, [scrollEle, handleScroll]);

	/**
	 * Set up content listener
	 */
	useEffect(() => {
		if (!contentEle) {
			return;
		}

		// observe content height changes
		const observer = new ResizeObserver(() => {
			if (contentEle) {
				setContentHeight(contentEle.clientHeight);
			}
		});

		observer.observe(contentEle);

		return () => {
			observer.disconnect();
		};
	}, [contentEle]);

	/**
	 * Constants
	 */
	const isAutoExecutingTools = ((): boolean => {
		// Check the latest response message for auto-executing tools
		if (!room.latestResponseMessage) {
			return false;
		}

		return room.latestResponseMessage.parts.some((part) => {
			if (part.type !== "TOOL_CALL") {
				return false;
			}
			const tool = room.getTool(part.toolCall.id);
			return (
				!!tool &&
				tool.json._meta?.SMSS_MCP_EXECUTION === "auto" &&
				(tool.status === "INITIAL" || tool.status === "LOADING")
			);
		});
	})();

	// Count of ask-mode tools on the latest response genuinely waiting on the
	// user to click into them — not auto tools (they don't need a click), and
	// not ask tools that already resolved (SUCCESS/ERROR/CANCELLED) or are
	// already running (LOADING) after being clicked.
	const waitingAskToolCount = (() => {
		if (!room.latestResponseMessage) {
			return 0;
		}

		return room.latestResponseMessage.parts.filter((part) => {
			if (part.type !== "TOOL_CALL") {
				return false;
			}
			const tool = room.getTool(part.toolCall.id);
			return (
				!!tool &&
				tool.status === "INITIAL" &&
				isAskExecutionMode(tool.json._meta?.SMSS_MCP_EXECUTION)
			);
		}).length;
	})();

	const showLoadingState =
		room.isLoading ||
		room.latestResponseMessage.isThinking ||
		isAutoExecutingTools;

	// Whether the turn's newest response is visibly streaming: its last part
	// is text or reasoning, or a tool call still coming in (which shows its
	// own spinner). The content is its own sign of progress, so the generating
	// indicator only covers the waits with nothing arriving on screen: before
	// the first token, while tools run, and between tool steps. Read off the
	// tail rather than isThinking, which an agent run turns off as soon as
	// its first item arrives.
	const isStreamingContent = (() => {
		const tail = room.tail;
		if (!(tail instanceof ResponseMessageStore)) {
			return false;
		}
		const lastPart = tail.parts[tail.parts.length - 1];
		if (lastPart?.type === "TEXT") {
			return lastPart.text.trim().length > 0;
		}
		if (lastPart?.type === "THINKING") {
			return lastPart.thinking.length > 0;
		}
		if (lastPart?.type === "TOOL_CALL") {
			return !!room.getTool(lastPart.toolCall.id)?.isStreamingPlaceholder;
		}
		return false;
	})();

	// An agent run can be stopped once it has started; until then (the short
	// wait for RunAgent to answer) a plain spinner stands in for a Stop button
	// that would have nothing to stop.
	const sendState: SendButtonState = room.isCancelling
		? "loading"
		: room.canCancel
			? "stop"
			: showLoadingState
				? room.mode === "agent"
					? "loading"
					: "stop"
				: "send";

	// A response that's actively generating with nothing to show yet — no
	// text, tool calls, media, or even real thinking content — renders as
	// no entry at all; ChatGeneratingIndicator covers that window instead,
	// so it never mounts as its own block only to fold away again the
	// moment it gets its first tool call. The instant any real content
	// exists (including thinking) it gets its own entry immediately.
	const isPendingResponse = (
		m: InputMessageStore | ResponseMessageStore,
	): boolean =>
		m.type === "OUTPUT" &&
		m.isThinking &&
		!m.hasVisibleContent &&
		!m.parts.some(
			(part) => part.type === "THINKING" && part.thinking.length > 0,
		);

	// Folds a run of tool-only responses up into the response preceding them.
	const roomHistoryEntries = (() => {
		interface Entry {
			message: InputMessageStore | ResponseMessageStore;
			subsequentTools: ResponseMessageStore[];
		}
		let anchor: Entry | null = null;

		return room.history.reduce<Entry[]>((entries, m) => {
			// What the person sent while the agent worked shows where the
			// agent read it, though the tool results that hold it stay hidden
			if (m.type === "INPUT" && m.steers.length > 0) {
				entries.push({ message: m, subsequentTools: [] });
				anchor = null;
				return entries;
			}

			if (!m.visible) {
				return entries;
			}

			if (isPendingResponse(m)) {
				return entries;
			}

			// A settled empty response is only meaningful as a direct reply
			// to a user turn. When its nearest non-hidden ancestor is
			// another response — e.g. the empty assistant message the
			// backend commits after a stopped tool phase — it's just
			// noise, so skip it. (Still-thinking placeholders are left
			// alone so a streaming post-tool reply isn't hidden.)
			if (
				m.type === "OUTPUT" &&
				!m.hasVisibleContent &&
				!m.isThinking &&
				// the reply that ends a stopped or failed run says so, also
				// when the run wrote nothing after a message it read
				!m.ornaments?.agentRunStatus &&
				m.findAncestor((a) => a.visible)?.type === "OUTPUT"
			) {
				return entries;
			}

			if (m.type === "OUTPUT" && m.shouldFoldUp && anchor) {
				anchor.subsequentTools.push(m);
				return entries;
			}

			const entry: Entry = { message: m, subsequentTools: [] };
			anchor = m.type === "OUTPUT" ? entry : null;
			entries.push(entry);
			return entries;
		}, []);
	})();

	return (
		<div
			className={cn(
				"bg-background @container flex h-full w-full min-w-0 flex-col border-2 border-transparent",
				isDragging && "border-primary",
			)}
		>
			<div className="relative w-full flex-1 overflow-hidden">
				<ScrollArea
					// Force Radix's table-display viewport wrapper to block so wide content can't push the column past the viewport width
					className="h-full w-full overflow-hidden [&_[data-slot=scroll-area-viewport]>div]:block!"
					viewportRef={(ele) => {
						setScrollEle(ele);
					}}
				>
					<div
						ref={(ele) => {
							setContentEle(ele);
						}}
					>
						<div className="mx-auto box-content flex max-w-3xl flex-col gap-4 px-4 pt-20 pb-6 md:pt-17 @md:px-6">
							{room.agentGreeting && (
								<RoomGreeting
									room={room}
									greeting={room.agentGreeting}
								/>
							)}
							{roomHistoryEntries.map(
								({ message: m, subsequentTools }) => {
									// a message the agent read mid-run
									const steers =
										m.type === "INPUT" ? m.steers : [];
									const showModelName = (() => {
										// the tool results that hold it are not a turn
										if (steers.length > 0) return false;
										// find the most recent ancestor that actually has a model
										const ancestor = m.findAncestor(
											(a) => !!a.modelId,
										);
										// If no ancestor has a model, show the model name for this message
										if (!ancestor) return true;
										// Only show the model name if it's different from the ancestor's model to reduce clutter
										return m.modelId !== ancestor.modelId;
									})();

									return (
										<React.Fragment key={m.key}>
											{showModelName && (
												<div className="relative mb-4 flex flex-col items-center justify-center">
													<Muted className="bg-background z-10 px-2 text-xs leading-normal">
														{m.ornaments.modelName}
													</Muted>
													<Separator className="absolute top-1/2" />
												</div>
											)}
											{steers.map((steer) => (
												<AgentQueueSteerMessage
													key={steer.runId}
													steer={steer}
												/>
											))}
											{m.type === "INPUT" &&
												steers.length === 0 && (
													<InputMessage
														room={room}
														message={m}
													/>
												)}
											{m.type === "OUTPUT" && (
												<ResponseMessage
													room={room}
													message={m}
													subsequentTools={
														subsequentTools
													}
												/>
											)}

											{m.type === "OUTPUT" && (
												<ModelRouterAttribution
													routing={
														m.ornaments.routing
													}
												/>
											)}
											{subsequentTools.map(
												(toolMessage) => (
													<ModelRouterAttribution
														key={toolMessage.key}
														routing={
															toolMessage
																.ornaments
																.routing
														}
													/>
												),
											)}

											{m.type === "OUTPUT" && (
												<RoomCompactionIndicator
													message={m}
												/>
											)}
										</React.Fragment>
									);
								},
							)}
							<div className="-mt-4">
								<ChatGeneratingIndicator
									active={
										(showLoadingState &&
											!isStreamingContent) ||
										waitingAskToolCount > 0
									}
									overrideMessage={
										waitingAskToolCount > 0
											? tChat(
													"response.completeToolsAsk",
													{
														count: waitingAskToolCount,
													},
												)
											: undefined
									}
								/>
							</div>
							{room.theme.featureFlags?.enableSuggestions && (
								<RoomSuggestions room={room} />
							)}
						</div>
						{room.error ? (
							<div className="border-destructive/50 bg-destructive/5 text-destructive mx-auto flex w-full max-w-3xl items-center gap-3 rounded-lg border p-3 text-sm shadow-sm">
								<div className="flex h-10 w-10 items-center justify-center rounded-full">
									<TriangleAlertIcon
										aria-hidden="true"
										className="size-6"
									/>
								</div>
								<P>{getGracefulErrorMessage(room.error)}</P>
							</div>
						) : null}
					</div>
				</ScrollArea>

				{showScrollup && (
					<Tooltip>
						<TooltipTrigger asChild>
							<span className="absolute end-4 top-16 z-50 md:top-14">
								<Button
									size="icon-sm"
									variant={"outline"}
									onClick={() => scrollToTarget(0)}
									aria-label={t("content.scrollToTop")}
									className="shadow-lg"
								>
									<MoveUpIcon aria-hidden="true" />
								</Button>
							</span>
						</TooltipTrigger>
						<TooltipContent>
							{t("content.scrollToTop")}
						</TooltipContent>
					</Tooltip>
				)}

				{showScrolldown && (
					<Tooltip>
						<TooltipTrigger asChild>
							<span className="absolute end-4 bottom-4 z-50">
								<Button
									size="icon-sm"
									variant={"outline"}
									onClick={() => {
										scrollToTarget(contentHeight);
									}}
									aria-label={t("content.scrollToBottom")}
									className="shadow-lg"
								>
									<MoveDownIcon aria-hidden="true" />
								</Button>
							</span>
						</TooltipTrigger>
						<TooltipContent>
							{t("content.scrollToBottom")}
						</TooltipContent>
					</Tooltip>
				)}
			</div>
			<div className="flex w-full shrink-0 flex-col px-4 py-4 @md:px-6">
				<div className="mx-auto flex w-full max-w-3xl flex-col">
					<RoomInput
						predefinedPrompts={room.options.predefinedPrompts}
						className="max-h-72 min-h-24"
						isLoading={showLoadingState}
						model={room.model}
						room={room}
						setModel={(model) => {
							room.setModel(model);
							chat.setSelectedModel(model);
						}}
						options={room.options}
						onMcpChange={(mcp) =>
							room.setOptions({
								...room.options,
								mcp,
							})
						}
						onPrompt={handlePrompt}
						queue={
							room.mode === "agent" ? room.agentQueue : undefined
						}
						onQueue={isAgentBusy ? room.queueMessage : undefined}
						hasOutstandingTools={
							room.latestResponseMessage.hasUnfinishedTools
						}
						sendState={sendState}
						onStop={room.cancelActiveJob}
						onCompact={handleCompactMessages}
						excludeCommandIds={[
							// A room's mode is fixed at creation — never let an
							// existing room switch into agent-harness mid-chat.
							"agent-harness",
						]}
					/>
				</div>
			</div>
		</div>
	);
});
