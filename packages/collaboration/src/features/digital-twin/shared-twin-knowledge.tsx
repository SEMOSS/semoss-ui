import { Brain, Library, Search, X } from "lucide-react";
import { type ComponentType, useMemo, useState } from "react";
import {
	Button,
	cn,
	H2,
	InputGroup,
	InputGroupAddon,
	InputGroupInput,
	P,
} from "@semoss/ui/next";
import type { SharedTwinDocument, SharedTwinFolder } from "./api/digital-twin";
import { TWIN_SOURCES } from "./twin-sources";

/** A lucide icon or a source's own logo. */
type Icon = ComponentType<{
	className?: string;
	"aria-hidden"?: boolean | "true" | "false";
}>;

/** Which documents a view shows: one kind, or all. */
export type KnowledgeFilter = SharedTwinFolder | "all";

/** The id the button points at, so a screen reader knows what it opens. */
export const SHARED_KNOWLEDGE_PANEL_ID = "shared-twin-knowledge";

const PAGE_SIZE = 25;
const FOLDERS: Record<
	SharedTwinFolder,
	{ tab: string; noun: string; icon: Icon }
> = {
	emails: {
		tab: "Emails",
		noun: "email",
		icon: TWIN_SOURCES.outlook.icon,
	},
	meetings: {
		tab: "Meetings",
		noun: "meeting",
		icon: TWIN_SOURCES.calendar.icon,
	},
	"teams-chats": {
		tab: "Teams chats",
		noun: "Teams chat",
		icon: TWIN_SOURCES["teams-chats"].icon,
	},
	files: {
		tab: "Files",
		noun: "file",
		icon: Library,
	},
};
const ORDER = Object.keys(FOLDERS) as SharedTwinFolder[];
const dateFormat = new Intl.DateTimeFormat(undefined, {
	month: "short",
	day: "numeric",
	year: "numeric",
});

function countByFolder(documents: readonly SharedTwinDocument[]) {
	const counts: Record<SharedTwinFolder, number> = {
		emails: 0,
		meetings: 0,
		"teams-chats": 0,
		files: 0,
	};
	for (const document of documents) counts[document.folder]++;
	return counts;
}

/** The question an Ask button puts in the message box; the person reviews it before sending. */
export function sharedDocumentQuestion(document: SharedTwinDocument): string {
	return `Tell me what the shared ${FOLDERS[document.folder].noun} "${document.name}" (${document.agentPath}) covers, and the key points I should know.`;
}

interface SharedKnowledgeButtonProps {
	documents: readonly SharedTwinDocument[];
	/** Whether the list below the chat is open. */
	isOpen: boolean;
	onToggle: () => void;
}

/** Opens and closes what a twin shares, below its chat. It shows only where something is shared. */
export function SharedKnowledgeButton({
	documents,
	isOpen,
	onToggle,
}: SharedKnowledgeButtonProps) {
	if (documents.length === 0) return null;
	return (
		<div className="col-span-full">
			<button
				type="button"
				aria-expanded={isOpen}
				aria-controls={SHARED_KNOWLEDGE_PANEL_ID}
				onClick={onToggle}
				className={cn(
					"inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 text-sm pointer-coarse:min-h-11",
					"bg-background text-foreground hover:bg-accent",
					"@lg/twins:border-white/40 @lg/twins:bg-white/10 @lg/twins:text-inherit @lg/twins:hover:bg-white/20",
					isOpen &&
						"border-primary bg-accent @lg/twins:border-white @lg/twins:bg-white/25",
				)}
			>
				<Brain aria-hidden="true" className="size-4" />
				What it knows
			</button>
		</div>
	);
}

interface SharedKnowledgePanelProps {
	documents: readonly SharedTwinDocument[];
	filter: KnowledgeFilter;
	onFilter: (filter: KnowledgeFilter) => void;
	onClose: () => void;
	onAsk: (document: SharedTwinDocument) => void;
}

/** What a twin shares, read only, below its chat: tabs by kind, a name search, and an Ask for each document. */
export function SharedKnowledgePanel({
	documents,
	filter,
	onFilter,
	onClose,
	onAsk,
}: SharedKnowledgePanelProps) {
	const [query, setQuery] = useState("");
	const [limit, setLimit] = useState(PAGE_SIZE);
	const counts = countByFolder(documents);
	const tabs: { filter: KnowledgeFilter; label: string; count: number }[] = [
		{ filter: "all", label: "All", count: documents.length },
		...ORDER.filter((folder) => counts[folder] > 0).map((folder) => ({
			filter: folder as KnowledgeFilter,
			label: FOLDERS[folder].tab,
			count: counts[folder],
		})),
	];
	const search = query.trim().toLocaleLowerCase();
	const matches = useMemo(
		() =>
			documents.filter(
				(document) =>
					(filter === "all" || document.folder === filter) &&
					(!search ||
						document.name.toLocaleLowerCase().includes(search)),
			),
		[documents, filter, search],
	);
	const shown = matches.slice(0, limit);
	return (
		<section
			id={SHARED_KNOWLEDGE_PANEL_ID}
			aria-labelledby={`${SHARED_KNOWLEDGE_PANEL_ID}-title`}
			className="bg-card flex min-w-0 flex-col gap-3 rounded-xl border p-4"
		>
			<div className="flex flex-wrap items-baseline justify-between gap-2">
				<H2
					id={`${SHARED_KNOWLEDGE_PANEL_ID}-title`}
					className="text-base font-semibold"
				>
					What it knows
				</H2>
				<div className="flex items-center gap-2">
					<span className="text-muted-foreground text-xs">
						Read only
					</span>
					<Button
						type="button"
						size="sm"
						variant="ghost"
						aria-label="Close what it knows"
						className="pointer-coarse:min-h-11"
						onClick={onClose}
					>
						<X aria-hidden="true" />
						Close
					</Button>
				</div>
			</div>
			<fieldset className="m-0 flex min-w-0 flex-wrap gap-1 border-0 p-0">
				<legend className="sr-only">Kind of document</legend>
				{tabs.map((tab) => (
					<Button
						key={tab.filter}
						type="button"
						size="sm"
						variant={filter === tab.filter ? "secondary" : "ghost"}
						aria-pressed={filter === tab.filter}
						className="rounded-full pointer-coarse:min-h-11"
						onClick={() => {
							onFilter(tab.filter);
							setLimit(PAGE_SIZE);
						}}
					>
						{tab.label}
						<span className="text-muted-foreground ms-1 text-xs">
							{tab.count}
						</span>
					</Button>
				))}
			</fieldset>
			<InputGroup>
				<InputGroupAddon>
					<Search aria-hidden="true" />
				</InputGroupAddon>
				<InputGroupInput
					type="search"
					aria-label="Search documents by name"
					placeholder="Search by name"
					value={query}
					onChange={(event) => {
						setQuery(event.target.value);
						setLimit(PAGE_SIZE);
					}}
				/>
			</InputGroup>
			{shown.length === 0 ? (
				<P className="text-muted-foreground py-4 text-sm">
					No documents match.
				</P>
			) : (
				<ul className="m-0 flex list-none flex-col p-0">
					{shown.map((document) => {
						const Icon = FOLDERS[document.folder].icon;
						return (
							<li
								key={document.agentPath}
								className="flex min-w-0 items-center gap-3 border-t py-2.5 first:border-t-0"
							>
								<span className="bg-muted flex size-8 shrink-0 items-center justify-center rounded-lg">
									<Icon
										aria-hidden="true"
										className="size-4"
									/>
								</span>
								<span className="flex min-w-0 flex-1 flex-col">
									<span className="text-sm wrap-anywhere">
										{document.name}
									</span>
									<span className="text-muted-foreground text-xs">
										{FOLDERS[document.folder].tab}
										{document.modified &&
											` · Modified ${dateFormat.format(document.modified)}`}
									</span>
								</span>
								<Button
									type="button"
									size="sm"
									variant="outline"
									aria-label={`Ask about ${document.name}`}
									className="shrink-0 pointer-coarse:min-h-11"
									onClick={() => onAsk(document)}
								>
									Ask
								</Button>
							</li>
						);
					})}
				</ul>
			)}
			{matches.length > shown.length && (
				<Button
					type="button"
					variant="ghost"
					size="sm"
					className="self-start"
					onClick={() => setLimit((current) => current + PAGE_SIZE)}
				>
					Show more ({matches.length - shown.length})
				</Button>
			)}
		</section>
	);
}
