import {
	applyModelCatalogMetadata,
	cloneEngine,
	getResourceNameError,
	setModelId,
	toResourceName,
} from "@semoss/sdk";
import { useSessionInsight } from "@semoss/sdk/react";
import { CatalogNewFormInput } from "@semoss/shared";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Button } from "@semoss/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import { Form, FormInput, useForm, z, zodResolver } from "@semoss/ui/form";
import { Spinner } from "@semoss/ui/spinner";
import { toast } from "@semoss/ui/toast";
import { getErrorMessage } from "@semoss/utility/error";
import { modelIdSchema } from "@/features/engine-model-id/model-id-schema";

/** Added to the engine's name for the name the clone starts with */
const DEFAULT_NAME_SUFFIX = " Copy";

const schema = z.object({
	name: z
		.string()
		.trim()
		.max(255, "Use 255 characters or fewer")
		// a clone's name follows the rule for a new engine's name, whatever
		// the engine's type
		.superRefine((name, ctx) => {
			const message = getResourceNameError(name);
			if (message) ctx.addIssue({ code: "custom", message });
		}),
	modelId: modelIdSchema.optional(),
});

type CloneEngineValues = z.infer<typeof schema>;

interface CloneEngineDialogProps {
	/** Whether the dialog is open */
	open: boolean;
	/** The engine to clone */
	engineId: string;
	/**
	 * The engine's name. The clone's name starts from it, without the characters
	 * a new engine's name cannot hold.
	 */
	engineName: string;
	/** What the catalog calls this kind of engine, such as "Database" */
	engineLabel: string;
	/**
	 * The provider model id a model engine calls. Given only for a model, it
	 * adds a Model ID field so the clone can call another model.
	 */
	modelId?: string;
	/** Called when the dialog closes: with the clone's id after a clone, or nothing */
	onSubmit: (cloneId?: string) => void;
}

/**
 * Names and clones an engine into a new private engine the signed in user
 * owns, with a copy of all its files, settings, metadata and image. A model's
 * clone can call another model: it then takes the model catalog's settings for
 * the new id, when the catalog has an entry for it. Mount it with a new key
 * each time it opens so the name starts from the engine's.
 */
export const CloneEngineDialog = ({
	open,
	engineId,
	engineName,
	engineLabel,
	modelId,
	onSubmit,
}: CloneEngineDialogProps) => {
	const { insightId } = useSessionInsight();
	const form = useForm<CloneEngineValues>({
		resolver: zodResolver(schema),
		defaultValues: {
			name: `${toResourceName(engineName)}${DEFAULT_NAME_SUFFIX}`.trim(),
			modelId,
		},
	});
	const { errors, isSubmitting } = form.formState;
	const label = engineLabel.toLowerCase();

	/**
	 * Point the clone at its new model id and take the catalog's settings for
	 * it. The clone is already made, so a failure here is reported and the
	 * dialog still closes on the clone.
	 */
	const moveCloneToModel = async (
		cloneId: string,
		cloned: string,
		newModelId: string,
	): Promise<void> => {
		let catalogKey: string | null;
		try {
			const change = await setModelId(
				{ engineId: cloneId, modelId: newModelId },
				insightId,
			);
			catalogKey = change.catalogKey;
		} catch (e: unknown) {
			toast.add({
				type: "warning",
				title: `${cloned}, but its model ID could not be changed: ${getErrorMessage(e, "unknown error")}`,
			});
			return;
		}
		if (!catalogKey) {
			toast.add({
				type: "warning",
				title: `${cloned}. It calls ${newModelId}, which the model catalog has no entry for, so it keeps the settings of ${engineName}.`,
			});
			return;
		}
		try {
			await applyModelCatalogMetadata({ engineId: cloneId }, insightId);
		} catch (e: unknown) {
			toast.add({
				type: "warning",
				title: `${cloned}. It calls ${newModelId}, but its settings could not be reset to the catalog's: ${getErrorMessage(e, "unknown error")}`,
			});
			return;
		}
		toast.add({
			type: "success",
			title: `${cloned}. It calls ${newModelId} with the model catalog's settings for it.`,
		});
	};

	const handleSubmit = async (values: CloneEngineValues): Promise<void> => {
		let cloneId: string;
		let cloneName: string;
		try {
			const clone = await cloneEngine(
				{ engineId, name: values.name },
				insightId,
			);
			cloneId = clone.engineId;
			cloneName = clone.name || values.name;
		} catch (e: unknown) {
			form.setError("root.server", {
				type: "server",
				message: getErrorMessage(e, `Could not clone the ${label}`),
			});
			return;
		}
		const cloned = `Cloned ${engineName} as ${cloneName}`;
		if (modelId && values.modelId && values.modelId !== modelId) {
			await moveCloneToModel(cloneId, cloned, values.modelId);
		} else {
			toast.add({ type: "success", title: cloned });
		}
		onSubmit(cloneId);
	};

	return (
		<Dialog
			open={open}
			onOpenChange={(isOpen) => {
				if (!isOpen && !isSubmitting) {
					onSubmit();
				}
			}}
		>
			<DialogContent showCloseButton={!isSubmitting}>
				<Form
					form={form}
					onSubmit={handleSubmit}
					noValidate
					aria-busy={isSubmitting}
					className="flex flex-col gap-6"
				>
					<DialogHeader>
						<DialogTitle className="text-base leading-6 font-medium">
							Clone {engineLabel}
						</DialogTitle>
						<DialogDescription>
							Makes a private copy of{" "}
							<span className="text-foreground font-medium">
								{engineName}
							</span>{" "}
							that you own, with its files, settings, description,
							tags and image. Its access is not copied. A {label}{" "}
							that connects to an outside system keeps the same
							connection, so the copy works with the same data
							there.
						</DialogDescription>
					</DialogHeader>
					<CatalogNewFormInput
						kind="engine"
						name="name"
						label="Name"
						required
						autoComplete="off"
						disabled={isSubmitting}
						data-testid="cloneEngineDialog-name-input"
					/>
					{modelId ? (
						<FormInput
							name="modelId"
							label="Model ID"
							description="The ID the clone sends its provider on every call. Give another model's ID and the clone calls that model with the model catalog's settings for it."
							required
							autoComplete="off"
							spellCheck={false}
							disabled={isSubmitting}
							className="font-mono"
							data-testid="cloneEngineDialog-model-id-input"
						/>
					) : null}
					{errors.root?.server?.message ? (
						<Alert variant="destructive">
							<AlertDescription>
								{errors.root.server.message}
							</AlertDescription>
						</Alert>
					) : null}
					<DialogFooter>
						<Button
							type="button"
							variant="outline"
							disabled={isSubmitting}
							onClick={() => onSubmit()}
						>
							Cancel
						</Button>
						<Button
							type="submit"
							disabled={isSubmitting}
							data-testid="cloneEngineDialog-clone-btn"
						>
							{isSubmitting ? (
								<Spinner className="size-4" />
							) : null}
							{isSubmitting
								? "Cloning..."
								: `Clone ${engineLabel}`}
						</Button>
					</DialogFooter>
				</Form>
			</DialogContent>
		</Dialog>
	);
};
