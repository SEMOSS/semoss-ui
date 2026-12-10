import { FileIcon, Upload, X } from "lucide-react";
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
import { focusRing, glassBlur, invalidRing } from "@/lib/recipes";
import { cn } from "@/lib/utils";

/** Props for `FileDropzone`: one file or many, an optional extension filter, and change wiring. */
interface FileDropzoneProps {
	/** Keeps a list of files (`File[]`) instead of one `File`. */
	multiple?: boolean;
	value?: File | File[] | null;
	/** Called with the new file, list, or `null` once the last one is removed. */
	onChange?: (value: File | File[] | null) => void;
	disabled?: boolean;
	/** Accepted extensions, with or without the dot (`.csv` or `csv`); empty accepts any file. */
	extensions?: string[];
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
	"aria-invalid"?: boolean;
	"aria-describedby"?: string;
}

/** A file size in B, KB, or MB for the chosen-file line. */
function formatFileSize(bytes: number) {
	if (bytes < 1024) return `${bytes} B`;
	if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
	return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * A click-or-drop file picker with the chosen files listed below it as small `Attachment`s.
 * Not in shadcn. Filters by `extensions` and de-duplicates by name in `multiple` mode. The well
 * is the board's dashed `input` border on glass, 16px corner, 16px by 12px inside; dragging a
 * file over it turns the border `ring` on a `ring/10` fill.
 */
const FileDropzone = React.forwardRef<HTMLDivElement, FileDropzoneProps>(
	(
		{
			multiple = false,
			value,
			onChange,
			disabled = false,
			extensions = [],
			description = "Click to browse or drop a file",
			hint,
			draggingLabel = "Drop to upload",
			removeLabel = (fileName) => `Remove ${fileName}`,
			className,
			id,
			"aria-invalid": ariaInvalid,
			"aria-describedby": ariaDescribedBy,
		},
		ref,
	) => {
		const inputRef = React.useRef<HTMLInputElement>(null);
		const [dragging, setDragging] = React.useState(false);

		const files: File[] = React.useMemo(() => {
			if (!value) return [];
			return Array.isArray(value) ? value : [value];
		}, [value]);

		const accept = extensions.length ? extensions.join(",") : undefined;

		const processFiles = (incoming: FileList | File[]) => {
			const list = Array.from(incoming).filter((f) => {
				if (!extensions.length) return true;
				const ext = `.${f.name.split(".").pop()?.toLowerCase()}`;
				return extensions.some(
					(e) =>
						e.toLowerCase() === ext ||
						e.toLowerCase() === ext.slice(1),
				);
			});

			if (!list.length) return;

			if (multiple) {
				const merged = [...files, ...list].filter(
					(f, i, arr) =>
						arr.findIndex((x) => x.name === f.name) === i,
				);
				onChange?.(merged);
			} else {
				onChange?.(list[0]);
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

		const removeFile = (name: string) => {
			if (multiple) {
				const next = files.filter((f) => f.name !== name);
				onChange?.(next.length ? next : null);
			} else {
				onChange?.(null);
			}
		};

		return (
			<div
				ref={ref}
				data-slot="file-dropzone"
				className={cn("flex flex-col gap-2", className)}
			>
				<button
					type="button"
					id={id}
					disabled={disabled}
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
						glassBlur,
						focusRing,
						invalidRing,
						"border-input bg-glass text-foreground hover:border-ring data-dragging:border-ring data-dragging:bg-ring/10 flex w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border border-dashed px-3 py-4 text-sm transition-[color,box-shadow,border-color,background-color] disabled:pointer-events-none disabled:opacity-50",
					)}
				>
					<Upload
						aria-hidden="true"
						className={cn(
							"size-5",
							dragging ? "text-ring" : "text-muted-foreground",
						)}
					/>
					<span className="font-medium">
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
						{files.map((f) => (
							<li key={f.name} className="flex">
								<Attachment size="sm" className="w-full">
									<AttachmentMedia>
										<FileIcon />
									</AttachmentMedia>
									<AttachmentContent>
										<AttachmentTitle className="text-xs">
											{f.name}
										</AttachmentTitle>
										<AttachmentDescription>
											{formatFileSize(f.size)}
										</AttachmentDescription>
									</AttachmentContent>
									{!disabled && (
										<AttachmentActions>
											<AttachmentAction
												onClick={() =>
													removeFile(f.name)
												}
												aria-label={removeLabel(f.name)}
											>
												<X />
											</AttachmentAction>
										</AttachmentActions>
									)}
								</Attachment>
							</li>
						))}
					</ul>
				)}
			</div>
		);
	},
);

FileDropzone.displayName = "FileDropzone";

export { FileDropzone, type FileDropzoneProps };
