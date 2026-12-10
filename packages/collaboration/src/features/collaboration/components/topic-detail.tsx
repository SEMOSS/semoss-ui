import {
	ArrowLeft,
	ChevronDown,
	ListChecks,
	LockKeyhole,
	Plus,
	Search,
	X,
} from "lucide-react";
import { lazy, Suspense, useId, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { Badge } from "@semoss/ui/badge";
import { Button, buttonVariants } from "@semoss/ui/button";
import { Card } from "@semoss/ui/card";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "@semoss/ui/collapsible";
import { Label } from "@semoss/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@semoss/ui/popover";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@semoss/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@semoss/ui/tabs";
import { H2, H3, P, Small } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import { TopicSessions } from "@/features/dashboard/topic-sessions";
import { lexicon } from "@/lib/lexicon";
import { givenFirst } from "@/lib/person-name";
import { topicContentsPath } from "@/lib/workspace-paths";
import { useWorkUpdates } from "../live/work-updates.context";
import { useCollaborationSession } from "../state/collaboration-session.context";
import { memoriesAbout } from "../state/memory";
import { topicTone } from "../topic-tone";
import { CollaborationPage } from "./collaboration-page";
import { CollaborationPageHeader } from "./collaboration-page-header";
import { CollaborationSurface } from "./collaboration-surface";
import { collaborationTabsStyles } from "./collaboration-tabs.styles";
import { MemoryList } from "./memory-list";
import { PersonAvatar } from "./person-avatar";
import { PersonGlobalBadges } from "./person-global-badges";
import { TextEntryForm } from "./text-entry-form";
import { TopicActions } from "./topic-actions";
import { TopicEditor } from "./topic-editor";
import { TopicFiles } from "./topic-files";
import { TopicFolders } from "./topic-folders";
import { TopicIgnoredPeople } from "./topic-ignored-people";
import { TopicMatchesDialog } from "./topic-matches-dialog";
import { TopicPeoplePopover } from "./topic-people-popover";
import { TopicPersonMenu } from "./topic-person-menu";
import { TopicThreadRow } from "./topic-thread-row";
import { WorkItems } from "./work-items-list";

const LandingChatComposer = lazy(() =>
	import("@/features/daily-chat/landing-chat-composer").then((module) => ({
		default: module.LandingChatComposer,
	})),
);

// people groups in reading order, with the one action each membership allows
const MEMBERSHIPS = [
	{
		state: "member",
		title: "In this topic",
		action: "Remove",
		next: "removed",
	},
	{ state: "suggested", title: "Suggested", action: "Add", next: "member" },
	{ state: "removed", title: "Removed", action: "Restore", next: "member" },
] as const;

const cardClassName = "min-w-0 gap-0 overflow-hidden p-0 shadow-none";
// the context column is plain sections on the page, ruled apart; only the work list is boxed
const asideHeaderClassName =
	"flex min-w-0 flex-wrap items-center justify-between gap-3 pb-3";
const contextHeadingClassName = "font-display font-semibold text-base";
// suggested people past this many sit behind "Show more"
const SUGGESTED_PREVIEW = 3;
const hintClassName =
	"block font-normal text-muted-foreground text-xs leading-5";
// a member row's controls stay out of the way until the row is hovered or focused
const memberControlClassName =
	"text-muted-foreground pointer-fine:opacity-0 pointer-fine:group-focus-within/person:opacity-100 pointer-fine:group-hover/person:opacity-100";

/** The tab a link back to the topic asks for in its state; Work items otherwise. */
function returnTab(state: unknown): string {
	return typeof state === "object" &&
		state !== null &&
		"tab" in state &&
		(state.tab === "threads" ||
			state.tab === "sessions" ||
			state.tab === "files")
		? state.tab
		: "work";
}

/** One topic workspace for actions, threads, sessions, linked files, and editable context. */
export function TopicDetail() {
	const { topicId } = useParams();
	const fieldId = useId();
	const { state, dispatch } = useCollaborationSession();
	const [isEditing, setIsEditing] = useState(false);
	const navigate = useNavigate();
	const location = useLocation();
	// the add-or-remove page comes back to the tab it was opened from
	const [tab, setTab] = useState(() => returnTab(location.state));
	const [isMatchReviewOpen, setIsMatchReviewOpen] = useState(false);
	const [isResortOpen, setIsResortOpen] = useState(false);
	const updates = useWorkUpdates();
	const editButtonRef = useRef<HTMLButtonElement>(null);
	// the button that opened the review, for focus on close; a click does not focus it in Safari
	const matchTriggerRef = useRef<HTMLElement | null>(null);
	const [showAllSuggested, setShowAllSuggested] = useState(false);
	const topic = state.topics.find((candidate) => candidate.id === topicId);
	const canStartAssistant =
		topic?.status === "active" || topic?.status === "dormant";
	const topicMemories = memoriesAbout(state.memories, {
		type: "topic",
		id: topicId ?? "",
	});
	const [areNotesOpen, setAreNotesOpen] = useState(topicMemories.length > 0);
	if (!topic)
		return (
			<CollaborationSurface
				header={<CollaborationPageHeader title="Topic unavailable" />}
			>
				<div className="flex flex-col items-start gap-4 p-6">
					<P className="text-muted-foreground">
						This topic is not available.
					</P>
					<Link
						to="/work/topics"
						className={buttonVariants({ variant: "outline" })}
					>
						All topics
					</Link>
				</div>
			</CollaborationSurface>
		);
	const threads = state.threads.filter((thread) =>
		thread.topicLinks.some((link) => link.topicId === topic.id),
	);
	const members = topic.people.filter((person) => person.state === "member");
	const accountName =
		state.accounts.find((account) => account.id === topic.accountId)
			?.name || "No account";
	// the server scores active and dormant topics; samples and isolated pages have no server to ask
	const canFindConversations =
		Boolean(updates) && !topic.isSample && canStartAssistant;
	// the server only links a chat to a saved topic that is active or dormant
	const canManageChats = !topic.isSample && canStartAssistant;
	// the server keeps a saved topic's file links
	const canManageFiles = !topic.isSample;
	const files = topic.files ?? [];
	// the menu returns focus to its own trigger; a button passes itself
	const openMatchReview = (trigger?: HTMLElement) => {
		matchTriggerRef.current = trigger ?? null;
		setIsMatchReviewOpen(true);
	};
	// the full page for adding and removing by hand, opened on the mailbox, the chats or OneDrive
	const manageButton = (label: string, place?: string) => (
		<Link
			to={topicContentsPath(topic.id, place)}
			className={cn(
				buttonVariants({ variant: "outline", size: "sm" }),
				"pointer-coarse:min-h-11",
			)}
		>
			<ListChecks aria-hidden="true" />
			{label}
		</Link>
	);

	return (
		<CollaborationPage>
			<Link
				to="/work/topics"
				className="text-muted-foreground hover:text-foreground focus-visible:outline-ring mb-4 inline-flex items-center gap-1.5 rounded-sm text-sm focus-visible:outline-2 focus-visible:outline-offset-2"
			>
				<ArrowLeft aria-hidden="true" className="size-4" />
				Topics
			</Link>
			<CollaborationPageHeader
				titleClassName="font-semibold"
				layoutClassName="flex-col md:flex-row"
				title={
					<span className="flex min-w-0 items-center gap-3">
						<span
							aria-hidden="true"
							className={cn(
								"mt-2.5 size-3 shrink-0 self-start rounded-full",
								topicTone(topic.id),
							)}
						/>
						<span className="min-w-0 break-words">
							{topic.name}
						</span>
					</span>
				}
				description={
					topic.description ? (
						<Button
							ref={editButtonRef}
							variant="ghost"
							aria-label={`${topic.description}: Edit topic`}
							className="text-muted-foreground hover:text-foreground h-auto min-h-6 max-w-full justify-start p-0 pl-6 text-left font-normal whitespace-normal hover:bg-transparent"
							onClick={(event) => {
								editButtonRef.current = event.currentTarget;
								setIsEditing(true);
							}}
						>
							<span className="line-clamp-2">
								{topic.description}
							</span>
						</Button>
					) : undefined
				}
				actions={
					<>
						{/* a topic with no threads yet starts by finding the conversations that fit it */}
						{canFindConversations && threads.length === 0 && (
							<Button
								type="button"
								className="pointer-coarse:min-h-11"
								onClick={(event) =>
									openMatchReview(event.currentTarget)
								}
							>
								<Search aria-hidden="true" />
								Find conversations
							</Button>
						)}
						<TopicActions
							topic={topic}
							threadCount={threads.length}
							onEdit={() => {
								editButtonRef.current = null;
								setIsEditing(true);
							}}
							onManageThreads={() =>
								navigate(topicContentsPath(topic.id))
							}
							onManageChats={
								canManageChats
									? () =>
											navigate(
												topicContentsPath(
													topic.id,
													"chats",
												),
											)
									: undefined
							}
							onManageFiles={
								canManageFiles
									? () =>
											navigate(
												topicContentsPath(
													topic.id,
													"onedrive",
												),
											)
									: undefined
							}
							onResort={
								canFindConversations && threads.length > 0
									? () => {
											matchTriggerRef.current = null;
											setIsResortOpen(true);
										}
									: undefined
							}
							onFindConversations={
								canFindConversations
									? () => openMatchReview()
									: undefined
							}
						/>
					</>
				}
			>
				{(topic.isSample || topic.status !== "active") && (
					<div className="ml-6 flex flex-wrap items-center gap-2">
						{topic.status !== "active" && (
							<Badge variant="outline" className="capitalize">
								{topic.status}
							</Badge>
						)}
						{topic.isSample && (
							<Badge variant="secondary">Sample</Badge>
						)}
					</div>
				)}
			</CollaborationPageHeader>
			<div className="grid min-w-0 grid-cols-1 items-start gap-5 xl:grid-cols-3">
				<div className="min-w-0 space-y-6 xl:col-span-2">
					<Card className={cardClassName}>
						<Tabs
							value={tab}
							onValueChange={setTab}
							className="gap-0"
						>
							<div className="flex flex-wrap items-center gap-3 border-b px-4 py-3 md:px-5">
								<TabsList
									aria-label="Topic sections"
									className={collaborationTabsStyles.list}
								>
									<TabsTrigger
										value="work"
										className={
											collaborationTabsStyles.trigger
										}
									>
										Work items
									</TabsTrigger>
									<TabsTrigger
										value="threads"
										className={
											collaborationTabsStyles.trigger
										}
									>
										Threads
									</TabsTrigger>
									<TabsTrigger
										value="sessions"
										className={
											collaborationTabsStyles.trigger
										}
									>
										{lexicon.chats}
									</TabsTrigger>
									<TabsTrigger
										value="files"
										className={
											collaborationTabsStyles.trigger
										}
									>
										Files
									</TabsTrigger>
								</TabsList>
								{tab === "threads" && threads.length > 0 && (
									<div className="ml-auto flex flex-wrap items-center justify-end gap-2">
										{canFindConversations && (
											<Button
												type="button"
												variant="outline"
												size="sm"
												className="pointer-coarse:min-h-11"
												onClick={(event) =>
													openMatchReview(
														event.currentTarget,
													)
												}
											>
												<Search aria-hidden="true" />
												Find conversations
											</Button>
										)}
										{manageButton("Add or remove")}
									</div>
								)}
								{tab === "sessions" && canManageChats && (
									<div className="ml-auto">
										{manageButton("Add or remove", "chats")}
									</div>
								)}
								{tab === "files" &&
									canManageFiles &&
									files.length > 0 && (
										<div className="ml-auto">
											{manageButton(
												"Add or remove",
												"onedrive",
											)}
										</div>
									)}
							</div>
							<TabsContent value="work" className="mt-0 p-3">
								<WorkItems topicId={topic.id} />
							</TabsContent>
							<TabsContent value="threads" className="mt-0">
								{/* the tab already says Threads; this line only counts them */}
								{threads.length > 0 && (
									<P className="text-muted-foreground px-4 py-3 text-sm tabular-nums md:px-5">
										{threads.length}{" "}
										{threads.length === 1
											? "thread"
											: "threads"}
									</P>
								)}
								{threads.length ? (
									<ul
										aria-label="Topic threads"
										className="divide-border divide-y border-t"
									>
										{threads.map((thread) => (
											<TopicThreadRow
												key={thread.id}
												thread={thread}
												topicId={topic.id}
											/>
										))}
									</ul>
								) : (
									<div className="flex flex-col items-start gap-3 px-5 py-4">
										<P className="text-muted-foreground text-sm">
											{canFindConversations
												? "No threads in this topic yet. Let Brain find the conversations that fit it, or pick them yourself."
												: "No threads in this topic yet. Pick the conversations that belong here."}
										</P>
										<div className="flex flex-wrap gap-2">
											{canFindConversations && (
												<Button
													type="button"
													variant="outline"
													size="sm"
													className="pointer-coarse:min-h-11"
													onClick={(event) =>
														openMatchReview(
															event.currentTarget,
														)
													}
												>
													<Search aria-hidden="true" />
													Find conversations
												</Button>
											)}
											{manageButton("Add threads")}
										</div>
									</div>
								)}
							</TabsContent>
							<TabsContent value="sessions" className="mt-0">
								{tab === "sessions" && (
									<TopicSessions topicId={topic.id} />
								)}
							</TabsContent>
							<TabsContent value="files" className="mt-0">
								<TopicFiles
									files={files}
									emptyAction={
										canManageFiles
											? manageButton(
													"Add files",
													"onedrive",
												)
											: undefined
									}
								/>
							</TabsContent>
						</Tabs>
					</Card>
					<section
						aria-label="Ask Your Digital Twin About This Topic"
						className="space-y-3"
					>
						<div className="space-y-1">
							<H2 className="font-display text-base font-semibold">
								Ask about this topic
							</H2>
							<P className="text-muted-foreground text-sm">
								{canStartAssistant
									? "Ask about this topic's work, people, and emails."
									: "Set this topic to Active or Dormant to start a chat."}
							</P>
						</div>
						{canStartAssistant && (
							<Suspense
								fallback={
									<output>
										Loading your Digital Twin...
									</output>
								}
							>
								<LandingChatComposer topicId={topic.id} />
							</Suspense>
						)}
					</section>
				</div>
				<aside
					aria-label="Topic context"
					className="divide-border min-w-0 divide-y xl:pt-1 [&>section]:py-6 [&>section:first-of-type]:pt-0"
				>
					<section aria-labelledby={`${fieldId}-people`}>
						<div>
							<div className={asideHeaderClassName}>
								<div className="flex items-center gap-3">
									<H2
										id={`${fieldId}-people`}
										className={contextHeadingClassName}
									>
										People
									</H2>
									<Small className="text-muted-foreground font-normal tabular-nums">
										{members.length}
									</Small>
								</div>
								<TopicPeoplePopover topic={topic} />
							</div>
							<div className="space-y-4">
								{MEMBERSHIPS.map(
									({
										state: membership,
										title,
										action,
										next,
									}) => {
										const rows = topic.people.filter(
											(person) =>
												person.state === membership,
										);
										const hidden =
											membership === "suggested" &&
											!showAllSuggested
												? rows.length -
													SUGGESTED_PREVIEW
												: 0;
										if (
											!rows.length &&
											membership !== "member"
										)
											return null;
										return (
											<section
												key={membership}
												className="space-y-3"
											>
												<H3
													className={
														membership === "member"
															? "sr-only"
															: "text-sm font-medium"
													}
												>
													{title}
												</H3>
												<div>
													{rows
														.slice(
															0,
															hidden > 0
																? SUGGESTED_PREVIEW
																: undefined,
														)
														.map((member) => {
															const personThreads =
																threads.filter(
																	(thread) =>
																		thread.participants.some(
																			(
																				participant,
																			) =>
																				participant.personId ===
																				member.personId,
																		),
																).length;
															const person =
																state.people.find(
																	(
																		candidate,
																	) =>
																		candidate.id ===
																		member.personId,
																);
															return (
																person && (
																	<div
																		key={
																			person.id
																		}
																		className="group/person flex items-center gap-3 py-1"
																	>
																		<PersonAvatar
																			name={
																				person.name
																			}
																			initials={
																				person.initials
																			}
																			email={
																				person.email
																			}
																		/>
																		<div className="min-w-0 flex-1">
																			<Link
																				className="text-sm font-medium break-words hover:underline"
																				to={`/brain/people/${encodeURIComponent(person.id)}`}
																			>
																				{givenFirst(
																					person.name,
																				)}
																			</Link>
																			{member.vip && (
																				<Badge
																					variant="secondary"
																					className="ml-2"
																				>
																					Topic
																					VIP
																				</Badge>
																			)}
																			<PersonGlobalBadges
																				person={
																					person
																				}
																			/>
																			<Small className="text-muted-foreground block text-xs leading-5 font-normal">
																				{(membership ===
																					"suggested" &&
																					member.reason) ||
																					`On ${personThreads} ${personThreads === 1 ? "thread" : "threads"}`}
																				<span>
																					{member.role
																						? ` \u00b7 ${member.role}`
																						: ""}
																				</span>
																			</Small>
																		</div>
																		{membership ===
																			"member" && (
																			<TopicPersonMenu
																				topic={
																					topic
																				}
																				personId={
																					person.id
																				}
																				name={givenFirst(
																					person.name,
																				)}
																				className={cn(
																					memberControlClassName,
																					"pointer-fine:data-popup-open:opacity-100",
																				)}
																			/>
																		)}
																		<Button
																			variant="ghost"
																			size="sm"
																			className={cn(
																				"font-normal",
																				// Remove stays out of the way until the row is hovered; Add and Restore are the decision
																				membership ===
																					"member" &&
																					memberControlClassName,
																			)}
																			onClick={() =>
																				dispatch(
																					{
																						type: "topic.person",
																						topicId:
																							topic.id,
																						personId:
																							person.id,
																						state: next,
																					},
																				)
																			}
																		>
																			{
																				action
																			}
																		</Button>
																	</div>
																)
															);
														})}
													{!rows.length && (
														<Small className="text-muted-foreground text-xs font-normal">
															No one added yet.
														</Small>
													)}
													{hidden > 0 && (
														<Button
															variant="ghost"
															size="sm"
															className="text-muted-foreground mt-1 -ml-2 font-normal"
															onClick={() =>
																setShowAllSuggested(
																	true,
																)
															}
														>
															Show {hidden} more
														</Button>
													)}
												</div>
											</section>
										);
									},
								)}
								<TopicIgnoredPeople topic={topic} />
							</div>
						</div>
					</section>
					<section aria-labelledby={`${fieldId}-assistant-context`}>
						<div>
							<div className={asideHeaderClassName}>
								<H2
									id={`${fieldId}-assistant-context`}
									className={contextHeadingClassName}
								>
									Your Digital Twin
								</H2>
							</div>
							<div className="space-y-3">
								<div className="flex items-center justify-between gap-2">
									<H3 className="text-sm font-medium">
										Keywords
									</H3>
									<Popover>
										<PopoverTrigger
											render={
												<Button
													variant="ghost"
													size="icon-sm"
													aria-label="Add keyword"
													className="text-muted-foreground"
												>
													<Plus aria-hidden="true" />
												</Button>
											}
										/>
										<PopoverContent
											align="end"
											aria-label="Add keyword"
										>
											<TextEntryForm
												label="Add keyword"
												onSave={(text) =>
													dispatch({
														type: "topic.save",
														topic: {
															id: topic.id,
															keywords: [
																...new Set([
																	...topic.keywords,
																	text,
																]),
															],
														},
													})
												}
											/>
										</PopoverContent>
									</Popover>
								</div>
								{topic.keywords.length > 0 && (
									<div className="flex flex-wrap gap-2">
										{topic.keywords.map((word) => (
											<Badge
												key={word}
												variant="outline"
												className="max-w-full gap-1 pr-1 font-normal break-all whitespace-normal"
											>
												{word}
												<Button
													type="button"
													aria-label={`Remove keyword ${word}`}
													onClick={() =>
														dispatch({
															type: "topic.save",
															topic: {
																id: topic.id,
																keywords:
																	topic.keywords.filter(
																		(
																			item,
																		) =>
																			item !==
																			word,
																	),
															},
														})
													}
													variant="ghost"
													size="icon-sm"
													className="text-muted-foreground size-6 rounded-full"
												>
													<X
														className="size-3"
														aria-hidden="true"
													/>
												</Button>
											</Badge>
										))}
									</div>
								)}
								<P className="text-muted-foreground text-sm leading-relaxed">
									{topic.keywords.length
										? "New threads that match are filed here."
										: "Add keywords so new threads are filed here on their own."}
								</P>
								{topic.calendarSeries.length > 0 && (
									<div className="space-y-1 border-t pt-3">
										<Small className={hintClassName}>
											Calendar series
										</Small>
										{topic.calendarSeries.map((series) => (
											<P
												key={series}
												className="text-sm break-words"
											>
												{series}
											</P>
										))}
									</div>
								)}
								<TopicFolders
									topicId={topic.id}
									folders={topic.folders ?? []}
									isSample={topic.isSample}
								/>
								<Collapsible
									open={areNotesOpen}
									onOpenChange={setAreNotesOpen}
									className="border-t pt-3"
								>
									<CollapsibleTrigger
										render={
											<Button
												variant="ghost"
												size="sm"
												className="group -ml-2 font-medium"
											>
												<ChevronDown
													aria-hidden="true"
													className="-rotate-90 group-data-panel-open:rotate-0"
												/>
												Notes for Your Digital Twin
											</Button>
										}
									/>
									<CollapsibleContent
										keepMounted
										className="space-y-3 pt-2"
									>
										<MemoryList
											memories={topicMemories}
											emptyText="Notes here help your Digital Twin with this topic and its threads."
											addLabel="New note"
											about={{
												type: "topic",
												id: topic.id,
											}}
											isSample={topic.isSample}
										/>
										<Small className={hintClassName}>
											Notes are used in chats and threads
											linked to this topic.
										</Small>
									</CollapsibleContent>
								</Collapsible>
							</div>
						</div>
					</section>
					<section aria-labelledby={`${fieldId}-settings`}>
						<H2
							id={`${fieldId}-settings`}
							className={cn(contextHeadingClassName, "pb-3")}
						>
							Topic settings
						</H2>
						<div className="flex flex-wrap items-center gap-1">
							<Label
								htmlFor={`${fieldId}-topic-status`}
								className="sr-only"
							>
								Topic status
							</Label>
							<Select
								items={[
									{ value: "active", label: "Active" },
									{ value: "dormant", label: "Dormant" },
									{ value: "archived", label: "Archived" },
									{ value: "suggested", label: "Suggested" },
								]}
								value={topic.status}
								onValueChange={(status) => {
									if (
										status === "active" ||
										status === "dormant" ||
										status === "archived"
									)
										dispatch({
											type: "topic.save",
											topic: { id: topic.id, status },
										});
								}}
							>
								<SelectTrigger
									id={`${fieldId}-topic-status`}
									className="text-muted-foreground hover:bg-muted hover:text-foreground h-8 w-auto gap-2 border-0 bg-transparent px-2 shadow-none dark:bg-transparent"
								>
									<span
										aria-hidden="true"
										className={cn(
											"size-2 shrink-0 rounded-full",
											topic.status === "active"
												? "bg-success"
												: topic.status === "suggested"
													? "bg-warning"
													: "bg-muted-foreground",
										)}
									/>
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									<SelectItem value="active">
										Active
									</SelectItem>
									<SelectItem value="dormant">
										Dormant
									</SelectItem>
									<SelectItem value="archived">
										Archived
									</SelectItem>
									{topic.status === "suggested" && (
										<SelectItem value="suggested">
											Suggested
										</SelectItem>
									)}
								</SelectContent>
							</Select>
							<Button
								variant="ghost"
								size="sm"
								aria-label={`${topic.kind} \u00b7 ${accountName}: Edit topic kind and account`}
								className="text-muted-foreground h-auto min-h-8 max-w-full font-normal"
								onClick={(event) => {
									editButtonRef.current = event.currentTarget;
									setIsEditing(true);
								}}
							>
								<LockKeyhole
									aria-hidden="true"
									className="text-muted-foreground shrink-0"
								/>
								<span className="min-w-0 text-left break-words whitespace-normal">
									<span className="capitalize">
										{topic.kind}
									</span>{" "}
									{"\u00b7"} {accountName}
								</span>
								<ChevronDown
									aria-hidden="true"
									className="text-muted-foreground shrink-0"
								/>
							</Button>
						</div>
					</section>
				</aside>
			</div>
			{isEditing && (
				<TopicEditor
					returnFocusRef={editButtonRef}
					topic={topic}
					onClose={() => setIsEditing(false)}
					onFindConversations={
						canFindConversations
							? () => openMatchReview()
							: undefined
					}
				/>
			)}
			{updates && canFindConversations && (
				<TopicMatchesDialog
					// an edit to what Brain matches on starts the review over
					key={`${topic.name}\n${topic.description}\n${topic.accountId ?? ""}`}
					topic={topic}
					updates={updates}
					open={isMatchReviewOpen}
					onOpenChange={setIsMatchReviewOpen}
					returnFocusRef={matchTriggerRef}
				/>
			)}
			{updates && canFindConversations && (
				<TopicMatchesDialog
					key={`resort
${topic.name}
${topic.description}
${topic.accountId ?? ""}`}
					mode="resort"
					topic={topic}
					updates={updates}
					open={isResortOpen}
					onOpenChange={setIsResortOpen}
					returnFocusRef={matchTriggerRef}
				/>
			)}
		</CollaborationPage>
	);
}
