"use client";

import { ImageIcon, RefreshCwIcon, Trash2Icon } from "lucide-react";
import * as React from "react";
import { Button } from "@/components/button";
import { useObjectUrl } from "@/hooks/use-object-url";
import {
	checkFiles,
	describeFile,
	type FileRejection,
	splitAccept,
} from "@/lib/file-match";
import { focusRing, invalidRing, surfaceBlur } from "@/lib/recipes";
import { cn } from "@/lib/utils";

/** The image types the board's picker takes by default: PNG, JPEG, and GIF. */
const DEFAULT_IMAGE_ACCEPT = "image/png,image/jpeg,image/gif";

/** Props for `ImagePicker`: one image file, its limits, the preview shape, and the labels. */
type ImagePickerProps = {
	/** The chosen image; `null` when there is none. */
	value?: File | null;
	/** Called with the picked image, or `null` when it is removed. */
	onChange?: (value: File | null) => void;
	/**
	 * A saved image to show while `value` is empty, such as the current logo's URL. Removing it
	 * calls `onChange(null)`; the caller clears this too.
	 */
	previewUrl?: string | null;
	/** Title of the chosen state when it shows `previewUrl` rather than a picked file. */
	previewLabel?: React.ReactNode;
	/** Accepted types as an `accept` string: MIME types, families, or extensions. */
	accept?: string;
	/** Largest accepted image, in bytes; larger files go to `onReject`. */
	maxSize?: number;
	/** Called with a refused file and why, so the caller can show an error. */
	onReject?: (rejections: FileRejection[]) => void;
	/** The preview tile: a rounded `square` or a `circle` (an avatar). */
	shape?: "square" | "circle";
	/**
	 * `default` shows an 80px tile with labelled Replace and Remove; `sm` a 48px tile with
	 * icon-only buttons (their text stays as the accessible name and a tooltip) for tight spots
	 * such as table rows.
	 */
	size?: "default" | "sm";
	disabled?: boolean;
	/** The empty well's main line. */
	description?: React.ReactNode;
	/** A 12px muted line under it, such as the accepted types and size limit. */
	hint?: React.ReactNode;
	/** The main line while a file is dragged over the well. */
	draggingLabel?: React.ReactNode;
	/** The replace button's text. */
	replaceLabel?: React.ReactNode;
	/** The remove button's text. */
	removeLabel?: React.ReactNode;
	/** Alt text of the preview. */
	previewAlt?: string;
	className?: string;
	/** Id of the picker's first button, so a `<label htmlFor>` names it. */
	id?: string;
	/**
	 * Id of the field's label. The well is then named by the label and its main line, and the
	 * chosen state's buttons by the label, their own text, and the file name, so each name keeps
	 * the visible words (WCAG 2.5.3). The Form wrapper passes it.
	 */
	"aria-labelledby"?: string;
	"aria-invalid"?: boolean;
	"aria-describedby"?: string;
};

/**
 * One image file with an upload well and a preview. Empty, it is the FileDropzone well with an
 * image icon; chosen, an 80px preview tile (rounded `square` or `circle`) beside the file name,
 * `248 KB · PNG`, and labelled Replace (`outline`) and Remove (`ghost`) buttons, or at `size="sm"`
 * a 48px tile with icon-only buttons; dropping on the
 * chosen state replaces the image. Every file is checked against `accept` and `maxSize`, since a
 * drop skips the browser's filter; refusals go to `onReject` and leave the value as it was. The
 * preview is an object URL revoked when the file changes. Not in shadcn.
 */
const ImagePicker = React.forwardRef<HTMLDivElement, ImagePickerProps>(
	function ImagePicker(
		{
			value = null,
			onChange,
			previewUrl,
			previewLabel = "Current image",
			accept = DEFAULT_IMAGE_ACCEPT,
			maxSize,
			onReject,
			shape = "square",
			size = "default",
			disabled = false,
			description = "Click to browse or drop an image",
			hint,
			draggingLabel = "Drop to upload",
			replaceLabel = "Replace",
			removeLabel = "Remove",
			previewAlt = "Chosen image preview",
			className,
			id,
			"aria-invalid": ariaInvalid,
			"aria-describedby": ariaDescribedBy,
			"aria-labelledby": ariaLabelledBy,
		},
		ref,
	) {
		const inputRef = React.useRef<HTMLInputElement>(null);
		const partId = React.useId();
		// The focused button unmounts when the state flips (Remove, or a pick from the dialog), so
		// focus moves to the button that takes its place instead of falling to the page.
		const moveFocus = React.useRef(false);
		const focusOnMount = (element: HTMLElement | null) => {
			if (element && moveFocus.current) {
				moveFocus.current = false;
				element.focus();
			}
		};
		const labelledBy = (...own: string[]) =>
			[ariaLabelledBy, ...own].filter(Boolean).join(" ");
		const [dragging, setDragging] = React.useState(false);
		const fileUrl = useObjectUrl(value);
		const src = fileUrl ?? (value ? null : previewUrl) ?? null;
		const chosen = value !== null || !!previewUrl;
		const compact = size === "sm";
		// At `sm` the button text is visually hidden but still names the button, and doubles as its tooltip.
		const tooltip = (label: React.ReactNode) =>
			compact && typeof label === "string" ? label : undefined;

		const take = (incoming: FileList | File[]) => {
			const list = Array.from(incoming).slice(0, 1);
			const { accepted, rejected } = checkFiles(
				list,
				splitAccept(accept),
				maxSize,
			);
			if (rejected.length) onReject?.(rejected);
			if (accepted[0]) onChange?.(accepted[0]);
		};

		const browse = () => inputRef.current?.click();

		const dropProps = {
			onDragEnter: (e: React.DragEvent) => {
				e.preventDefault();
				if (!disabled) setDragging(true);
			},
			onDragOver: (e: React.DragEvent) => e.preventDefault(),
			onDragLeave: (e: React.DragEvent) => {
				e.preventDefault();
				setDragging(false);
			},
			onDrop: (e: React.DragEvent) => {
				e.preventDefault();
				setDragging(false);
				if (!disabled) take(e.dataTransfer.files);
			},
		};

		const fileInput = (
			<input
				ref={inputRef}
				type="file"
				accept={accept}
				disabled={disabled}
				tabIndex={-1}
				aria-hidden="true"
				className="hidden"
				onChange={(e) => {
					moveFocus.current = true;
					if (e.target.files) take(e.target.files);
					e.target.value = "";
				}}
			/>
		);

		if (!chosen) {
			return (
				<div
					ref={ref}
					data-slot="image-picker"
					data-state="empty"
					className={cn("flex flex-col", className)}
				>
					<button
						ref={focusOnMount}
						type="button"
						id={id}
						disabled={disabled}
						aria-labelledby={
							ariaLabelledBy
								? labelledBy(`${partId}-description`)
								: undefined
						}
						aria-invalid={ariaInvalid}
						aria-describedby={ariaDescribedBy}
						data-dragging={dragging || undefined}
						onClick={browse}
						{...dropProps}
						className={cn(
							surfaceBlur,
							focusRing,
							invalidRing,
							"border-input bg-control text-foreground hover:border-ring data-dragging:border-ring data-dragging:bg-ring/10 flex w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border border-dashed px-3 py-4 text-sm transition-[color,box-shadow,border-color,background-color] disabled:pointer-events-none disabled:opacity-50",
						)}
					>
						<ImageIcon
							aria-hidden="true"
							className={cn(
								"size-5",
								dragging
									? "text-ring"
									: "text-muted-foreground",
							)}
						/>
						<span
							id={`${partId}-description`}
							className="font-medium"
						>
							{dragging ? draggingLabel : description}
						</span>
						{hint && (
							<span className="text-muted-foreground text-xs">
								{hint}
							</span>
						)}
					</button>
					{fileInput}
				</div>
			);
		}

		return (
			<div
				ref={ref}
				data-slot="image-picker"
				data-state="chosen"
				data-size={size}
				data-dragging={dragging || undefined}
				aria-disabled={disabled || undefined}
				{...dropProps}
				className={cn(
					"group/image-picker data-dragging:ring-ring data-dragging:ring-offset-background flex w-full items-center gap-3 rounded-2xl transition-shadow data-dragging:ring-2 data-dragging:ring-offset-2",
					className,
				)}
			>
				<div
					data-slot="image-picker-preview"
					data-shape={shape}
					data-size={size}
					className="bg-muted inset-ring-edge flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-xl inset-ring group-aria-disabled/image-picker:opacity-50 data-[shape=circle]:rounded-full data-[size=sm]:size-12"
				>
					{src ? (
						<img
							src={src}
							alt={previewAlt}
							className="size-full object-cover"
						/>
					) : (
						<ImageIcon
							aria-hidden="true"
							className="text-muted-foreground size-6"
						/>
					)}
				</div>
				<div className="flex min-w-0 flex-1 flex-col gap-2">
					<div className="flex min-w-0 flex-col group-aria-disabled/image-picker:opacity-50">
						<span
							id={`${partId}-title`}
							data-slot="image-picker-title"
							className="truncate text-sm font-medium"
						>
							{value ? value.name : previewLabel}
						</span>
						{value && (
							<span className="text-muted-foreground mt-0.5 truncate text-xs">
								{describeFile(value)}
							</span>
						)}
					</div>
					<div className="flex flex-wrap gap-1.5">
						<Button
							ref={focusOnMount}
							type="button"
							id={id}
							variant="outline"
							size={compact ? "icon-sm" : "sm"}
							title={tooltip(replaceLabel)}
							disabled={disabled}
							aria-labelledby={labelledBy(
								`${partId}-replace`,
								`${partId}-title`,
							)}
							aria-invalid={ariaInvalid}
							aria-describedby={ariaDescribedBy}
							onClick={browse}
						>
							<RefreshCwIcon data-icon="inline-start" />
							<span
								id={`${partId}-replace`}
								className={cn(compact && "sr-only")}
							>
								{replaceLabel}
							</span>
						</Button>
						<Button
							type="button"
							variant="ghost"
							size={compact ? "icon-sm" : "sm"}
							title={tooltip(removeLabel)}
							disabled={disabled}
							aria-labelledby={labelledBy(
								`${partId}-remove`,
								`${partId}-title`,
							)}
							onClick={() => {
								moveFocus.current = true;
								onChange?.(null);
							}}
						>
							<Trash2Icon data-icon="inline-start" />
							<span
								id={`${partId}-remove`}
								className={cn(compact && "sr-only")}
							>
								{removeLabel}
							</span>
						</Button>
					</div>
				</div>
				{fileInput}
			</div>
		);
	},
);

export type { FileRejection } from "@/lib/file-match";
export { DEFAULT_IMAGE_ACCEPT, ImagePicker, type ImagePickerProps };
