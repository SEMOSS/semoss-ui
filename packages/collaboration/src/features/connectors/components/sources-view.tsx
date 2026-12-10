import { useState } from "react";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Button } from "@semoss/ui/button";
import { H2, H3, P } from "@semoss/ui/typography";
import { useOptionalCollaborationSession } from "@/features/collaboration/state/collaboration-session.context";
import { useSources } from "../hooks/use-sources";
import type { ImportedSource } from "../types";
import { EmailDraftDialog } from "./email-draft-dialog";
import { MailSearchForm } from "./mail-search-form";
import { SourcePreview } from "./source-preview";

interface SourcesViewProps {
	/** Adds a selected, validated source to the shared session; no fixture substitution. */
	onImport: (source: ImportedSource) => void;
	onDraftReply?: (source: ImportedSource) => void;
	/** Show the connect header; off where the page already owns connecting. */
	showConnect?: boolean;
}

/** Load Microsoft sources on demand and preview them before importing into Work. */
export function SourcesView({
	onImport,
	onDraftReply,
	showConnect = true,
}: SourcesViewProps) {
	const sources = useSources();
	const collaboration = useOptionalCollaborationSession();
	const [isNewDraftOpen, setIsNewDraftOpen] = useState(false);
	return (
		<div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
			{showConnect && (
				<>
					<header className="flex flex-wrap items-start justify-between gap-4">
						<div className="min-w-0">
							<H2 className="text-lg font-semibold">
								Connect your sources
							</H2>
							<P className="text-muted-foreground">
								Choose what to read, then add the useful
								conversations to Work.
							</P>
						</div>
						<Button
							type="button"
							variant="outline"
							disabled={sources.loads.connection.isLoading}
							onClick={() => void sources.connect()}
						>
							{sources.loads.connection.isLoading
								? "Connecting…"
								: "Connect Microsoft"}
						</Button>
					</header>
					{sources.loads.connection.error && (
						<Alert variant="destructive">
							<AlertDescription>
								{sources.loads.connection.error}
							</AlertDescription>
						</Alert>
					)}
					{sources.loads.connection.hasLoaded && (
						<output className="text-muted-foreground block">
							Microsoft sign-in completed. Load a source to check
							its permissions.
						</output>
					)}
				</>
			)}
			<section
				className="border-border bg-background rounded-lg border p-4"
				aria-label="Outlook email"
			>
				<div className="mb-4 flex flex-wrap items-start justify-between gap-4">
					<div>
						<H3 className="text-base font-medium">Outlook email</H3>
						<P className="text-muted-foreground">
							Choose a date range to load up to 20 messages. Read
							a message to load its text.
						</P>
					</div>
					<Button
						type="button"
						variant="outline"
						onClick={() => setIsNewDraftOpen(true)}
					>
						New draft
					</Button>
				</div>
				{sources.loads.mail.hasLoaded && (
					<div className="mb-3 flex flex-wrap items-center gap-2">
						<P className="text-muted-foreground text-sm">
							{sources.lastUpdated
								? `Last checked ${new Date(sources.lastUpdated).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })} · Updates every 30 seconds`
								: "Email loaded"}
						</P>
						<Button
							type="button"
							variant="ghost"
							size="sm"
							disabled={sources.loads.mail.isLoading}
							onClick={sources.refreshMail}
						>
							Refresh email
						</Button>
					</div>
				)}
				<MailSearchForm
					folders={sources.folders}
					isLoading={sources.loads.mail.isLoading}
					onSearch={sources.loadMail}
				/>
				{sources.loads.mail.error && (
					<Alert className="mt-4" variant="destructive">
						<AlertDescription>
							{sources.loads.mail.error}
						</AlertDescription>
					</Alert>
				)}
				{sources.folderError && (
					<Alert className="mt-4">
						<AlertDescription>
							{sources.folderError}
						</AlertDescription>
					</Alert>
				)}
				<output className="text-muted-foreground mt-4 block text-sm">
					{sources.loads.mail.isLoading
						? "Loading email headers…"
						: sources.loads.mail.hasLoaded
							? `${sources.mail.length} messages loaded. This is a limited result set.`
							: "Email is loaded only when you ask."}
				</output>
				<ul className="divide-border mt-2 divide-y">
					{sources.mail
						.filter(
							(mail) =>
								!collaboration?.state.deletedSourceIds?.includes(
									mail.uid,
								),
						)
						.map((mail) => (
							<li
								key={mail.uid}
								className="flex flex-wrap items-center gap-4 py-3"
							>
								<div className="min-w-0 flex-1">
									<P className="font-medium break-words">
										{mail.subject || "Untitled email"}
									</P>
									<P className="text-muted-foreground break-words">
										{mail.from || "Sender unavailable"}
										{mail.unread ? " · Unread" : ""}
										{mail.hasAttachments
											? " · Attachments"
											: ""}
									</P>
								</div>
								<Button
									type="button"
									variant="outline"
									size="sm"
									disabled={sources.loads.selection.isLoading}
									aria-label={`Read ${mail.subject || "email"}`}
									onClick={() =>
										void sources.selectMail(mail.uid)
									}
								>
									Read
								</Button>
							</li>
						))}
				</ul>
			</section>
			<div className="grid gap-6 lg:grid-cols-2">
				<section
					className="border-border bg-background min-w-0 rounded-lg border p-4"
					aria-label="Teams chats"
				>
					<H3 className="text-base font-medium">Teams chats</H3>
					<P className="text-muted-foreground">
						Load up to 20 chats. Selecting a chat reads its latest
						30 messages.
					</P>
					<Button
						type="button"
						variant="outline"
						className="mt-4"
						disabled={sources.loads.teams.isLoading}
						onClick={() => void sources.loadTeams()}
					>
						{sources.loads.teams.isLoading
							? "Loading chats…"
							: "Load Teams chats"}
					</Button>
					{sources.loads.teams.error && (
						<Alert className="mt-4" variant="destructive">
							<AlertDescription>
								{sources.loads.teams.error}
							</AlertDescription>
						</Alert>
					)}
					<output className="text-muted-foreground mt-2 block text-sm">
						{sources.loads.teams.hasLoaded
							? `${sources.chats.length} chats loaded.`
							: ""}
					</output>
					<ul className="divide-border mt-2 divide-y">
						{sources.chats.map((chat) => (
							<li
								key={chat.id}
								className="flex items-center gap-4 py-3"
							>
								<P className="min-w-0 flex-1 break-words">
									{chat.displayName ||
										chat.topic ||
										"Teams chat"}
								</P>
								<Button
									type="button"
									variant="outline"
									size="sm"
									disabled={sources.loads.selection.isLoading}
									aria-label={`Read ${chat.displayName || chat.topic || "chat"}`}
									onClick={() =>
										void sources.selectChat(chat)
									}
								>
									Read
								</Button>
							</li>
						))}
					</ul>
				</section>
				<section
					className="border-border bg-background min-w-0 rounded-lg border p-4"
					aria-label="Outlook calendar"
				>
					<H3 className="text-base font-medium">Outlook calendar</H3>
					<P className="text-muted-foreground">
						Up to 30 events in the next 7 days. Selecting an event
						loads its details.
					</P>
					<Button
						type="button"
						variant="outline"
						className="mt-4"
						disabled={sources.loads.calendar.isLoading}
						onClick={() => void sources.loadCalendar()}
					>
						{sources.loads.calendar.isLoading
							? "Loading events…"
							: "Load calendar"}
					</Button>
					{sources.loads.calendar.error && (
						<Alert className="mt-4" variant="destructive">
							<AlertDescription>
								{sources.loads.calendar.error}
							</AlertDescription>
						</Alert>
					)}
					<output className="text-muted-foreground mt-2 block text-sm">
						{sources.loads.calendar.hasLoaded
							? `${sources.events.length} events loaded.`
							: ""}
					</output>
					<ul className="divide-border mt-2 divide-y">
						{sources.events.map((event) => (
							<li
								key={event.id}
								className="flex items-center gap-4 py-3"
							>
								<P className="min-w-0 flex-1 break-words">
									{event.subject || "Untitled event"}
								</P>
								<Button
									type="button"
									variant="outline"
									size="sm"
									disabled={sources.loads.selection.isLoading}
									aria-label={`Read ${event.subject || "event"}`}
									onClick={() =>
										void sources.selectEvent(event.id)
									}
								>
									Read
								</Button>
							</li>
						))}
					</ul>
				</section>
			</div>
			{sources.loads.selection.error && (
				<Alert variant="destructive">
					<AlertDescription>
						{sources.loads.selection.error}
					</AlertDescription>
				</Alert>
			)}
			<output className="text-muted-foreground block text-sm">
				{sources.loads.selection.isLoading
					? "Reading the selected source…"
					: ""}
			</output>
			{sources.selected && (
				<SourcePreview
					key={`${sources.selected.sourceKind}:${sources.selected.nativeId}`}
					source={sources.selected}
					isLoading={sources.loads.selection.isLoading}
					onImport={onImport}
					onDraftReply={
						onDraftReply
							? () => {
									if (sources.selected)
										onDraftReply(sources.selected);
								}
							: undefined
					}
				/>
			)}
			<P className="text-muted-foreground">
				Imported sources stay in this session. Asking about them in a
				chat stores the selected context in the backend conversation.
				Source permissions and saved conversations are separate from
				local filing edits.
			</P>
			<EmailDraftDialog
				isOpen={isNewDraftOpen}
				onOpenChange={setIsNewDraftOpen}
				mode="new"
			/>
		</div>
	);
}
