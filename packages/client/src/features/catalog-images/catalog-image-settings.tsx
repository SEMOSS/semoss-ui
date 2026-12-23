import { ImageIcon } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import {
	CATALOG_IMAGE_ACCEPT,
	getCatalogImageValidationError,
	uploadEngineImage,
	uploadProjectImage,
} from "@semoss/sdk";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Avatar, AvatarFallback, AvatarImage } from "@semoss/ui/avatar";
import { Button } from "@semoss/ui/button";
import {
	Card,
	CardAction,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@semoss/ui/card";
import {
	Field,
	FieldDescription,
	FieldError,
	FieldLabel,
} from "@semoss/ui/field";
import { Form, FormField, useForm, z, zodResolver } from "@semoss/ui/form";
import { Input } from "@semoss/ui/input";
import { Spinner } from "@semoss/ui/spinner";
import { toast } from "@semoss/ui/toast";
import { Muted } from "@semoss/ui/typography";
import {
	type CatalogImageResource,
	refreshCatalogImage,
	useCatalogImageUrl,
} from "./use-catalog-image";

const schema = z.object({
	image: z
		.instanceof(File)
		.nullable()
		.superRefine((file, ctx) => {
			const message = file
				? getCatalogImageValidationError(file)
				: "Choose an image to upload.";
			if (message) ctx.addIssue({ code: "custom", message });
		}),
});
type ImageValues = z.infer<typeof schema>;

interface CatalogImageSettingsProps {
	/** Resource kind used by the SDK upload function. */
	resource: CatalogImageResource;
	/** Saved resource ID. Mount with this ID as the key when switching records. */
	id: string;
	/** Resource display name. */
	name: string;
	/** Uploads require owner or edit permission; the server verifies this too. */
	canEdit: boolean;
}

/** Preview and explicitly upload a catalog image, preserving failed uploads for retry. */
export function CatalogImageSettings({
	resource,
	id,
	name,
	canEdit,
}: CatalogImageSettingsProps) {
	const inputId = useId();
	const inputRef = useRef<HTMLInputElement | null>(null);
	const uploadPending = useRef(false);
	const savedImageUrl = useCatalogImageUrl(resource, id);
	const [preview, setPreview] = useState("");
	const form = useForm<ImageValues>({
		resolver: zodResolver(schema),
		defaultValues: { image: null },
		mode: "onChange",
	});
	const selectedImage = form.watch("image");
	const { errors, isSubmitting } = form.formState;

	useEffect(() => {
		if (!selectedImage || getCatalogImageValidationError(selectedImage)) {
			setPreview("");
			return;
		}
		const url = URL.createObjectURL(selectedImage);
		setPreview(url);
		return () => URL.revokeObjectURL(url);
	}, [selectedImage]);

	const resetSelection = (): void => {
		form.reset({ image: null });
		if (inputRef.current) inputRef.current.value = "";
	};

	const handleSubmit = async ({ image }: ImageValues): Promise<void> => {
		if (!canEdit || !image || uploadPending.current) return;
		uploadPending.current = true;
		try {
			if (resource === "PROJECT") await uploadProjectImage(id, image);
			else await uploadEngineImage(id, image);
		} catch (error: unknown) {
			form.setError("root.server", {
				type: "server",
				message:
					error instanceof Error
						? error.message
						: "Could not upload the image. Please try again.",
			});
			return;
		} finally {
			uploadPending.current = false;
		}
		refreshCatalogImage(resource, id);
		resetSelection();
		toast.add({ type: "success", title: "Catalog image updated" });
	};

	const handleDiscard = (): void => {
		resetSelection();
		inputRef.current?.focus();
	};

	const card = (
		<Card>
			<CardHeader className="border-b">
				<CardTitle>Image</CardTitle>
				<CardDescription className="break-words">
					Update the image shown for {name} in the catalog.
				</CardDescription>
				{canEdit && (selectedImage || isSubmitting) ? (
					<CardAction className="flex gap-2 self-center">
						<Button
							type="button"
							variant="outline"
							size="sm"
							disabled={isSubmitting}
							onClick={handleDiscard}
						>
							Discard
						</Button>
						<Button type="submit" size="sm" disabled={isSubmitting}>
							{isSubmitting ? (
								<Spinner className="size-4" />
							) : null}
							{isSubmitting ? "Saving..." : "Save"}
						</Button>
					</CardAction>
				) : null}
			</CardHeader>
			<CardContent className="space-y-4">
				<Avatar aria-hidden="true" className="size-24 rounded-lg">
					<AvatarImage
						src={preview || savedImageUrl}
						alt=""
						className="object-contain"
					/>
					<AvatarFallback className="rounded-lg">
						<ImageIcon
							aria-hidden="true"
							className="text-muted-foreground size-8"
						/>
					</AvatarFallback>
				</Avatar>
				{canEdit ? (
					<>
						<FormField
							control={form.control}
							name="image"
							render={({ field, fieldState }) => (
								<Field data-invalid={Boolean(fieldState.error)}>
									<FieldLabel htmlFor={inputId}>
										Choose image
									</FieldLabel>
									<Input
										id={inputId}
										type="file"
										name={field.name}
										ref={(node) => {
											field.ref(node);
											inputRef.current = node;
										}}
										onBlur={field.onBlur}
										onChange={(event) => {
											field.onChange(
												event.target.files?.[0] ?? null,
											);
											form.clearErrors("root");
										}}
										accept={CATALOG_IMAGE_ACCEPT}
										disabled={isSubmitting}
										aria-invalid={Boolean(fieldState.error)}
										aria-describedby={`${inputId}-hint${fieldState.error ? ` ${inputId}-error` : ""}`}
										className="min-h-11 w-full min-w-0"
									/>
									<FieldDescription id={`${inputId}-hint`}>
										PNG, JPEG, or GIF, up to 10 MiB. Choose
										a file, then save to upload it.
									</FieldDescription>
									{fieldState.error?.message && (
										<FieldError id={`${inputId}-error`}>
											{fieldState.error.message}
										</FieldError>
									)}
								</Field>
							)}
						/>
						{errors.root?.server?.message && (
							<Alert variant="destructive">
								<AlertDescription>
									{errors.root.server.message}
								</AlertDescription>
							</Alert>
						)}
					</>
				) : (
					<Muted>
						You need edit permission to change this image.
					</Muted>
				)}
			</CardContent>
		</Card>
	);

	if (!canEdit) {
		return card;
	}

	// the whole card is the form, so the header's Save submits it
	return (
		<Form
			form={form}
			onSubmit={handleSubmit}
			noValidate
			aria-label="Catalog image"
			aria-busy={isSubmitting}
			onSubmitCapture={(event) => {
				if (uploadPending.current) {
					event.preventDefault();
					event.stopPropagation();
				}
			}}
		>
			{card}
		</Form>
	);
}
