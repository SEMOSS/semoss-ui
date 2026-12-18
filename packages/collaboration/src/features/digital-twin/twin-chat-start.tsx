import {
	ArrowLeft,
	ArrowUpRight,
	BookOpenText,
	Files,
	MessageCircle,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { FILE_PANEL_COMPONENTS } from "@semoss/panels";
import {
	Alert,
	AlertDescription,
	AlertTitle,
	Button,
	cn,
	H2,
	Markdown,
	P,
	Skeleton,
} from "@semoss/ui/next";
import { agentImageUrl } from "@/features/agents/api/agent-image";
import { CollaborationPage } from "@/features/collaboration/components/collaboration-page";
import { useCollaborationSession } from "@/features/collaboration/state/collaboration-session.context";
import { LandingChatComposer } from "@/features/daily-chat/landing-chat-composer";
import { useTwinShares } from "@/features/dashboard/dashboard.context";
import { MESSAGE_PROSE_CLASS_NAME } from "@/features/messages/components/message-prose.styles";
import { RoutineDocumentsDock } from "@/features/routines/routine-documents-dock";
import type { InsightActions } from "@/lib/pixel";
import { twinContentsPath } from "@/lib/workspace-paths";
import {
	getTwinChatWelcome,
	listSharedTwinDocuments,
	type SharedTwinDocument,
	TWIN_FILES_PATH,
} from "./api/digital-twin";
import { markTwinOpened } from "./opened-twins";
import {
	type KnowledgeFilter,
	SharedKnowledgeButton,
	SharedKnowledgePanel,
} from "./shared-twin-knowledge";
import { TwinPageCover } from "./twin-page-cover";
import { useTwinRead } from "./use-twin-read";

interface TwinChatStartProps {
	/** The twin to chat with. The composer reads the same id from the address. */
	agentId: string;
}

const NO_DOCUMENTS: readonly SharedTwinDocument[] = [];
const KNOWLEDGE_PROMPTS = [
	{
		id: "topics",
		title: "What can I ask about?",
		context:
			"What topics can you help me with? Give me a few examples from the material shared with you.",
	},
	{
		id: "decisions",
		title: "Catch me up on decisions",
		context:
			"Which decisions are mentioned in the material shared with you? Summarize them and tell me where each one came from.",
	},
];
const OWNER_PROMPTS = [
	...KNOWLEDGE_PROMPTS,
	{
		id: "add-document",
		title: "Add a document",
		context:
			"I'd like to add a document to this persona. What should I attach here, and what will others be able to see?",
	},
];
const SHARED_PROMPTS = [
	...KNOWLEDGE_PROMPTS,
	{
		id: "sources",
		title: "Find a source",
		context:
			"Which shared documents could help me get up to speed? Tell me what each one covers.",
	},
];

/**
 * Introduces the twin and its sources: to its owner with the changes they can
 * approve in chat, to anyone else with whose twin it is.
 */
export function TwinChatStart({ agentId }: TwinChatStartProps) {
	const read = useCallback(
		(actions: InsightActions) => getTwinChatWelcome(actions, agentId),
		[agentId],
	);
	const welcome = useTwinRead(read);
	const twin = welcome.data?.agent;
	const fileAccess = welcome.data?.fileAccess;
	const canAdd = fileAccess === "manage" || fileAccess === "add";
	// a shared twin's name need not say whose it is
	const sharedBy = canAdd ? undefined : welcome.data?.ownerName;
	const { profile } = useCollaborationSession().state;
	const person = profile.email || profile.id;
	const isOpened = twin !== undefined;
	const { refresh: refreshShares } = useTwinShares();
	useEffect(() => {
		if (!isOpened) return;
		markTwinOpened(person, agentId);
		// one fewer waits: the menu counts the personas shared with the person that they have not opened
		refreshShares();
	}, [isOpened, person, agentId, refreshShares]);
	// Someone the twin is shared with can see what it shares; its owner manages that elsewhere.
	// Nothing is read until the twin is open and known to be someone else's.
	const readsDocuments = isOpened && !canAdd;
	const readDocuments = useCallback(
		async (actions: InsightActions) =>
			readsDocuments ? listSharedTwinDocuments(actions, agentId) : [],
		[readsDocuments, agentId],
	);
	const documents = useTwinRead(readDocuments).data ?? NO_DOCUMENTS;
	const [openView, setOpenView] = useState<KnowledgeFilter | null>(null);
	const portrait = agentImageUrl(agentId);
	const greeting = twin?.config_json?.greeting_enabled
		? twin.config_json.greeting?.trim()
		: "";
	return (
		<CollaborationPage>
			<div className="@container/twins mx-auto flex w-full max-w-4xl flex-col gap-5">
				<Button
					asChild
					variant="ghost"
					size="sm"
					className="-ms-2 self-start pointer-coarse:min-h-11"
				>
					<Link to="/twins">
						<ArrowLeft
							aria-hidden="true"
							className="rtl:rotate-180"
						/>
						Personas
					</Link>
				</Button>
				{twin ? (
					<>
						<TwinPageCover
							twinId={agentId}
							name={twin.name}
							portrait={portrait}
						>
							{sharedBy && (
								<P className="col-span-full font-medium wrap-anywhere @lg/twins:text-lg">
									Shared by {sharedBy}
								</P>
							)}
							<P className="text-muted-foreground col-span-full max-w-prose text-sm leading-relaxed @lg/twins:text-base @lg/twins:text-inherit">
								{canAdd
									? "This persona answers questions using the emails, chats, and files you’ve shared with it."
									: "Ask this persona about the emails, chats, and files its owner chose to share."}
							</P>
							{!canAdd && (
								<SharedKnowledgeButton
									documents={documents}
									isOpen={openView !== null}
									onToggle={() =>
										setOpenView((now) =>
											now === null ? "all" : null,
										)
									}
								/>
							)}
						</TwinPageCover>
						<section
							aria-label="Start a conversation"
							className="flex min-w-0 flex-col gap-3"
						>
							<H2 className="text-xl font-semibold tracking-tight">
								Start a conversation
							</H2>
							{greeting && (
								<div className="flex min-w-0 items-start gap-3">
									<MessageCircle
										aria-hidden="true"
										className="text-muted-foreground mt-1 size-4 shrink-0"
									/>
									<Markdown
										dir="auto"
										className={cn(
											"min-w-0",
											MESSAGE_PROSE_CLASS_NAME,
										)}
									>
										{greeting}
									</Markdown>
								</div>
							)}
							<LandingChatComposer
								isAgentLocked
								starterPrompts={
									canAdd ? OWNER_PROMPTS : SHARED_PROMPTS
								}
							/>
							{!canAdd && openView && documents.length > 0 && (
								// the owner's own file dock over the twin's public folder: the list is its Library, and a file opens
								// in the same viewers beside it, read only because the server gives this person no edit access
								<div className="relative flex h-[32rem] min-h-0 flex-col">
									<RoutineDocumentsDock
										config={{
											mode: { type: "APP", app: agentId },
											rootPath: TWIN_FILES_PATH,
										}}
										components={FILE_PANEL_COMPONENTS}
										hideRails
										renderOverview={(explorer) => (
											<SharedKnowledgePanel
												documents={documents}
												filter={openView}
												onFilter={setOpenView}
												onClose={() =>
													setOpenView(null)
												}
												onOpen={
													explorer
														? (document) =>
																explorer.tree.selectItem(
																	{
																		name: document.name,
																		path: document.agentPath.slice(
																			"agent:"
																				.length,
																		),
																	},
																)
														: undefined
												}
											/>
										)}
									/>
								</div>
							)}
						</section>
						{canAdd ? (
							<section className="border-assistant/20 bg-assistant/5 flex min-w-0 items-start gap-3 rounded-xl border p-4 @lg/twins:gap-4 @lg/twins:p-5">
								<Files
									aria-hidden="true"
									className="text-assistant mt-0.5 size-5 shrink-0"
								/>
								<div className="min-w-0 space-y-1">
									<H2 className="text-base font-semibold">
										Choose What This Persona Shares
									</H2>
									<P className="max-w-prose text-sm leading-relaxed">
										{fileAccess === "manage"
											? "Ask it to add a document from this chat or stop sharing one by deleting its saved copy. You review and approve each change. Your original files stay where they are."
											: "Ask it to add a document from this chat. You review and approve each addition before anyone else can use the copy in a chat with this persona."}
									</P>
									{twin.permission === "OWNER" && (
										<Button
											asChild
											size="sm"
											variant="link"
											className="h-auto min-h-8 px-0 pointer-coarse:min-h-11"
										>
											<Link
												to={twinContentsPath(
													"files",
													agentId,
												)}
											>
												{fileAccess === "manage"
													? "View shared documents"
													: "View or remove shared documents"}{" "}
												<ArrowUpRight aria-hidden="true" />
											</Link>
										</Button>
									)}
								</div>
							</section>
						) : (
							<aside className="flex items-start gap-3 border-t py-4">
								<BookOpenText
									aria-hidden="true"
									className="text-muted-foreground mt-0.5 size-5 shrink-0"
								/>
								<div className="min-w-0 space-y-1">
									<H2 className="text-base font-semibold">
										Ask for the source
									</H2>
									<P className="text-muted-foreground max-w-prose text-sm leading-relaxed">
										Ask which shared email, conversation, or
										file supports an answer. The persona has
										no access to your own mail, calendar, or
										files unless you bring material into
										this chat.
									</P>
								</div>
							</aside>
						)}
					</>
				) : welcome.error ? (
					<Alert variant="destructive">
						<AlertTitle>
							This persona could not be opened
						</AlertTitle>
						<AlertDescription>
							It may have been deleted, or it is no longer shared
							with you. {welcome.error}
						</AlertDescription>
					</Alert>
				) : (
					<div className="flex flex-col gap-5">
						<Skeleton className="h-32 w-full @lg/twins:h-48" />
						<Skeleton className="h-7 w-48" />
						<Skeleton className="h-32 w-full" />
						<output className="sr-only">
							Loading the persona…
						</output>
					</div>
				)}
			</div>
		</CollaborationPage>
	);
}
