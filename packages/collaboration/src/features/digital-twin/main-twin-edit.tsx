import { useId, useLayoutEffect, useRef } from "react";
import { useTranslation } from "@semoss/i18n";
import { getCatalogImageValidationError } from "@semoss/sdk";
import { useInsight } from "@semoss/sdk/react";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Button } from "@semoss/ui/button";
import {
	Form,
	FormActions,
	FormInput,
	useForm,
	z,
	zodResolver,
} from "@semoss/ui/form";
import { toast } from "@semoss/ui/toast";
import { H3, P } from "@semoss/ui/typography";
import { personPhotoUrl } from "@/features/collaboration/api/person-photo";
import { mapMainTwin } from "@/features/collaboration/live/live-state";
import { useCollaborationSession } from "@/features/collaboration/state/collaboration-session.context";
import { saveMainTwin } from "./api/main-twin";
import { TwinImageField } from "./twin-image-field";
import { useMainTwin } from "./use-main-twin";

const NAME_MAX_LENGTH = 80;
const schema = z.object({
	// empty goes back to the default name
	name: z
		.string()
		.trim()
		.max(
			NAME_MAX_LENGTH,
			`Keep the name to ${NAME_MAX_LENGTH} characters or fewer.`,
		),
	image: z
		.instanceof(File)
		.nullable()
		.superRefine((file, context) => {
			const message = file && getCatalogImageValidationError(file);
			if (message) context.addIssue({ code: "custom", message });
		}),
	// drop the saved picture, so the person's Microsoft photo stands in again
	usePhoto: z.boolean(),
});
type MainTwinValues = z.infer<typeof schema>;

/**
 * The name and picture of the signed-in person's own Digital Twin. Mounted
 * while it is open, so each opening starts from what is saved. A save sends
 * only what was changed, and every open surface then shows it.
 */
export function MainTwinEdit({ onClose }: { onClose: () => void }) {
	const titleId = useId();
	const title = useRef<HTMLHeadingElement>(null);
	useLayoutEffect(() => {
		title.current?.focus();
	}, []);
	const { actions } = useInsight();
	const { t } = useTranslation("twinStudio");
	const { state, dispatch } = useCollaborationSession();
	const twin = useMainTwin();
	const email = state.liveProfile?.email;
	const photo = email ? personPhotoUrl(email) : undefined;
	const form = useForm<MainTwinValues>({
		resolver: zodResolver(schema),
		defaultValues: { name: twin.name, image: null, usePhoto: false },
	});
	const { errors, isSubmitting } = form.formState;
	const usePhoto = form.watch("usePhoto");
	const hasNewImage = form.watch("image") !== null;

	const handleSubmit = async (values: MainTwinValues): Promise<void> => {
		const changes = {
			name: values.name === twin.name ? undefined : values.name,
			// a picture chosen after going back to the photo is the one to keep
			image:
				values.image ?? (values.usePhoto ? ("" as const) : undefined),
		};
		if (changes.name === undefined && changes.image === undefined) {
			onClose();
			return;
		}
		let saved: Awaited<ReturnType<typeof saveMainTwin>>;
		try {
			saved = await saveMainTwin(actions, changes);
		} catch (cause) {
			form.setError("root.server", {
				type: "server",
				message:
					cause instanceof Error
						? cause.message
						: "Your Digital Twin could not be saved.",
			});
			return;
		}
		const mainTwin = mapMainTwin(saved, twin.agentId);
		if (mainTwin) dispatch({ type: "main-twin.server", mainTwin });
		toast.add({ type: "success", title: "Digital Twin saved" });
		onClose();
	};

	return (
		<section
			aria-labelledby={titleId}
			className="grid min-w-0 gap-5 border-t p-4 @2xl:p-6 @3xl:grid-cols-3 @3xl:gap-8"
			onKeyDown={(event) => {
				if (
					event.key === "Escape" &&
					!isSubmitting &&
					!event.defaultPrevented
				)
					onClose();
			}}
		>
			<div className="space-y-1">
				<H3
					id={titleId}
					ref={title}
					tabIndex={-1}
					className="outline-none"
				>
					Name and Picture
				</H3>
				<P className="text-muted-foreground">
					What your Digital Twin is called and how it looks. Only you
					see them.
				</P>
			</div>
			<Form
				form={form}
				onSubmit={handleSubmit}
				noValidate
				aria-busy={isSubmitting}
				className="@container/profile flex min-w-0 flex-col gap-4 @3xl:col-span-2"
			>
				<fieldset disabled={isSubmitting} className="contents">
					<FormInput
						name="name"
						label="Name"
						autoComplete="off"
						description="Leave it empty to go back to the name it started with."
					/>
					<TwinImageField
						imageUrl={usePhoto ? photo : twin.avatar}
						uploadOnly={state.settings.twinStudio}
					/>
					{state.mainTwin?.hasStudio && (hasNewImage || usePhoto) && (
						<Alert>
							<AlertDescription>{t("reset")}</AlertDescription>
						</Alert>
					)}
					{twin.isSaved && (
						<div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
							<Button
								type="button"
								variant="outline"
								size="sm"
								className="pointer-coarse:min-h-11"
								onClick={() => {
									form.setValue("image", null, {
										shouldValidate: true,
									});
									form.setValue("usePhoto", true);
								}}
							>
								Use My Microsoft Photo
							</Button>
							{/* always there, so a screen reader hears the change */}
							<output className="text-muted-foreground min-w-0 text-sm">
								{usePhoto && !hasNewImage
									? "Your Microsoft photo is used once you save."
									: ""}
							</output>
						</div>
					)}
				</fieldset>
				{errors.root?.server?.message && (
					<Alert variant="destructive">
						<AlertDescription>
							{errors.root.server.message}
						</AlertDescription>
					</Alert>
				)}
				<FormActions
					isSubmitting={isSubmitting}
					submitLabel={isSubmitting ? "Saving..." : "Save"}
					onCancel={onClose}
				/>
			</Form>
		</section>
	);
}
