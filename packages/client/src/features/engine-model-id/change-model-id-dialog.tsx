import { type ModelIdChange, setModelId } from "@semoss/sdk";
import { useSessionInsight } from "@semoss/sdk/react";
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
import { modelIdSchema } from "./model-id-schema";

const schema = z.object({ modelId: modelIdSchema });

type ChangeModelIdValues = z.infer<typeof schema>;

/** Props for {@link ChangeModelIdDialog}. */
export interface ChangeModelIdDialogProps {
	/** Whether the dialog is open */
	open: boolean;
	/** The model engine */
	engineId: string;
	/** The provider model id the engine calls now */
	modelId: string;
	/** Called when the dialog closes: with the change after one, or nothing */
	onClose: (change?: ModelIdChange) => void;
}

/**
 * Changes the provider model id a model engine calls. The engine restarts on
 * its next use and keeps its other settings, and the caller can then offer the
 * settings of the catalog entry the new id resolves to. Owners only. Mount it
 * with a new key each time it opens so the id starts from the current one.
 */
export const ChangeModelIdDialog = ({
	open,
	engineId,
	modelId,
	onClose,
}: ChangeModelIdDialogProps) => {
	const { insightId } = useSessionInsight();
	const form = useForm<ChangeModelIdValues>({
		resolver: zodResolver(schema),
		defaultValues: { modelId },
	});
	const { errors, isSubmitting } = form.formState;

	const handleSubmit = async (values: ChangeModelIdValues): Promise<void> => {
		if (values.modelId === modelId) {
			form.setError("modelId", {
				type: "validate",
				message: "The model already calls this ID",
			});
			return;
		}
		let change: ModelIdChange;
		try {
			change = await setModelId(
				{ engineId, modelId: values.modelId },
				insightId,
			);
		} catch (e: unknown) {
			form.setError("root.server", {
				type: "server",
				message: getErrorMessage(e, "Could not change the model ID"),
			});
			return;
		}
		toast.add({
			type: "success",
			title: `The model now calls ${change.modelId}`,
		});
		onClose(change);
	};

	return (
		<Dialog
			open={open}
			onOpenChange={(isOpen) => {
				if (!isOpen && !isSubmitting) {
					onClose();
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
							Change Model ID
						</DialogTitle>
						<DialogDescription>
							The ID the model sends its provider on every call.
							The model restarts on its next use with the new ID
							and keeps its other settings. When the model catalog
							has an entry for the new ID, you can apply its
							settings next.
						</DialogDescription>
					</DialogHeader>
					<FormInput
						name="modelId"
						label="Model ID"
						required
						autoComplete="off"
						spellCheck={false}
						disabled={isSubmitting}
						className="font-mono"
						data-testid="changeModelIdDialog-model-id-input"
					/>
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
							onClick={() => onClose()}
						>
							Cancel
						</Button>
						<Button
							type="submit"
							disabled={isSubmitting}
							data-testid="changeModelIdDialog-change-btn"
						>
							{isSubmitting ? (
								<Spinner className="size-4" />
							) : null}
							{isSubmitting ? "Changing..." : "Change Model ID"}
						</Button>
					</DialogFooter>
				</Form>
			</DialogContent>
		</Dialog>
	);
};
