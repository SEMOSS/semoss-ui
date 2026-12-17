import { Brain, FileText, Search, X } from "lucide-react";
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
const FOLDERS: Record<SharedTwinFolder, { tab: string; icon: Icon }> = {
	emails: {
		tab: "Emails",
		icon: TWIN_SOURCES.outlook.icon,
	},
	meetings: {
		tab: "Meetings",
		icon: TWIN_SOURCES.calendar.icon,
	},
	"teams-chats": {
		tab: "Teams chats",
		icon: TWIN_SOURCES["teams-chats"].icon,
	},
	files: {
		tab: "Files",
		icon: FileText,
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
	/** Opens one document to read; left out while nothing can show it, which leaves the rows unpressable. */
	onOpen?: (document: SharedTwinDocument) => void;
}

/** What a twin shares, read only, below its chat: tabs by kind, a name search, and each document opens to read. */
export function SharedKnowledgePanel({
	documents,
	filter,
	onFilter,
	onClose,
	onOpen,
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
			className="flex h-full min-h-0 min-w-0 flex-col gap-3 overflow-y-auto p-4"
		>
			<div className="flex flex-wrap items-baseline justify-between gap-2">
				<H2
					id={`${SHARED_KNOWLEDGE_PANEL_ID}-title`}
					className="text-base font-semibold"
				>
					What it knows
				</H2>
				<div className="flex items-center gap-2">
					<Button
						type="button"
						size="icon-sm"
						variant="ghost"
						aria-label="Close what it knows"
						className="pointer-coarse:size-11"
						onClick={onClose}
					>
						<X aria-hidden="true" />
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
								className="border-t first:border-t-0"
							>
								<Button
									type="button"
									variant="ghost"
									aria-label={`Open ${document.name}`}
									className="focus-visible:outline-ring h-auto min-h-14 w-full min-w-0 justify-start gap-3 rounded-none px-1 py-2.5 text-start whitespace-normal focus-visible:outline-2 focus-visible:-outline-offset-2"
									disabled={!onOpen}
									onClick={() => onOpen?.(document)}
								>
									<span
										aria-hidden="true"
										className="bg-muted text-muted-foreground flex size-10 shrink-0 items-center justify-center rounded-lg"
									>
										<Icon className="size-5" />
									</span>
									<span className="flex min-w-0 flex-1 flex-col gap-0.5">
										<span className="text-start text-sm font-medium wrap-anywhere">
											{document.name}
										</span>
										<span className="text-muted-foreground text-start text-xs font-normal">
											{FOLDERS[document.folder].tab}
											{document.modified &&
												` · Modified ${dateFormat.format(document.modified)}`}
										</span>
									</span>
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
