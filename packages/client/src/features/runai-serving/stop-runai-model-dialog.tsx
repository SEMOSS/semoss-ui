import { type ReactElement, useId, useState } from "react";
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
import { RadioGroup, RadioGroupItem } from "@semoss/ui/radio-group";
import { Spinner } from "@semoss/ui/spinner";
import { getErrorMessage } from "@semoss/utility/error";
import {
	type RunaiModel,
	type RunaiStopMode,
	stopRunaiModel,
} from "@/api/runai-serving";

/** Props for {@link StopRunaiModelDialog}. */
export interface StopRunaiModelDialogProps {
	open: boolean;
	model: RunaiModel | null;
	initialMode: RunaiStopMode;
	onClose: () => void;
	onStopped: (model: RunaiModel, mode: RunaiStopMode) => void;
}

/** The stop Run:ai model dialog. */
export function StopRunaiModelDialog({
	open,
	model,
	initialMode,
	onClose,
	onStopped,
}: StopRunaiModelDialogProps): ReactElement {
	const baseId = useId();
	const scaleZeroId = `${baseId}-scale-to-zero`;
	const deleteId = `${baseId}-delete`;
	const [mode, setMode] = useState<RunaiStopMode>(initialMode);
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const handleConfirm = async (): Promise<void> => {
		if (!model) return;
		setIsSubmitting(true);
		setError(null);
		try {
			await stopRunaiModel(
				model.workloadId,
				mode,
				model.projectId ?? undefined,
				model.clusterId ?? undefined,
			);
			onStopped(model, mode);
		} catch (cause: unknown) {
			setError(getErrorMessage(cause, `Could not stop ${model.name}.`));
		} finally {
			setIsSubmitting(false);
		}
	};

	const isDelete = mode === "delete";

	return (
		<Dialog
			open={open && model !== null}
			onOpenChange={(next) => {
				if (!next && !isSubmitting) onClose();
			}}
		>
			<DialogContent className="sm:max-w-md">
				<DialogHeader>
					<DialogTitle>
						{isDelete
							? `Delete ${model?.name ?? "workload"}?`
							: `Spin down ${model?.name ?? "model"}?`}
					</DialogTitle>
					<DialogDescription>
						Choose whether to scale this inference down to zero
						replicas (keeping its endpoint URL and configuration) or
						delete the workload from Run:ai.
					</DialogDescription>
				</DialogHeader>

				<RadioGroup
					value={mode}
					onValueChange={(v) => {
						if (v === "scale_to_zero" || v === "delete") {
							setMode(v);
							setError(null);
						}
					}}
					className="flex flex-col gap-2"
				>
					<label
						htmlFor={scaleZeroId}
						className="hover:bg-muted/40 flex cursor-pointer items-start gap-3 rounded-lg border p-3"
					>
						<RadioGroupItem
							id={scaleZeroId}
							value="scale_to_zero"
							className="mt-0.5"
						/>
						<div className="flex flex-col gap-0.5">
							<span className="text-sm font-medium">
								Scale to zero (recommended)
							</span>
							<span className="text-muted-foreground text-xs">
								Sets minReplicas=0 and initialReplicas=0 to
								release GPUs while preserving the workload,
								endpoint URL, and linked SEMOSS engines. If your
								cluster forbids zero initial scale when GPU
								quota is full, choose Delete workload instead.
							</span>
						</div>
					</label>
					<label
						htmlFor={deleteId}
						className="hover:bg-muted/40 flex cursor-pointer items-start gap-3 rounded-lg border p-3"
					>
						<RadioGroupItem
							id={deleteId}
							value="delete"
							className="mt-0.5"
						/>
						<div className="flex flex-col gap-0.5">
							<span className="text-sm font-medium">
								Delete workload
							</span>
							<span className="text-muted-foreground text-xs">
								Removes the inference workload completely from
								Run:ai. Re-deploy from a template or custom spec
								later to bring it back.
							</span>
						</div>
					</label>
				</RadioGroup>

				{error ? (
					<Alert variant="destructive">
						<AlertDescription className="break-words">
							{error}
						</AlertDescription>
					</Alert>
				) : null}

				<DialogFooter>
					<Button
						type="button"
						variant="outline"
						onClick={onClose}
						disabled={isSubmitting}
					>
						Cancel
					</Button>
					<Button
						type="button"
						variant={isDelete ? "destructive" : "default"}
						onClick={handleConfirm}
						disabled={isSubmitting}
					>
						{isSubmitting ? <Spinner className="size-4" /> : null}
						{isDelete ? "Delete Workload" : "Scale to Zero"}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
