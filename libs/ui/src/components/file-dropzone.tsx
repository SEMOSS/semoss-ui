import { CircleAlertIcon, FileIcon, Upload, X } from "lucide-react";
import * as React from "react";
import {
	Attachment,
	AttachmentAction,
	AttachmentActions,
	AttachmentContent,
	AttachmentDescription,
	AttachmentMedia,
	AttachmentTitle,
} from "@/components/attachment";
import { Spinner } from "@/components/spinner";
import {
	checkFiles,
	describeFile,
	type FileRejection,
	fileKey,
} from "@/lib/file-match";
import { focusRing, invalidRing, surfaceBlur } from "@/lib/recipes";
import { cn } from "@/lib/utils";

/**
 * A chosen file's upload status, from `fileStatus`: drives the chip's `Attachment` state, a
 * spinner while `uploading` or `processing`, and the status line (`message`, else the size and
 * type).
 */
type FileDropzoneFileStatus = {
	state?: "uploading" | "processing" | "error" | "done";
	/** 0 to 100; shown as `42%` after the message while uploading. */
	progress?: number;
	/** Replaces the size and type line, e.g. `Uploading` or `Too large: 64 MB of 50 MB`. */
	message?: React.ReactNode;
};

/** Props for `FileDropzone`: one file or many, type and size limits, and change wiring. */
interface FileDropzoneProps {
	/** Keeps a list of files (`File[]`) instead of one `File`. */
	multiple?: boolean;
	value?: File | File[] | null;
	/** Called with the new file, list, or `null` once the last one is removed. */
	onChange?: (value: File | File[] | null) => void;
	disabled?: boolean;
	/** Accepted extensions, with or without the dot (`.csv` or `csv`); empty accepts any file. */
	extensions?: string[];
	/** Largest accepted file, in bytes; larger files go to `onReject`. */
	maxSize?: number;
	/** Called with the files a pick or drop refused, and why, so the caller can say so. */
	onReject?: (rejections: FileRejection[]) => void;
	/** Each chosen file's upload status, for callers that upload as files are picked. */
	fileStatus?: (file: File) => FileDropzoneFileStatus | undefined;
	/** The chip's media tile for a file, such as a thumbnail; a file icon by default. */
	renderMedia?: (file: File) => React.ReactNode;
	/** The well's main line. */
	description?: React.ReactNode;
	/** A 12px muted line under it, such as the accepted types and size limit. */
	hint?: React.ReactNode;
	/** The main line while a file is dragged over the well. */
	draggingLabel?: React.ReactNode;
	/** Accessible name of each chosen file's remove button. */
	removeLabel?: (fileName: string) => string;
	className?: string;
	/** Id of the well's button, so a `<label htmlFor>` names it. */
	id?: string;
	/**
	 * Id of the field's label; the well is then named by the label and its main line, so the
	 * name keeps the visible words (WCAG 2.5.3). The Form wrapper passes it.
	 */
	"aria-labelledby"?: string;
	"aria-invalid"?: boolean;
	"aria-describedby"?: string;
}

/** One chosen file's chip: `Attachment sm` with its status, size and type, and remove action. */
function FileDropzoneItem({
	file,
	status,
	media,
	removable,
	removeLabel,
	onRemove,
}: {
	file: File;
	status?: FileDropzoneFileStatus;
	media?: React.ReactNode;
	removable: boolean;
	removeLabel: string;
	onRemove: () => void;
}) {
	const state = status?.state ?? "done";
	const busy = state === "uploading" || state === "processing";
	const progress =
		status?.progress === undefined
			? null
			: `${Math.round(status.progress)}%`;
	const line =
		status?.message !== undefined ? (
			<>
				{status.message}
				{progress && <> · {progress}</>}
			</>
		) : (
			(progress ?? describeFile(file))
		);

	return (
		<Attachment
			size="sm"
			state={state}
			className="w-full"
			aria-busy={busy || undefined}
		>
			<AttachmentMedia variant={media ? "image" : "icon"}>
				{busy ? (
					<Spinner aria-hidden="true" />
				) : state === "error" ? (
					<CircleAlertIcon aria-hidden="true" />
				) : (
					(media ?? <FileIcon aria-hidden="true" />)
				)}
			</AttachmentMedia>
			<AttachmentContent>
				<AttachmentTitle className="text-xs">
					{file.name}
				</AttachmentTitle>
				<AttachmentDescription>{line}</AttachmentDescription>
			</AttachmentContent>
			{removable && (
				<AttachmentActions>
					<AttachmentAction
						onClick={onRemove}
						aria-label={removeLabel}
					>
						<X />
					</AttachmentAction>
				</AttachmentActions>
			)}
		</Attachment>
	);
}

/**
 * A click-or-drop file picker with the chosen files listed below it as small `Attachment`s.
 * Not in shadcn. Checks every file against `extensions` and `maxSize` (a drop skips the browser's
 * own filter) and hands refusals to `onReject`; de-duplicates by name, size, and modified time in
 * `multiple` mode. The well is the board's dashed `input` border on `control`, 16px corner, 16px by
 * 12px inside; dragging a file over it turns the border `ring` on a `ring/10` fill. Each chip
 * shows `1.2 MB · CSV`, or the upload status from `fileStatus`.
 */
const FileDropzone = React.forwardRef<HTMLDivElement, FileDropzoneProps>(
	(
		{
			multiple = false,
			value,
			onChange,
			disabled = false,
			extensions = [],
			maxSize,
			onReject,
			fileStatus,
			renderMedia,
			description = "Click to browse or drop a file",
			hint,
			draggingLabel = "Drop to upload",
			removeLabel = (fileName) => `Remove ${fileName}`,
			className,
			id,
			"aria-invalid": ariaInvalid,
			"aria-describedby": ariaDescribedBy,
			"aria-labelledby": ariaLabelledBy,
		},
		ref,
	) => {
		const inputRef = React.useRef<HTMLInputElement>(null);
		const wellRef = React.useRef<HTMLButtonElement>(null);
		const descriptionId = React.useId();
		const [dragging, setDragging] = React.useState(false);

		const files: File[] = React.useMemo(() => {
			if (!value) return [];
			return Array.isArray(value) ? value : [value];
		}, [value]);

		const accept = extensions.length
			? extensions.map((e) => (e.startsWith(".") ? e : `.${e}`)).join(",")
			: undefined;

		const processFiles = (incoming: FileList | File[]) => {
			const { accepted, rejected } = checkFiles(
				Array.from(incoming),
				extensions,
				maxSize,
			);
			if (rejected.length) onReject?.(rejected);
			if (!accepted.length) return;

			if (multiple) {
				const seen = new Set<string>();
				const merged = [...files, ...accepted].filter((f) => {
					const key = fileKey(f);
					if (seen.has(key)) return false;
					seen.add(key);
					return true;
				});
				onChange?.(merged);
			} else {
				onChange?.(accepted[0]);
			}
		};

		const handleInput = (e: React.ChangeEvent<HTMLInputElement>) => {
			if (e.target.files) processFiles(e.target.files);
			e.target.value = "";
		};

		const handleDrop = (e: React.DragEvent) => {
			e.preventDefault();
			setDragging(false);
			if (disabled) return;
			processFiles(e.dataTransfer.files);
		};

		const removeFile = (key: string) => {
			if (multiple) {
				const next = files.filter((f) => fileKey(f) !== key);
				onChange?.(next.length ? next : null);
			} else {
				onChange?.(null);
			}
			// The removed chip held focus; the well is the next sensible place for it.
			wellRef.current?.focus();
		};

		return (
			<div
				ref={ref}
				data-slot="file-dropzone"
				className={cn("flex flex-col gap-2", className)}
			>
				<button
					ref={wellRef}
					type="button"
					id={id}
					disabled={disabled}
					aria-labelledby={
						ariaLabelledBy
							? `${ariaLabelledBy} ${descriptionId}`
							: undefined
					}
					aria-invalid={ariaInvalid}
					aria-describedby={ariaDescribedBy}
					data-dragging={dragging || undefined}
					onClick={() => inputRef.current?.click()}
					onDragEnter={(e) => {
						e.preventDefault();
						if (!disabled) setDragging(true);
					}}
					onDragOver={(e) => {
						e.preventDefault();
					}}
					onDragLeave={(e) => {
						e.preventDefault();
						setDragging(false);
					}}
					onDrop={handleDrop}
					className={cn(
						surfaceBlur,
						focusRing,
						invalidRing,
						"border-input bg-control text-foreground hover:border-ring data-dragging:border-ring data-dragging:bg-ring/10 flex w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border border-dashed px-3 py-4 text-sm transition-[color,box-shadow,border-color,background-color] disabled:pointer-events-none disabled:opacity-50",
					)}
				>
					<Upload
						aria-hidden="true"
						className={cn(
							"size-5",
							dragging ? "text-ring" : "text-muted-foreground",
						)}
					/>
					<span id={descriptionId} className="font-medium">
						{dragging ? draggingLabel : description}
					</span>
					{hint && (
						<span className="text-muted-foreground text-xs">
							{hint}
						</span>
					)}
					<input
						ref={inputRef}
						type="file"
						accept={accept}
						multiple={multiple}
						disabled={disabled}
						className="hidden"
						onChange={handleInput}
					/>
				</button>

				{files.length > 0 && (
					<ul
						data-slot="file-dropzone-files"
						className="flex flex-col gap-1.5"
					>
						{files.map((f) => {
							const key = fileKey(f);
							return (
								<li key={key} className="flex">
									<FileDropzoneItem
										file={f}
										status={fileStatus?.(f)}
										media={renderMedia?.(f)}
										removable={!disabled}
										removeLabel={removeLabel(f.name)}
										onRemove={() => removeFile(key)}
									/>
								</li>
							);
						})}
					</ul>
				)}
			</div>
		);
	},
);

FileDropzone.displayName = "FileDropzone";

export type { FileRejection, FileRejectionReason } from "@/lib/file-match";
export { FileDropzone, type FileDropzoneFileStatus, type FileDropzoneProps };
