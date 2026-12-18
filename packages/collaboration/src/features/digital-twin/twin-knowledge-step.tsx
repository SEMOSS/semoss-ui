import { ListChecks, Upload, X } from "lucide-react";
import { useId, useState } from "react";
import { useInsight } from "@semoss/sdk/react";
import { Button } from "@semoss/ui/button";
import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyTitle,
} from "@semoss/ui/empty";
import { FileDropzone } from "@semoss/ui/file-dropzone";
import { Spinner } from "@semoss/ui/spinner";
import { surfaceVariants } from "@semoss/ui/surface";
import { toast } from "@semoss/ui/toast";
import { H4, Muted, P } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import { uploadRoomFiles } from "@/features/rooms/api/upload-room-files";
import {
	TopicContentsNav,
	type TopicPlaceGroup,
} from "@/features/topic-contents/topic-contents-nav";
import type { TwinSource } from "./api/digital-twin";
import { TwinFolderAddDialog } from "./twin-folder-add-dialog";
import { TwinKnowledgeFinder } from "./twin-knowledge-finder";
import { TwinSourceViewer } from "./twin-source-viewer";
import {
	TWIN_FINDER,
	TWIN_SOURCES,
	type TwinSourceId,
	twinSourceKind,
} from "./twin-sources";
import { useTwinFolderAdd } from "./use-twin-folder-add";
import {
	attachmentsSummary,
	useTwinMailAttachments,
} from "./use-twin-mail-attachments";

// the two places that are not one of the owner's Microsoft 365 apps
const CHOSEN = {
	label: "What you chose",
	description:
		"Copies of these go into the new persona when it is created. Until then they wait here, and you can take any of them back out.",
};
const UPLOAD = {
	label: "Your computer",
	description:
		"Files from this computer, such as a project plan or a slide deck. They are added to the new persona as they are.",
};
const isSource = (place: string): place is TwinSourceId =>
	place in TWIN_SOURCES;

interface TwinKnowledgeStepProps {
	/** What the owner chose so far, in the order they chose it. */
	items: TwinSource[];
	/** Takes an item once it is in the page's files: saved by a viewer, or uploaded. */
	onAdd: (source: TwinSource) => void;
	/** Takes an item back out of the choice. */
	onRemove: (source: TwinSource) => void;
}

/**
 * The step of creating a Digital Twin that chooses what it knows: the
 * owner's Outlook, Teams chats, OneDrive, Teams files and computer to pick
 * from, a search that suggests what to pick from a description, and the list
 * of what was picked. There is no twin yet to copy into, so each pick only
 * waits in the page's files for the create that copies it, marked in the list
 * it was picked from until it is taken back out. After an email, its
 * attachments can be chosen in one go. Select All previews Outlook
 * conversations or Teams files before choosing them.
 */
export function TwinKnowledgeStep({
	items,
	onAdd,
	onRemove,
}: TwinKnowledgeStepProps) {
	const { insightId } = useInsight();
	const labelId = useId();
	const [place, setPlace] = useState("outlook");
	const [isUploading, setIsUploading] = useState(false);
	const [status, setStatus] = useState("");
	// the emails chosen here, whose attachments can be chosen too
	const attachments = useTwinMailAttachments();
	// A batch is staged here until the persona is created.
	const folderAdd = useTwinFolderAdd({ isNew: true });

	const handleAdd = (source: TwinSource): void => {
		onAdd(source);
		attachments.offer(source);
		setStatus(
			`Chose "${source.name}". It is added when the new persona is created.`,
		);
	};
	const handleAddAttachments = async (): Promise<void> => {
		setStatus("Looking for attachments…");
		try {
			const found = await attachments.save();
			for (const file of found.saved) onAdd(file);
			setStatus(
				attachmentsSummary(
					found.saved.length,
					found.skipped,
					(what) =>
						`Chose ${what}. They are added when the new persona is created.`,
				),
			);
		} catch (cause) {
			setStatus("The attachments were not chosen.");
			toast.add({
				type: "error",
				title: "Could not take the attachments.",
				description: cause instanceof Error ? cause.message : undefined,
			});
		}
	};
	const handleUpload = async (files: File[]): Promise<void> => {
		setIsUploading(true);
		try {
			const uploaded = await uploadRoomFiles(insightId, files);
			for (const file of uploaded)
				handleAdd({ path: file.fileLocation, name: file.fileName });
		} catch (cause) {
			toast.add({
				type: "error",
				title: "Could not take those files.",
				description: cause instanceof Error ? cause.message : undefined,
			});
		} finally {
			setIsUploading(false);
		}
	};

	const groups: TopicPlaceGroup[] = [
		{
			title: "For This Persona",
			places: [
				{
					id: "chosen",
					label: CHOSEN.label,
					icon: ListChecks,
					count: items.length,
				},
			],
		},
		{
			title: "Add from",
			places: [
				TWIN_FINDER,
				...Object.entries(TWIN_SOURCES).map(
					([id, { label, icon }]) => ({
						id,
						label,
						icon,
					}),
				),
				{ id: "upload", label: UPLOAD.label, icon: Upload },
			],
		},
	];
	const isFinding = place === TWIN_FINDER.id;
	const current = isFinding
		? TWIN_FINDER
		: isSource(place)
			? TWIN_SOURCES[place]
			: place === "upload"
				? UPLOAD
				: CHOSEN;
	// what a list marks as chosen, by what its viewer knows each item by
	const savedItems = {
		isSaved: (itemKey: string) =>
			items.some((item) => item.itemKey === itemKey),
		label: "Chosen for This Persona",
	};
	return (
		<div
			className={cn(
				surfaceVariants({ material: "card" }),
				"flex min-w-0 flex-col overflow-hidden rounded-2xl md:h-128 md:flex-row",
			)}
		>
			<TopicContentsNav
				groups={groups}
				place={place}
				onPlaceChange={setPlace}
			/>
			<section
				aria-labelledby={labelId}
				className="flex min-h-0 min-w-0 flex-1 flex-col"
			>
				<div className="shrink-0 border-b px-4 py-3">
					<H4 id={labelId}>{current.label}</H4>
					<P className="text-muted-foreground">
						{current.description}
					</P>
				</div>
				{/* not one of the places that start fresh: what it found is still there when the owner comes back to it */}
				<div
					className={cn(
						"h-96 min-h-0 md:h-auto md:flex-1",
						!isFinding && "hidden",
					)}
				>
					<TwinKnowledgeFinder
						savedItems={savedItems}
						onSaved={handleAdd}
					/>
				</div>
				{/* each place starts fresh, as the places of the twin's own contents page do */}
				<div
					key={place}
					className={cn(
						"h-96 min-h-0 overflow-y-auto md:h-auto md:flex-1",
						isFinding && "hidden",
					)}
				>
					{isFinding ? null : isSource(place) ? (
						<TwinSourceViewer
							source={place}
							savedItems={savedItems}
							onSaved={handleAdd}
							onSelectAll={(found) =>
								folderAdd.offer(found, savedItems.isSaved)
							}
						/>
					) : place === "upload" ? (
						<div className="flex flex-col gap-3 p-4">
							<FileDropzone
								multiple
								value={null}
								disabled={isUploading}
								description="Choose files, or drop them here"
								onChange={(value) => {
									const files = Array.isArray(value)
										? value
										: value
											? [value]
											: [];
									if (files.length) void handleUpload(files);
								}}
							/>
							{isUploading && (
								<output className="text-muted-foreground flex items-center gap-2 text-sm">
									<Spinner aria-hidden="true" />
									Taking your files…
								</output>
							)}
						</div>
					) : items.length > 0 ? (
						<ul className="divide-y">
							{items.map((item) => {
								const kind = twinSourceKind(item);
								return (
									<li
										key={item.path}
										className="flex min-w-0 items-center gap-3 px-4 py-2"
									>
										<kind.icon
											aria-hidden="true"
											className="text-muted-foreground size-4 shrink-0"
										/>
										<div className="min-w-0 flex-1">
											<P className="text-sm wrap-anywhere">
												{item.name}
											</P>
											<Muted className="block">
												{kind.label}
											</Muted>
										</div>
										<Button
											type="button"
											variant="ghost"
											size="icon-sm"
											className="shrink-0 pointer-coarse:size-11"
											aria-label={`Remove ${item.name}`}
											onClick={() => {
												onRemove(item);
												setStatus(
													`Took "${item.name}" back out.`,
												);
											}}
										>
											<X aria-hidden="true" />
										</Button>
									</li>
								);
							})}
						</ul>
					) : (
						<Empty>
							<EmptyHeader>
								<EmptyTitle>Nothing chosen yet</EmptyTitle>
								<EmptyDescription>
									Pick a place under Add from, then save the
									emails, Teams chats and files the new
									persona should answer from. You can also
									skip this and add them after it is created.
								</EmptyDescription>
							</EmptyHeader>
						</Empty>
					)}
				</div>
				{/* always there and tall enough for its button, so neither the first pick nor the offer moves the list; the count beside What you chose changes with it */}
				<div className="flex min-h-12 shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-t px-4 py-2">
					{/* wide enough to read before the button is let onto its line */}
					<output className="text-muted-foreground line-clamp-2 min-w-0 flex-1 basis-48 text-sm wrap-anywhere">
						{status ||
							(isFinding
								? "Add a suggestion to choose it for the new persona."
								: "Save an item to choose it for the new persona.")}
					</output>
					{attachments.pending > 0 && (
						<Button
							type="button"
							variant="outline"
							size="sm"
							className="shrink-0 pointer-coarse:min-h-11"
							disabled={attachments.isSaving}
							onClick={() => void handleAddAttachments()}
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
			</section>
			<TwinFolderAddDialog
				folderAdd={folderAdd}
				// chosen as a single pick is; the run says how many once it is over
				onAdd={async (file) => {
					onAdd(file);
					return true;
				}}
			/>
		</div>
	);
}
