import { ArrowUpRight, Search } from "lucide-react";
import { useContext, useEffect, useId, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { Button } from "@semoss/ui/button";
import {
	Command,
	CommandEmpty,
	CommandGroup,
	CommandInput,
	CommandItem,
	CommandList,
} from "@semoss/ui/command";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@semoss/ui/dialog";
import { Label } from "@semoss/ui/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@semoss/ui/select";
import type { MailSearchFilters } from "@/features/connectors/types";
import { DashboardContext } from "@/features/dashboard/dashboard.context";
import { appPortalPath } from "@/features/dashboard/dashboard-app-api";
import { eventStart } from "@/features/dashboard/dashboard-calendar";
import {
	searchWorkspaceRecords,
	useWorkspaceSearch,
	type WorkspaceSearchResult,
} from "@/features/dashboard/use-workspace-search";
import { lexicon } from "@/lib/lexicon";
import { searchResultPath } from "../api/collaboration-search";
import { useCollaborationSearch } from "../api/use-collaboration-search";
import { useCollaborationSession } from "../state/collaboration-session.context";

// Pages that left the sidebar stay one search away
const GO_TO = [
	{
		id: "home",
		label: lexicon.today,
		detail: "What needs you today",
		path: "/",
	},
	{
		id: "everything",
		label: lexicon.everything,
		detail: "Every open, waiting and done item",
		path: "/work",
	},
	{
		id: "topics",
		label: "Topics",
		detail: "All your topics",
		path: "/work/topics",
	},
	{
		id: "filing",
		label: "Review",
		detail: "Check how mail is filed into topics",
		path: "/brain",
	},
	{
		id: "unassigned",
		label: "Unassigned",
		detail: "Conversations with no topic yet",
		path: "/brain/threads?filter=needs",
	},
	{
		id: "people",
		label: "People",
		detail: "Who you work with",
		path: "/brain/people",
	},
	{
		id: "memory",
		label: "Memory",
		detail: "What your Digital Twin remembers",
		path: "/brain/memory",
	},
	{
		id: "sources",
		label: "Connections",
		detail: "Microsoft 365, automatic updates and adding items",
		path: "/brain/sources",
	},
	{
		id: "settings",
		label: lexicon.settings,
		detail: "Profile, rules and data",
		path: "/settings",
	},
];

const groups: WorkspaceSearchResult["group"][] = [
	"Go to",
	"Chats",
	"Threads",
	"People",
	"Topics",
	"Calendar",
	"Email",
	"Apps",
];

/** One keyboard command surface across conversations, work, and connected sources. */
export function CollaborationSearch({
	paletteOnly = false,
}: {
	paletteOnly?: boolean;
}) {
	const dashboard = useContext(DashboardContext);
	const { state } = useCollaborationSession();
	const navigate = useNavigate();
	const [localOpen, setLocalOpen] = useState(false);
	const isOpen = dashboard?.isSearchOpen ?? localOpen;
	const setIsOpen = dashboard?.setIsSearchOpen ?? setLocalOpen;
	const [query, setQuery] = useState("");
	const [days, setDays] = useState<MailSearchFilters["sinceDays"]>(7);
	const didNavigate = useRef(false);
	useEffect(() => {
		if (isOpen) didNavigate.current = false;
	}, [isOpen]);
	const windowId = useId();
	const saved = useCollaborationSearch(query, isOpen);
	const remote = useWorkspaceSearch(
		dashboard?.actions ?? null,
		query,
		isOpen,
		state.settings.sourcesJson.email === true,
		days,
	);
	useEffect(() => {
		const handleKey = (event: KeyboardEvent) => {
			if (
				(event.metaKey || event.ctrlKey) &&
				event.key.toLowerCase() === "k" &&
				!event.repeat &&
				!event.isComposing
			) {
				event.preventDefault();
				setIsOpen(true);
			}
		};
		window.addEventListener("keydown", handleKey);
		return () => window.removeEventListener("keydown", handleKey);
	}, [setIsOpen]);
	const term = query.trim().toLocaleLowerCase();
	const errors = [
		...remote.errors,
		...(saved.error ? [`Saved records: ${saved.error}`] : []),
		...(dashboard?.calendar.error
			? [`Calendar: ${dashboard.calendar.error}`]
			: []),
	];
	const goTo = GO_TO.filter(
		(entry) =>
			!term ||
			`${entry.label} ${entry.detail}`.toLocaleLowerCase().includes(term),
	).map((entry): WorkspaceSearchResult => ({ ...entry, group: "Go to" }));
	const entries: WorkspaceSearchResult[] = term
		? [
				...goTo,
				...remote.chats,
				...searchWorkspaceRecords(state, query, false),
				...saved.entries.map(
					(entry): WorkspaceSearchResult => ({
						id: `${entry.kind}:${entry.id}`,
						label: entry.name,
						detail: `${entry.kind === "thread" ? "Thread" : entry.kind === "person" ? "Person" : "Topic"}${entry.detail ? ` \u00b7 ${entry.detail}` : ""}`,
						group:
							entry.kind === "thread"
								? "Threads"
								: entry.kind === "person"
									? "People"
									: "Topics",
						path: searchResultPath(entry),
					}),
				),
				...(dashboard?.calendar.data ?? [])
					.filter((event) =>
						`${event.subject} ${event.organizerName} ${event.location}`
							.toLocaleLowerCase()
							.includes(term),
					)
					.map(
						(event): WorkspaceSearchResult => ({
							id: `event:${event.id}`,
							label: event.subject || "Untitled meeting",
							detail:
								eventStart(event)?.toLocaleString() ??
								"Upcoming meeting",
							group: "Calendar",
							source: { kind: "calendar", id: event.id },
						}),
					),
				...remote.mail.map(
					(mail): WorkspaceSearchResult => ({
						id: `mail:${mail.uid}`,
						label: mail.subject || "Untitled email",
						detail: mail.from || "Outlook",
						group: "Email",
						source: { kind: "email", id: mail.uid },
					}),
				),
				...(dashboard?.layout.preferences.widgets ?? [])
					.filter(
						(widget) =>
							widget.kind === "app" &&
							widget.title.toLocaleLowerCase().includes(term),
					)
					.map(
						(widget): WorkspaceSearchResult => ({
							id: widget.id,
							label: widget.title,
							detail: "Pinned app",
							group: "Apps",
							appId: widget.appId,
						}),
					),
			]
		: [
				...goTo,
				...(dashboard?.history.rooms ?? []).slice(0, 8).map(
					(room): WorkspaceSearchResult => ({
						id: room.roomId,
						label: room.roomName || "Untitled chat",
						detail: "Recent chat",
						group: "Chats",
						roomId: room.roomId,
					}),
				),
			];
	function select(entry: WorkspaceSearchResult): void {
		didNavigate.current = true;
		setIsOpen(false);
		if (entry.path) void navigate(entry.path);
		else if (entry.roomId) void dashboard?.openRoom(entry.roomId);
		else if (entry.source) dashboard?.setSource(entry.source);
		else if (entry.appId)
			window.open(
				appPortalPath(entry.appId),
				"_blank",
				"noopener,noreferrer",
			);
	}
	return (
		<Dialog
			open={isOpen}
			onOpenChange={(open) => {
				didNavigate.current = false;
				setIsOpen(open);
			}}
		>
			{!paletteOnly && (
				<DialogTrigger
					render={
						<Button variant="ghost" aria-label="Search">
							<Search aria-hidden="true" />
							Search
						</Button>
					}
				/>
			)}
			<DialogContent
				className="gap-0 overflow-hidden p-0 sm:max-w-2xl"
				finalFocus={() => {
					if (!didNavigate.current && !paletteOnly) return true;
					const trigger = [
						...document.querySelectorAll<HTMLButtonElement>(
							'button[aria-label="Search"], button[aria-label="Open navigation"]',
						),
					].find((button) => button.getClientRects().length > 0);
					return didNavigate.current
						? document.querySelector<HTMLElement>("main")
						: (dashboard?.searchReturnFocus.current?.isConnected
								? dashboard.searchReturnFocus.current
								: trigger) ||
								document.querySelector<HTMLElement>("main");
				}}
			>
				<DialogHeader className="sr-only">
					<DialogTitle>Search</DialogTitle>
					<DialogDescription>
						Find chats, actions, people, topics, calendar entries,
						email, and pinned apps.
					</DialogDescription>
				</DialogHeader>
				<Command shouldFilter={false} label="Search">
					<CommandInput
						aria-label="Search"
						placeholder="Search mail, chats, people and topics..."
						value={query}
						onValueChange={setQuery}
						className="pr-10"
					/>
					<CommandList className="max-h-96 p-2">
						<CommandEmpty>
							{remote.isLoading || saved.status === "loading"
								? "Searching..."
								: errors.length > 0
									? "Some searches failed. Retry below."
									: "No matching items. Try another name or keyword."}
						</CommandEmpty>
						{groups.map((group) => {
							const matches = entries.filter(
								(entry) => entry.group === group,
							);
							return matches.length > 0 ? (
								<CommandGroup key={group} heading={group}>
									{matches.map((entry) => (
										<CommandItem
											key={entry.id}
											value={entry.id}
											onSelect={() => select(entry)}
											className="min-h-11 items-start gap-3 py-3"
										>
											<div className="min-w-0 flex-1">
												<p className="font-medium break-words">
													{entry.label}
												</p>
												<p className="text-muted-foreground line-clamp-1 text-xs">
													{entry.detail}
												</p>
											</div>
											<ArrowUpRight
												aria-hidden="true"
												className="mt-1 size-4"
											/>
										</CommandItem>
									))}
								</CommandGroup>
							) : null;
						})}
						{saved.hasMore && (
							<CommandItem
								value="more-saved-records"
								disabled={saved.status === "loading"}
								onSelect={saved.loadMore}
							>
								Load more saved records
							</CommandItem>
						)}
						{remote.hasMore && (
							<CommandItem
								value="more-chats"
								disabled={remote.isLoading}
								onSelect={remote.more}
							>
								Load more matching chats
							</CommandItem>
						)}
					</CommandList>
				</Command>
				{(remote.isLoading || saved.status === "loading") && (
					<output className="text-muted-foreground px-4 py-2 text-xs">
						Searching connected records...
					</output>
				)}
				{errors.length > 0 && (
					<div
						role="alert"
						className="space-y-1 border-t p-3 text-sm"
					>
						{errors.map((error) => (
							<p key={error}>{error}</p>
						))}
						<Button
							size="sm"
							variant="outline"
							onClick={() => {
								remote.retry();
								if (saved.status === "error") saved.retry();
								dashboard?.calendar.refresh();
							}}
						>
							Retry search
						</Button>
					</div>
				)}
				<div className="bg-muted/30 text-muted-foreground flex flex-wrap items-center gap-2 border-t p-3 text-xs">
					<span className="min-w-0 flex-1">
						{saved.status === "ready" || saved.entries.length > 0
							? `${saved.entries.length} of ${saved.total} saved matches`
							: "Saved conversations, people, and topics"}
						{state.settings.sourcesJson.calendar
							? " \u00b7 Up to 30 events this week"
							: " \u00b7 Calendar disconnected"}
						{state.settings.sourcesJson.email
							? " \u00b7 Outlook sender/subject, up to 20 per query"
							: " \u00b7 Outlook disconnected"}
					</span>
					<Label htmlFor={windowId} className="text-xs">
						Email window
					</Label>
					<Select
						items={[1, 7, 30, 90].map((value) => ({
							value: String(value),
							label: `${value} days`,
						}))}
						value={String(days)}
						onValueChange={(value) => {
							const next = Number(value);
							if (
								next === 1 ||
								next === 7 ||
								next === 30 ||
								next === 90
							)
								setDays(next);
						}}
					>
						<SelectTrigger id={windowId} className="w-28">
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							{[1, 7, 30, 90].map((value) => (
								<SelectItem key={value} value={String(value)}>
									{value} days
								</SelectItem>
							))}
						</SelectContent>
					</Select>
				</div>
			</DialogContent>
		</Dialog>
	);
}
