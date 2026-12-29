import { useEffect, useId, useRef } from "react";
import { CATALOG_IMAGE_ACCEPT } from "@semoss/sdk";
import {
	Field,
	FieldDescription,
	FieldError,
	FieldLabel,
} from "@semoss/ui/field";
import { FormField, useFormContext } from "@semoss/ui/form";
import { Input } from "@semoss/ui/input";
import { AgentAvatar } from "@/components/common/agent-avatar";
import { useOptionalCollaborationSession } from "@/features/collaboration/state/collaboration-session.context";
import type { TwinProfile } from "./api/digital-twin";
import { TwinAvatarOptions } from "./twin-avatar-options";
import { useImagePreview } from "./use-image-preview";

interface TwinImageFieldProps {
	/** The saved twin's image, shown until another is chosen. */
	imageUrl?: string;
	/** A main twin with a dedicated studio already has its own generation entry. */
	uploadOnly?: boolean;
}

/**
 * The twin's image in its profile form: the portrait as it will show, beside
 * the file to replace it with, and options to generate where the server can
 * make them. The image is only uploaded when the form saves.
 */
export function TwinImageField({
	imageUrl,
	uploadOnly = false,
}: TwinImageFieldProps) {
	const id = useId();
	// only the two fields it reads, so a form that holds no more than a name and an image can show it too
	const form = useFormContext<Pick<TwinProfile, "name" | "image">>();
	const input = useRef<HTMLInputElement | null>(null);
	const name = form.watch("name");
	const image = form.watch("image");
	const preview = useImagePreview(image);
	const isDisabled = !imageUrl && form.formState.isSubmitting;
	// off on a server with no image model set, and where no session is around the form
	const session = useOptionalCollaborationSession();
	const canGenerate =
		!uploadOnly && session?.state.settings.avatarGeneration === true;
	// a file input cannot be given a value, only emptied: once the form's image is not the file it holds, it holds none
	useEffect(() => {
		if (
			input.current &&
			(input.current.files?.[0] ?? null) !== (image ?? null)
		)
			input.current.value = "";
	}, [image]);

	return (
		<FormField
			control={form.control}
			name="image"
			render={({ field, fieldState }) => (
				<Field data-invalid={Boolean(fieldState.error)}>
					<FieldLabel htmlFor={id}>Image</FieldLabel>
					<div
						className={
							imageUrl
								? "flex min-w-0 flex-col items-start gap-3 @sm/profile:flex-row @sm/profile:items-center"
								: "flex min-w-0 items-center gap-4"
						}
					>
						<AgentAvatar
							agent={{
								name: name.trim() || "Digital Twin",
								avatar: preview || imageUrl,
							}}
							size="lg"
						/>
						<Input
							id={id}
							type="file"
							name={field.name}
							ref={(node) => {
								field.ref(node);
								input.current = node;
							}}
							onBlur={field.onBlur}
							onChange={(event) =>
								field.onChange(event.target.files?.[0] ?? null)
							}
							accept={CATALOG_IMAGE_ACCEPT}
							disabled={isDisabled}
							aria-invalid={Boolean(fieldState.error)}
							aria-describedby={`${id}-hint${fieldState.error ? ` ${id}-error` : ""}`}
							className={
								imageUrl
									? "file:bg-card file:text-foreground min-h-11 w-full min-w-0 border-0 bg-transparent px-1 shadow-none file:me-2 file:rounded-md file:border file:px-3"
									: "min-h-11 w-full min-w-0"
							}
						/>
					</div>
					<FieldDescription id={`${id}-hint`}>
						{imageUrl
							? "PNG, JPEG or GIF, up to 10 MiB."
							: canGenerate
								? "Optional. Generate options or upload a PNG, JPEG or GIF, up to 10 MiB. It is saved when you save."
								: "Optional. A PNG, JPEG or GIF, up to 10 MiB. It is uploaded when you save."}
					</FieldDescription>
					{fieldState.error?.message && (
						<FieldError id={`${id}-error`}>
							{fieldState.error.message}
						</FieldError>
					)}
					{canGenerate && (
						<TwinAvatarOptions
							image={image}
							onPick={field.onChange}
							isDisabled={isDisabled}
						/>
					)}
				</Field>
			)}
		/>
	);
}
