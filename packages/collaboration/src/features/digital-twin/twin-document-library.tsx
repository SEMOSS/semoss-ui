import {
	ArrowRight,
	ChevronRight,
	FileText,
	FolderPlus,
	Search,
} from "lucide-react";
import { useMemo, useRef, useState } from "react";
import type { FileItem } from "@semoss/shared";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Button } from "@semoss/ui/button";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupInput,
} from "@semoss/ui/input-group";
import { Spinner } from "@semoss/ui/spinner";
import { H3, P } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import { formatByteSize } from "@semoss/utility";
import { agentImageUrl } from "@/features/agents/api/agent-image";
import {
	canDeleteTwinFile,
	type DigitalTwin,
	type TwinFile,
} from "./api/digital-twin";
import { TwinDeleteFileDialog } from "./twin-delete-file-dialog";
import { TwinDocumentMenu } from "./twin-document-menu";
import { TwinPageCover } from "./twin-page-cover";
import { TWIN_FINDER, TWIN_SOURCES } from "./twin-sources";

const FOLDERS = {
	emails: { label: "Emails", icon: TWIN_SOURCES.outlook.icon },
	meetings: { label: "Meetings", icon: TWIN_SOURCES.calendar.icon },
	"teams-chats": {
		label: "Teams chats",
		icon: TWIN_SOURCES["teams-chats"].icon,
	},
	files: { label: "Files", icon: FileText },
};
type Folder = keyof typeof FOLDERS;
const dateFormat = new Intl.DateTimeFormat(undefined, {
	month: "short",
	day: "numeric",
	year: "numeric",
});
const PAGE_SIZE = 25;

/** Group copies by their actual folder. Drive and uploaded files can share the same folder. */
function describeDocument(item: TwinFile): {
	item: TwinFile;
	folder: Folder;
	location: string;
	timestamp: number;
} {
	const parts = item.path.slice(1).split("/");
	parts.pop();
	const [root, ...subfolders] = parts;
	const folder: Folder =
		root === "emails" || root === "meetings" || root === "teams-chats"
			? root
			: "files";
	const location =
		root && (folder !== "files" || root === "files")
			? [FOLDERS[folder].label, ...subfolders].join(" / ")
			: parts.join(" / ") || "Library root";
	// SearchAppAssets sends wall time in the insight's timezone, without a UTC offset.
	const timestamp = item.lastModified
		? Date.parse(
				item.lastModified.replace(
					/^(\d{2})\/(\d{2})\/(\d{4}) /,
					"$3-$1-$2T",
				),
			)
		: Number.NaN;
	return {
		item,
		folder,
		location,
		timestamp: Number.isFinite(timestamp)
			? timestamp
			: Number.NEGATIVE_INFINITY,
	};
}

interface TwinDocumentLibraryProps {
	/** Twin and the files actually present under its public documents root. */
	twin: DigitalTwin;
	files: TwinFile[];
	/** Opens a file in this dock's native viewer once its explorer is ready. */
	onOpen?: (file: FileItem) => void;
	/** Only available when the owner can change the library. */
	onDelete?: (file: TwinFile) => Promise<void>;
	/** Switches to an existing knowledge source or finder in this persona. */
	onPlaceChange: (place: string) => void;
	/** Only needed for an older twin without its documents folder. */
	onAddFolder?: () => void;
	isAddingFolder?: boolean;
	/** Last successful listing stays readable if a refresh fails. */
	refreshError?: string;
	onRefresh: () => void;
}

/** The knowledge collection shown before opening a document and after closing the last preview. */
export function TwinDocumentLibrary({
	twin,
	files,
	onOpen,
	onDelete,
	onPlaceChange,
	onAddFolder,
	isAddingFolder,
	refreshError,
	onRefresh,
}: TwinDocumentLibraryProps) {
	const findButton = useRef<HTMLButtonElement>(null);
	const searchInput = useRef<HTMLInputElement>(null);
	const [deletion, setDeletion] = useState<{
		file: TwinFile;
		trigger: HTMLButtonElement;
	}>();
	const [query, setQuery] = useState("");
	const [selected, setSelected] = useState<Folder | "all">("all");
	const [limit, setLimit] = useState(PAGE_SIZE);
	const documents = useMemo(
		() =>
			files
				.map(describeDocument)
				.sort(
					(a, b) =>
						b.timestamp - a.timestamp ||
						a.item.path.localeCompare(b.item.path),
				),
		[files],
	);
	const counts = { emails: 0, meetings: 0, "teams-chats": 0, files: 0 };
	for (const doc of documents) counts[doc.folder]++;
	const folders = (Object.keys(FOLDERS) as Folder[]).filter(
		(folder) => counts[folder] > 0,
	);
	const active =
		selected === "all" || counts[selected] > 0 ? selected : "all";
	const search = query.trim().toLocaleLowerCase();
	const matches = documents.filter(
		({ item, folder, location }) =>
			(active === "all" || active === folder) &&
			(!search ||
				`${item.name} ${location}`
					.toLocaleLowerCase()
					.includes(search)),
	);
	// a column of its own on a wide page once any document has a size, so the dates stay in line where one has none
	const hasSizes = files.some((file) => file.size !== undefined);
	const clearFilters = (): void => {
		setQuery("");
		setSelected("all");
		setLimit(PAGE_SIZE);
	};
	const rows = matches
		.slice(0, limit)
		.map(({ item, folder, location, timestamp }) => {
			const Icon = FOLDERS[folder].icon;
			const canDelete = onDelete && canDeleteTwinFile(item);
			const modified = Number.isFinite(timestamp)
				? dateFormat.format(timestamp)
				: null;
			// an empty file says so; only one the server did not count says nothing. Its space does not break, so a
			// narrow row never parts the number from its unit
			const size =
				item.size === undefined
					? null
					: formatByteSize(item.size).replace(" ", "\u00A0");
			return (
				<li
					key={item.path}
					className={cn(
						"group/document flex items-center",
						onDelete && !canDelete && "pe-11 pointer-coarse:pe-13",
					)}
				>
					<Button
						type="button"
						data-testid="twin-document-library-row"
						variant="ghost"
						disabled={!onOpen}
						onClick={() => onOpen?.(item)}
						className="focus-visible:outline-ring h-auto min-h-14 min-w-0 flex-1 justify-start gap-3 rounded-none px-3 py-3 text-start whitespace-normal focus-visible:outline-2 focus-visible:-outline-offset-2 @lg/twins:px-5"
					>
						<span
							aria-hidden="true"
							className="bg-muted text-muted-foreground grid size-10 shrink-0 place-items-center rounded-lg"
						>
							<Icon className="size-5" />
						</span>
						<span className="flex min-w-0 flex-1 flex-col gap-0.5">
							<span className="text-start text-sm font-medium wrap-anywhere">
								{item.name}
							</span>
							<span className="text-muted-foreground text-start text-xs font-normal wrap-anywhere">
								{location}
								{modified && (
									<span className="@lg/twins:hidden">
										{" "}
										· {modified}
									</span>
								)}
								{size && (
									<span className="@lg/twins:hidden">
										{" "}
										· {size}
									</span>
								)}
							</span>
						</span>
						{modified && (
							<span className="text-muted-foreground hidden shrink-0 text-xs font-normal tabular-nums @lg/twins:inline">
								Modified {modified}
							</span>
						)}
						{hasSizes && (
							<span className="text-muted-foreground hidden min-w-16 shrink-0 text-end text-xs font-normal tabular-nums @lg/twins:inline">
								{size}
							</span>
						)}
						<ChevronRight
							aria-hidden="true"
							className="text-muted-foreground size-4 shrink-0 rtl:rotate-180"
						/>
					</Button>
					{canDelete && (
						<TwinDocumentMenu
							file={item}
							onDelete={(trigger) =>
								setDeletion({ file: item, trigger })
							}
						/>
					)}
				</li>
			);
		});
	return (
		<div className="bg-background @container/twins h-full min-h-0 min-w-0 overflow-y-auto">
			<div className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-3 @lg/twins:p-6 @4xl/twins:p-8">
				<TwinPageCover
					twinId={twin.id}
					name={twin.name}
					portrait={agentImageUrl(twin.id)}
					sectionTitle="Knowledge library"
				>
					<P className="col-span-full text-sm @lg/twins:text-base">
						{files.length
							? `${files.length.toLocaleString()} ${files.length === 1 ? "document" : "documents"} this persona can answer from.`
							: "Give this persona its first document, email, or conversation."}
					</P>
					<div className="col-span-full flex flex-wrap gap-2">
						<Button
							ref={findButton}
							type="button"
							variant="outline"
							size="sm"
							className="bg-card text-card-foreground pointer-coarse:min-h-11"
							onClick={() => onPlaceChange(TWIN_FINDER.id)}
						>
							<TWIN_FINDER.icon aria-hidden="true" /> Find with AI
						</Button>
						{onAddFolder && (
							<Button
								type="button"
								size="sm"
								disabled={isAddingFolder}
								onClick={onAddFolder}
								className="pointer-coarse:min-h-11"
							>
								{isAddingFolder ? (
									<Spinner aria-hidden="true" />
								) : (
									<FolderPlus aria-hidden="true" />
								)}
								{isAddingFolder
									? "Adding…"
									: "Add the files folder"}
							</Button>
						)}
					</div>
				</TwinPageCover>
				{refreshError && (
					<Alert variant="destructive">
						<AlertDescription>
							Couldn’t refresh the library. {refreshError}
							<Button
								type="button"
								size="sm"
								variant="outline"
								onClick={onRefresh}
							>
								Try again
							</Button>
						</AlertDescription>
					</Alert>
				)}
				{files.length > 0 && (
					<section
						aria-label="Library documents"
						className="flex min-w-0 flex-col gap-3"
					>
						<div className="flex flex-col gap-3 @md/twins:flex-row @md/twins:items-center @md/twins:justify-between">
							<H3 className="text-lg font-semibold tracking-normal">
								Documents
							</H3>
							<InputGroup className="bg-card w-full @md/twins:w-60 pointer-coarse:min-h-11">
								<InputGroupAddon>
									<Search aria-hidden="true" />
								</InputGroupAddon>
								<InputGroupInput
									ref={searchInput}
									type="search"
									aria-label="Search documents"
									placeholder="Search documents"
									value={query}
									onChange={(e) => {
										setQuery(e.target.value);
										setLimit(PAGE_SIZE);
									}}
								/>
							</InputGroup>
						</div>
						{folders.length > 1 && (
							<fieldset
								aria-label="Filter documents by folder"
								className="flex flex-wrap gap-1.5"
							>
								{(["all", ...folders] as const).map(
									(folder) => (
										<Button
											type="button"
											key={folder}
											aria-pressed={active === folder}
											size="sm"
											variant={
												active === folder
													? "secondary"
													: "ghost"
											}
											className="min-h-8 gap-1.5 px-3 pointer-coarse:min-h-11"
											onClick={() => {
												setSelected(folder);
												setLimit(PAGE_SIZE);
											}}
										>
											{folder === "all"
												? "All"
												: FOLDERS[folder].label}
											<span className="text-muted-foreground text-xs tabular-nums">
												{(folder === "all"
													? files.length
													: counts[folder]
												).toLocaleString()}
											</span>
										</Button>
									),
								)}
							</fieldset>
						)}
						{matches.length ? (
							<ul className="bg-card text-card-foreground divide-y overflow-hidden rounded-xl border">
								{rows}
							</ul>
						) : (
							<div className="bg-card rounded-xl border p-5">
								<P>No documents match your search.</P>
								<Button
									type="button"
									variant="link"
									className="px-0"
									onClick={clearFilters}
								>
									Clear filters
								</Button>
							</div>
						)}
						{matches.length > limit && (
							<Button
								type="button"
								variant="outline"
								className="self-start"
								onClick={() =>
									setLimit((current) => current + PAGE_SIZE)
								}
							>
								Show more documents
							</Button>
						)}
					</section>
				)}
				{(files.length === 0 || (files.length === 1 && !search)) && (
					<section
						aria-label="Browse sources"
						className="flex flex-col gap-3"
					>
						<H3 className="text-lg font-semibold tracking-normal">
							{files.length
								? "Add another source"
								: "Browse a source"}
						</H3>
						<div className="flex flex-wrap gap-2">
							{Object.entries(TWIN_SOURCES).map(
								([key, { label, icon: Icon }]) => (
									<Button
										key={key}
										type="button"
										variant="outline"
										className="bg-card pointer-coarse:min-h-11"
										onClick={() => onPlaceChange(key)}
									>
										<Icon aria-hidden="true" />
										{label}
										<ArrowRight
											aria-hidden="true"
											className="size-3.5 rtl:rotate-180"
										/>
									</Button>
								),
							)}
						</div>
					</section>
				)}
			</div>
			{deletion && onDelete && (
				<TwinDeleteFileDialog
					persona={twin.name}
					file={deletion.file}
					onDelete={onDelete}
					onClose={() => setDeletion(undefined)}
					onRestoreFocus={() => {
						const target = deletion.trigger.isConnected
							? deletion.trigger
							: (searchInput.current ?? findButton.current);
						target?.focus();
					}}
				/>
			)}
		</div>
	);
}
