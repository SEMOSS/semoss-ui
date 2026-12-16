import { ArrowLeft, BookOpen, RefreshCw, Sparkles } from "lucide-react";
import {
	type ReactNode,
	useCallback,
	useEffect,
	useId,
	useRef,
	useState,
} from "react";
import { Link, Navigate, useSearchParams } from "react-router";
import { type ConnectorSavedFile, readMailThreadIds } from "@semoss/connectors";
import { FILE_PANEL_COMPONENTS } from "@semoss/panels";
import { getProjectUsers } from "@semoss/sdk";
import { useInsight } from "@semoss/sdk/react";
import type { FileExplorerApi, FileItem } from "@semoss/shared";
import {
	Alert,
	AlertDescription,
	AlertTitle,
	Button,
	cn,
	H1,
	H2,
	P,
	Skeleton,
	Spinner,
	toast,
} from "@semoss/ui/next";
import { formatByteSize } from "@semoss/utility";
import { useOptionalCollaborationSession } from "@/features/collaboration/state/collaboration-session.context";
import { useTwinUpdates } from "@/features/dashboard/dashboard.context";
import { uploadRoomFiles } from "@/features/rooms/api/upload-room-files";
import { RoutineDocumentsDock } from "@/features/routines/routine-documents-dock";
import {
	TopicContentsNav,
	type TopicPlaceGroup,
} from "@/features/topic-contents/topic-contents-nav";
import type { InsightActions } from "@/lib/pixel";
import { twinSettingsPath } from "@/lib/workspace-paths";
import {
	copyToTwin,
	createTwinFolder,
	getMyTwin,
	hasTwinFolder,
	type MeetingTranscript,
	meetingTranscriptFile,
	readTwinHoldings,
	removeFileFromTwin,
	TWIN_FILES_PATH,
	type TwinCopy,
	type TwinFile,
	type TwinStorage,
	unsaveFromTwin,
} from "./api/digital-twin";
import { TwinDocumentLibrary } from "./twin-document-library";
import { TwinFilesIcon } from "./twin-files-icon";
import { TwinFolderAddDialog } from "./twin-folder-add-dialog";
import { TwinKnowledgeFinder } from "./twin-knowledge-finder";
import { TwinSourceViewer } from "./twin-source-viewer";
import { TWIN_FINDER, TWIN_SOURCES } from "./twin-sources";
import { TwinStorageMeter } from "./twin-storage-meter";
import { TwinUpdates } from "./twin-updates";
import { TwinWikiPicker } from "./twin-wiki-picker";
import { useTwinFolderAdd } from "./use-twin-folder-add";
import { useTwinIndex } from "./use-twin-index";
import {
	attachmentsSummary,
	useTwinMailAttachments,
} from "./use-twin-mail-attachments";
import { useTwinRead } from "./use-twin-read";

// what the mail viewer knows an email by: its thread, or itself when it has none
const MAIL_THREAD_KEY = "conversation:";
const MAIL_MESSAGE_KEY = "message:";

// what each place is called in the rail, and what it says above its list
const PLACES = {
	files: {
		label: "Files",
		icon: TwinFilesIcon,
		description:
			"The copies this persona answers from. Upload more, or open, rename and delete what is here.",
	},
	updates: {
		label: "Updates",
		icon: RefreshCw,
		description:
			"What changed where it came from since you copied it. Nothing in this persona changes until you choose; Include replaces the copy with the newer one. Files you uploaded and attachments are not checked.",
	},
	[TWIN_FINDER.id]: TWIN_FINDER,
	wiki: {
		label: "Add from my notes",
		icon: BookOpen,
		description: "Copy pages from your notes into this persona's snapshot.",
	},
	...TWIN_SOURCES,
} as const;
type Place = keyof typeof PLACES;
const isPlace = (value: string | null): value is Place =>
	value !== null && value in PLACES;

const GROUPS: TopicPlaceGroup[] = [
	{
		title: "In This Persona",
		places: [
			{ id: "files", ...PLACES.files },
			{ id: "updates", ...PLACES.updates },
		],
	},
	{
		title: "Add from",
		places: [
			TWIN_FINDER,
			{ id: "wiki", ...PLACES.wiki },
			...Object.entries(TWIN_SOURCES).map(([id, source]) => ({
				id,
				...source,
			})),
		],
	},
];

/**
 * A full page for choosing what the owner's Digital Twin knows: its own files,
 * the owner's Outlook, Teams chats, OneDrive and Teams files to add from, and
 * a search that suggests what to add from a description. A viewer, or the
 * search, saves an item into the page's files, as a viewer does in a chat,
 * and the page then copies it into the twin. After an email, its attachments
 * can be added in one go. Where the server can read transcripts, the calendar
 * marks the meetings that have one, and an opened meeting offers its
 * transcript on its own. The Outlook list can be taken whole with Select All,
 * after a go-ahead. A list marks what the twin already holds a copy of,
 * whenever it was added. The copy is a snapshot: its Updates place lists the
 * copies whose original has changed since, and nothing is written over one
 * until the owner chooses. The header says how full the twin is against the
 * most its files may hold, and each add says how much it took.
 */
export function TwinContents() {
	const { actions, insightId } = useInsight();
	const [params, setParams] = useSearchParams();
	const labelId = useId();
	const requestedTwinId = params.get("twinId") ?? undefined;
	const readContents = useCallback(
		async (actions: InsightActions) => {
			const twin = await getMyTwin(actions, requestedTwinId);
			return (
				twin && {
					...twin,
					...(await readTwinHoldings(actions, twin.id)),
				}
			);
		},
		[requestedTwinId],
	);
	const contents = useTwinRead(readContents);
	// what each copy holds is described for the twin's chats a moment after the page opens and after each change here
	const requestIndex = useTwinIndex(contents.data?.id);
	// a whole Outlook folder taken at once: it waits for a go-ahead, reports once, and has the index asked for once
	const folderAdd = useTwinFolderAdd({ onAdded: requestIndex });
	// what a check found in the owner's twins, the read the sidebar and Today share
	const twinUpdates = useTwinUpdates();
	// The folder can be added here, created by a copy, or removed outside the page.
	const [folderExists, setFolderExists] = useState<boolean>();
	const [isAddingFolder, setIsAddingFolder] = useState(false);
	const [status, setStatus] = useState("");
	// what a viewer's list marks as in the twin, by what the viewer knows each item by: what the page
	// read, until the page adds to it or reads it again
	const [heldKeys, setHeldKeys] = useState<ReadonlySet<string>>();
	// how full the persona is: what the page last read, grown by each copy it has made since
	const [storageNow, setStorageNow] = useState<TwinStorage>();
	// the emails added here, whose attachments can be added too
	const attachments = useTwinMailAttachments();
	// the calendar says which meetings have a transcript: only where the server's Microsoft sign in asks for the
	// scope one is read with, and never where no session is around the page
	const canReadTranscripts =
		useOptionalCollaborationSession()?.state.settings.meetingTranscripts ===
		true;
	const twin = contents.data;
	const twinId = twin?.id;
	const hasFolder = folderExists ?? twin?.hasFolder;
	const storage = storageNow ?? twin?.storage;
	const [listedFiles, setListedFiles] = useState<TwinFile[]>();
	const [libraryError, setLibraryError] = useState("");
	const [sharedCount, setSharedCount] = useState<number | undefined>(
		undefined,
	);
	const [findNewSignal, setFindNewSignal] = useState(0);
	const latestRead = useRef(0);
	useEffect(() => {
		if (!twinId) {
			setSharedCount(undefined);
			return;
		}
		let active = true;
		void getProjectUsers(twinId, false, undefined, "READ_ONLY", 1, 0)
			.then((res) => {
				if (active) setSharedCount(Number(res.totalMembers) || 0);
			})
			.catch(() => {
				if (active) setSharedCount(undefined);
			});
		return () => {
			active = false;
		};
	}, [twinId]);
	const refreshHoldings = useCallback((): void => {
		if (!twinId) return;
		const sequence = ++latestRead.current;
		void readTwinHoldings(actions, twinId).then(
			(holdings) => {
				if (sequence !== latestRead.current) return;
				setHeldKeys(holdings.itemKeys);
				setListedFiles(holdings.files);
				setFolderExists(holdings.hasFolder);
				// a read that could not say keeps what was known
				if (holdings.storage) setStorageNow(holdings.storage);
				setLibraryError("");
			},
			(cause: unknown) => {
				if (sequence !== latestRead.current) return;
				setLibraryError(
					cause instanceof Error
						? cause.message
						: "Please try again.",
				);
			},
		);
	}, [actions, twinId]);
	const handleFilesChanged = useCallback((): void => {
		refreshHoldings();
		requestIndex();
	}, [refreshHoldings, requestIndex]);
	if (twin === null) return <Navigate to="/twins/mine" replace />;

	const requested = params.get("in");
	const place = isPlace(requested) ? requested : "files";
	const PlaceIcon = PLACES[place].icon;
	// how many of this persona's copies wait for the owner, said in the rail only when some do
	const waiting = (twinUpdates.data?.updates ?? []).filter(
		(update) => update.twinId === twin?.id,
	).length;
	const groups =
		waiting > 0
			? GROUPS.map((group) => ({
					...group,
					places: group.places.map((entry) =>
						entry.id === "updates"
							? { ...entry, count: waiting }
							: entry,
					),
				}))
			: GROUPS;

	const markHeld = (itemKey: string | undefined, isHeld: boolean): void => {
		if (!itemKey) return;
		setHeldKeys((current) => {
			const keys = new Set(current ?? twin?.itemKeys);
			if (isHeld) keys.add(itemKey);
			else keys.delete(itemKey);
			return keys;
		});
	};
	/**
	 * Copy a file in the page's files into the twin. Resolves to whether it is in. It says how it went,
	 * unless it is one of a run that reports once at its end (`isQuiet`): of those it says only why one
	 * was refused.
	 */
	const addToTwin = async (
		twinId: string,
		file: ConnectorSavedFile,
		isQuiet = false,
	): Promise<boolean> => {
		// marked while the copy runs, so the same item is not asked for twice
		markHeld(file.itemKey, true);
		if (!isQuiet) setStatus(`Copying "${file.name}" into this persona...`);
		let copy: TwinCopy;
		try {
			copy = await copyToTwin(actions, twinId, file);
		} catch (cause) {
			markHeld(file.itemKey, false);
			const why = cause instanceof Error ? cause.message : undefined;
			// A run's report only counts, and a persona whose files are at their cap refuses every copy after
			// the first. So a run says why as it goes, in the one toast it keeps replacing, and the line under
			// the list keeps the reason once the report has covered that toast.
			// shortcut: the run goes on to the folder's end, one refusal a conversation, until its owner
			// stops it; end it on the first refusal once the server tells a full persona apart from others
			setStatus(
				(isQuiet && why) ||
					`"${file.name}" was not added to this persona.`,
			);
			toast.error(`Could not add "${file.name}" to this persona.`, {
				description: why,
				...(isQuiet && { id: "twin-add-error" }),
			});
			return false;
		}
		// again: what the twin holds may have been read while this copy was on its way
		markHeld(file.itemKey, true);
		// the copy makes the folders it lands in
		setFolderExists(true);
		const { size } = copy;
		// what the copy took, without reading the persona again: a folder's run would read it once a conversation
		if (size)
			setStorageNow((current) => {
				const known = current ?? twin?.storage;
				return known && { ...known, used: known.used + size };
			});
		if (copy.recordError) {
			toast.warning(
				`"${file.name}" will not show as added once this page is reloaded.`,
				{
					description: copy.recordError,
					// a run of them warns once, in the one toast it keeps replacing
					...(isQuiet && { id: "twin-record-error" }),
				},
			);
		}
		if (isQuiet) return true;
		const audienceNote =
			sharedCount === undefined
				? ""
				: sharedCount === 0
					? " (not shared yet)"
					: ` (snapshot visible to ${sharedCount} ${sharedCount === 1 ? "person" : "people"})`;
		// how much it took, beside how full the persona is in the page's header
		const added = `Added "${file.name}"${size ? ` (${formatByteSize(size)})` : ""} to this persona`;
		setStatus(`${added}${audienceNote}.`);
		const toastDescription =
			sharedCount !== undefined
				? `Copied from ${file.service ?? "upload"} \u00b7 ${sharedCount === 0 ? "Not shared with anyone yet" : `Shared with ${sharedCount} ${sharedCount === 1 ? "person" : "people"}`}`
				: undefined;
		if (toastDescription) {
			toast.success(`${added}.`, {
				description: toastDescription,
			});
		} else {
			toast.success(`${added}.`);
		}
		requestIndex();
		return true;
	};
	const handleSaved = async (
		twinId: string,
		file: ConnectorSavedFile,
	): Promise<void> => {
		if (!(await addToTwin(twinId, file))) return;
		attachments.offer(file);
	};
	/** Take one file out of the twin from its Files list, whatever it came from, and say how it went. */
	const handleRemoveFile = async (file: FileItem): Promise<void> => {
		if (!twinId) return;
		let names: string[];
		try {
			names = await removeFileFromTwin(actions, twinId, file.path);
		} catch (cause) {
			refreshHoldings();
			toast.error(`Could not remove "${file.name}" from this persona.`, {
				description: cause instanceof Error ? cause.message : undefined,
			});
			return;
		}
		const message =
			names.length === 0
				? `"${file.name}" cannot be removed here.`
				: `Removed "${names[0]}" from this persona.`;
		setStatus(message);
		if (names.length === 0) toast.warning(message);
		else toast.success(message);
		handleFilesChanged();
	};
	/**
	 * Take an item's copies out of the twin, and say how it went. The item itself is not touched. An email
	 * takes the attachments saved from it too: they are known by the id of their email.
	 */
	const handleUnsave = async (itemKey: string): Promise<void> => {
		if (!twinId) return;
		let emailIds: string[] = [];
		let attachmentsUnchecked = false;
		if (itemKey.startsWith(MAIL_THREAD_KEY)) {
			try {
				emailIds = await readMailThreadIds(
					insightId,
					itemKey.slice(MAIL_THREAD_KEY.length),
				);
			} catch {
				attachmentsUnchecked = true;
			}
		} else if (itemKey.startsWith(MAIL_MESSAGE_KEY)) {
			emailIds = [itemKey.slice(MAIL_MESSAGE_KEY.length)];
		}
		let names: string[];
		try {
			names = await unsaveFromTwin(
				actions,
				twinId,
				itemKey,
				emailIds.map((id) => `${id}:`),
			);
		} catch (cause) {
			// some copies may have gone before one failed
			refreshHoldings();
			setStatus("It was not removed from this persona.");
			toast.error("Could not remove it from this persona.", {
				description: cause instanceof Error ? cause.message : undefined,
			});
			return;
		}
		markHeld(itemKey, false);
		attachments.forget(itemKey);
		const message =
			names.length === 0
				? "It was not in this persona."
				: names.length === 1
					? `Removed "${names[0]}" from this persona.`
					: `Removed "${names[0]}" and ${names.length - 1} more ${names.length === 2 ? "copy" : "copies"} from this persona.`;
		setStatus(message);
		toast.success(message);
		if (attachmentsUnchecked)
			toast.warning("Its attachments could not be checked.", {
				description:
					"Any saved from this email are still in this persona; remove them under Files.",
			});
		handleFilesChanged();
	};
	/** Copy what was said in a meeting into the twin, as a file of its own among its meetings. Resolves to whether it is in. */
	const addTranscript = async (
		twinId: string,
		transcript: Extract<MeetingTranscript, { text: string }>,
	): Promise<boolean> => {
		try {
			// into the page's files, as a viewer saves, then copied in
			const [saved] = await uploadRoomFiles(insightId, [
				meetingTranscriptFile(transcript),
			]);
			if (!saved) throw new Error("The transcript could not be saved.");
			return await addToTwin(twinId, {
				path: saved.fileLocation,
				name: saved.fileName,
				service: "outlook-calendar",
			});
		} catch (cause) {
			setStatus("The transcript was not added to this persona.");
			toast.error("Could not add the transcript.", {
				description: cause instanceof Error ? cause.message : undefined,
			});
			return false;
		}
	};
	const handleAddAttachments = async (twinId: string): Promise<void> => {
		setStatus("Looking for attachments\u2026");
		let found: Awaited<ReturnType<typeof attachments.save>>;
		try {
			found = await attachments.save();
		} catch (cause) {
			setStatus("The attachments were not added to this persona.");
			toast.error("Could not add the attachments.", {
				description: cause instanceof Error ? cause.message : undefined,
			});
			return;
		}
		let added = 0;
		// one after another, as each says how it went
		for (const file of found.saved)
			if (await addToTwin(twinId, file)) added += 1;
		setStatus(
			attachmentsSummary(
				added,
				found.skipped,
				(what) => `Added ${what} to this persona.`,
			),
		);
	};
	const handlePlaceChange = (next: string): void => {
		if (place === "files") handleFilesChanged();
		else if (next === "files") refreshHoldings();
		// replaced, so Back leaves the page instead of walking the places
		const search = new URLSearchParams(params);
		search.set("in", next);
		setParams(search, { replace: true });
	};
	const handleAddFolder = async (twinId: string): Promise<void> => {
		setIsAddingFolder(true);
		try {
			// asked for a folder that is there, the server makes a numbered one beside it
			if (!(await hasTwinFolder(actions, twinId)))
				await createTwinFolder(actions, twinId);
			setFolderExists(true);
		} catch (cause) {
			toast.error("The files folder could not be added.", {
				description: cause instanceof Error ? cause.message : undefined,
			});
		} finally {
			setIsAddingFolder(false);
		}
	};
	const isFinding = place === TWIN_FINDER.id;
	// what a list marks as in the twin, by what its viewer knows each item by
	const savedItems = {
		isSaved: (itemKey: string) =>
			(heldKeys ?? twin?.itemKeys)?.has(itemKey) ?? false,
		label: "In This Persona",
		unsave: { label: "Remove from Persona", run: handleUnsave },
	};
	const renderLibrary = (explorer?: FileExplorerApi): ReactNode =>
		twin && (
			<TwinDocumentLibrary
				twin={twin}
				files={listedFiles ?? twin.files}
				onOpen={
					explorer
						? (item) => explorer.tree.selectItem(item)
						: undefined
				}
				onPlaceChange={handlePlaceChange}
				onAddFolder={
					!hasFolder ? () => void handleAddFolder(twin.id) : undefined
				}
				isAddingFolder={isAddingFolder}
				refreshError={libraryError}
				onRefresh={refreshHoldings}
				onRemove={handleRemoveFile}
			/>
		);
	let body: ReactNode;
	if (!twin) {
		body = contents.error ? (
			<Alert variant="destructive" className="m-4 w-auto">
				<AlertTitle>Could not load this persona</AlertTitle>
				<AlertDescription>
					{contents.error}
					<Button
						type="button"
						variant="outline"
						onClick={contents.reload}
					>
						Try again
					</Button>
				</AlertDescription>
			</Alert>
		) : (
			<div className="flex flex-col gap-3 p-4">
				<Skeleton className="h-10 w-full" />
				<Skeleton className="h-64 w-full" />
				<output className="sr-only">Loading this persona...</output>
			</div>
		);
	} else if (place === TWIN_FINDER.id) {
		// drawn beside the other places, where it is kept while they show
		body = null;
	} else if (place === "updates") {
		body = (
			<TwinUpdates
				twinId={twin.id}
				updates={twinUpdates}
				onChanged={handleFilesChanged}
			/>
		);
	} else if (place === "wiki") {
		body = (
			<TwinWikiPicker
				twinId={twin.id}
				files={listedFiles ?? twin.files}
				isHeld={savedItems.isSaved}
				onAdded={handleFilesChanged}
				onUnsave={handleUnsave}
			/>
		);
	} else if (place !== "files") {
		body = (
			<TwinSourceViewer
				source={place}
				savedItems={savedItems}
				// the viewer saved into this page's files; the copy reads them from the same insight
				onSaved={(file) => void handleSaved(twin.id, file)}
				onSelectAll={(found) => {
					// a run's refusal stays on the line under the list: not the one of the run before
					setStatus("");
					folderAdd.offer(found, savedItems.isSaved);
				}}
				onAddTranscript={
					canReadTranscripts
						? (transcript) => addTranscript(twin.id, transcript)
						: undefined
				}
			/>
		);
	} else if (hasFolder) {
		body = (
			<div className="flex h-full min-h-0 flex-col p-2 md:p-3">
				<RoutineDocumentsDock
					config={{
						mode: { type: "APP", app: twin.id },
						rootPath: TWIN_FILES_PATH,
					}}
					components={FILE_PANEL_COMPONENTS}
					renderOverview={renderLibrary}
					onRefresh={handleFilesChanged}
				/>
			</div>
		);
	} else {
		body = renderLibrary();
	}

	const currentFiles = listedFiles ?? twin?.files ?? [];
	const sourceCount = currentFiles.length;
	const latestTimestamp = currentFiles.reduce((latest, item) => {
		if (!item.lastModified) return latest;
		const parsed = Date.parse(
			item.lastModified.replace(
				/^(\d{2})\/(\d{2})\/(\d{4}) /,
				"$3-$1-$2T",
			),
		);
		return Number.isFinite(parsed) && parsed > latest ? parsed : latest;
	}, Number.NEGATIVE_INFINITY);
	const snapshotDate = Number.isFinite(latestTimestamp)
		? new Date(latestTimestamp).toLocaleDateString(undefined, {
				month: "short",
				day: "numeric",
				year: "numeric",
			})
		: undefined;
	const boundarySummary = twin
		? [
				`${sourceCount} ${sourceCount === 1 ? "source" : "sources"}`,
				snapshotDate
					? `Snapshot as of ${snapshotDate}`
					: "No snapshot yet",
				...(sharedCount !== undefined
					? [
							`Shared with ${sharedCount} ${sharedCount === 1 ? "person" : "people"}`,
						]
					: []),
				"Sees only what you copied",
			].join(" \u00b7 ")
		: null;

	return (
		<div className="bg-background flex min-h-0 min-w-0 flex-1 flex-col">
			<header className="flex shrink-0 flex-wrap items-center gap-2 border-b px-3 py-3 md:gap-3 md:px-4">
				<Button
					asChild
					variant="ghost"
					size="icon-sm"
					className="shrink-0 pointer-coarse:size-11"
				>
					<Link
						to={twin ? twinSettingsPath(twin.id) : "/twins"}
						aria-label={
							twin ? "Back to This Persona" : "Back to Personas"
						}
					>
						<ArrowLeft aria-hidden="true" />
					</Link>
				</Button>
				{/* on a phone the column beside the button is too narrow for how full the persona is: the title and
				    it sit in the header itself there, and it takes a row of its own under them */}
				<div className="min-w-0 flex-1 max-sm:contents">
					<H1 className="text-base leading-snug font-medium tracking-normal wrap-anywhere max-sm:min-w-0 max-sm:flex-1 sm:text-lg">
						{twin
							? `What ${twin.name} Knows`
							: "What This Persona Knows"}
					</H1>
					{/* a phone keeps the room for the list; each place says what it holds */}
					<P className="text-muted-foreground hidden text-sm sm:block">
						{boundarySummary ||
							"Copies of the emails, Teams chats and files you choose. The people you share this persona with can open them."}
					</P>
					{/* on a phone too: how much room is left decides what can still be added */}
					{storage && (
						<TwinStorageMeter
							storage={storage}
							className="mt-1 max-sm:order-last max-sm:mt-0 max-sm:basis-full"
						/>
					)}
				</div>
				{twin && !isFinding && (
					<Button
						type="button"
						variant="outline"
						size="sm"
						className="shrink-0 pointer-coarse:min-h-11"
						onClick={() => {
							handlePlaceChange(TWIN_FINDER.id);
							setFindNewSignal((count) => count + 1);
						}}
					>
						<Sparkles aria-hidden="true" className="size-3.5" />
						Find new material
					</Button>
				)}
			</header>
			<div className="flex min-h-0 flex-1 flex-col md:flex-row">
				<TopicContentsNav
					groups={groups}
					place={place}
					onPlaceChange={handlePlaceChange}
				/>
				<section
					aria-labelledby={labelId}
					className={cn(
						"flex min-h-0 min-w-0 flex-1 flex-col",
						// rows with nothing to read beside them stay a readable width on a wide screen
						place !== "files" && "xl:max-w-4xl xl:border-r",
					)}
				>
					<div
						className={
							place === "files"
								? "sr-only"
								: "shrink-0 border-b px-4 py-3"
						}
					>
						<H2
							id={labelId}
							className="flex items-center gap-2 text-base leading-snug font-medium tracking-normal"
						>
							<PlaceIcon
								aria-hidden="true"
								className="size-4 shrink-0"
							/>
							{PLACES[place].label}
						</H2>
						<P className="text-muted-foreground text-sm">
							{PLACES[place].description}
						</P>
					</div>
					{/* not one of the places that start fresh: what it found is still there when the owner comes back to it */}
					{twin && (
						<div
							className={cn(
								"min-h-0 flex-1",
								!isFinding && "hidden",
							)}
						>
							<TwinKnowledgeFinder
								// another twin is asked for something else
								key={twin.id}
								twinId={twin.id}
								sharedCount={sharedCount}
								findNewSignal={findNewSignal}
								savedItems={savedItems}
								// saved into this page's files, as a viewer saves; busy until the copy is in the twin
								onSaved={(file) => handleSaved(twin.id, file)}
							/>
						</div>
					)}
					{/* each place starts fresh, as a topic's places do */}
					<div
						key={place}
						className={cn(
							"min-h-0 flex-1",
							twin && isFinding && "hidden",
						)}
					>
						{body}
					</div>
					{place !== "files" &&
						place !== "updates" &&
						place !== "wiki" && (
							// always there and tall enough for its button, so neither the first result nor the offer moves the list
							<div className="flex min-h-12 shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-t px-4 py-2">
								{/* the toast announces each result */}
								{/* wide enough to read before a button is let onto its line */}
								<P className="text-muted-foreground line-clamp-2 min-w-0 flex-1 basis-48 text-sm wrap-anywhere">
									{status ||
										(isFinding
											? "Add a suggestion to copy it into this persona."
											: "Save an item to copy it into this persona.")}
								</P>
								{twin && attachments.pending > 0 && (
									<Button
										type="button"
										variant="outline"
										size="sm"
										className="shrink-0 pointer-coarse:min-h-11"
										disabled={attachments.isSaving}
										onClick={() =>
											void handleAddAttachments(twin.id)
										}
									>
										{attachments.isSaving && (
											<Spinner aria-hidden="true" />
										)}
										{attachments.pending === 1
											? "Add the email's attachments"
											: `Add the attachments of ${attachments.pending} emails`}
									</Button>
								)}
							</div>
						)}
				</section>
			</div>
			{twin && (
				<TwinFolderAddDialog
					folderAdd={folderAdd}
					// quietly: the run reports once, where a single add says how it went
					onAdd={(file) => addToTwin(twin.id, file, true)}
					storage={storage}
					audience={
						sharedCount === undefined
							? undefined
							: sharedCount === 0
								? "This persona is not shared with anyone yet."
								: `The ${sharedCount === 1 ? "person" : `${sharedCount} people`} this persona is shared with can read them.`
					}
				/>
			)}
		</div>
	);
}
