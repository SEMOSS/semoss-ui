import { type FormEvent, type ReactElement, useState } from "react";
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
import {
	Field,
	FieldDescription,
	FieldGroup,
	FieldLabel,
} from "@semoss/ui/field";
import { Input } from "@semoss/ui/input";
import {
	Select,
	SelectContent,
	SelectGroup,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@semoss/ui/select";
import { Spinner } from "@semoss/ui/spinner";
import { getErrorMessage } from "@semoss/utility/error";
import {
	type RunaiModel,
	type RunaiNodePool,
	scaleRunaiModel,
} from "@/api/runai-serving";

/** Props for {@link ScaleRunaiModelDialog}. */
export interface ScaleRunaiModelDialogProps {
	open: boolean;
	model: RunaiModel | null;
	nodePools: readonly RunaiNodePool[];
	onClose: () => void;
	onScaled: (model: RunaiModel) => void;
}

/** The scale Run:ai model dialog. */
export function ScaleRunaiModelDialog({
	open,
	model,
	nodePools,
	onClose,
	onScaled,
}: ScaleRunaiModelDialogProps): ReactElement {
	const [minReplicas, setMinReplicas] = useState(
		String(model?.autoscaling.minReplicas ?? 1),
	);
	const [maxReplicas, setMaxReplicas] = useState(
		String(model?.autoscaling.maxReplicas ?? 1),
	);
	const [metric, setMetric] = useState(
		model?.autoscaling.metric ?? "concurrency",
	);
	const [metricThreshold, setMetricThreshold] = useState(
		model?.autoscaling.metricThreshold !== null &&
			model?.autoscaling.metricThreshold !== undefined
			? String(model.autoscaling.metricThreshold)
			: "",
	);
	const [retention, setRetention] = useState(
		model?.autoscaling.scaleToZeroRetentionSeconds !== null &&
			model?.autoscaling.scaleToZeroRetentionSeconds !== undefined
			? String(model.autoscaling.scaleToZeroRetentionSeconds)
			: "",
	);
	const [gpus, setGpus] = useState(
		model?.requestedGpus !== null && model?.requestedGpus !== undefined
			? String(model.requestedGpus)
			: "",
	);
	const [nodePool, setNodePool] = useState(model?.nodePools[0] ?? "");
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const minNum = Number(minReplicas);
	const maxNum = Number(maxReplicas);
	const needsMetric =
		Number.isInteger(minNum) &&
		Number.isInteger(maxNum) &&
		minNum < maxNum &&
		!(minNum === 0 && maxNum === 1);

	const handleSubmit = async (event: FormEvent): Promise<void> => {
		event.preventDefault();
		if (!model) return;
		if (!Number.isInteger(minNum) || minNum < 0) {
			setError("Minimum replicas must be an integer >= 0.");
			return;
		}
		if (!Number.isInteger(maxNum) || maxNum < 1) {
			setError("Maximum replicas must be an integer >= 1.");
			return;
		}
		if (minNum > maxNum) {
			setError("Minimum replicas cannot exceed maximum replicas.");
			return;
		}
		if (
			minNum === 0 &&
			maxNum > 1 &&
			metric !== "concurrency" &&
			metric !== "throughput"
		) {
			setError(
				"Scale-to-zero with maxReplicas > 1 only supports concurrency or throughput metrics.",
			);
			return;
		}
		const retentionVal = retention.trim()
			? Number(retention.trim())
			: undefined;
		if (
			retentionVal !== undefined &&
			(!Number.isInteger(retentionVal) ||
				retentionVal < 0 ||
				retentionVal > 3600)
		) {
			setError("Scale-to-zero retention must be 0 to 3600 seconds.");
			return;
		}
		const gpuVal = gpus.trim() ? Number(gpus.trim()) : undefined;
		if (gpuVal !== undefined && (!Number.isFinite(gpuVal) || gpuVal <= 0)) {
			setError("GPU request must be a positive number.");
			return;
		}

		setIsSubmitting(true);
		setError(null);
		try {
			await scaleRunaiModel({
				workloadId: model.workloadId,
				minReplicas: minNum,
				maxReplicas: maxNum,
				metric: needsMetric ? metric : undefined,
				metricThreshold:
					needsMetric && metricThreshold.trim()
						? Number(metricThreshold.trim())
						: undefined,
				scaleToZeroRetentionSeconds:
					minNum === 0 ? retentionVal : undefined,
				gpuDevicesRequest:
					gpuVal !== undefined && gpuVal >= 1
						? Math.round(gpuVal)
						: undefined,
				gpuPortionRequest:
					gpuVal !== undefined && gpuVal < 1 ? gpuVal : undefined,
				nodePool: nodePool || undefined,
				projectId: model.projectId ?? undefined,
				clusterId: model.clusterId ?? undefined,
			});
			onScaled(model);
		} catch (cause: unknown) {
			setError(
				getErrorMessage(
					cause,
					`Could not update scaling for ${model.name}.`,
				),
			);
		} finally {
			setIsSubmitting(false);
		}
	};

	return (
		<Dialog
			open={open && model !== null}
			onOpenChange={(next) => {
				if (!next && !isSubmitting) onClose();
			}}
		>
			<DialogContent className="sm:max-w-md">
				<DialogHeader>
					<DialogTitle>Scale {model?.name}</DialogTitle>
					<DialogDescription>
						Live-update replicas, scale-to-zero, autoscaling
						thresholds, or GPU allocation via PATCH.
					</DialogDescription>
				</DialogHeader>

				<form onSubmit={handleSubmit} className="flex flex-col gap-4">
					<FieldGroup>
						<div className="grid gap-3 sm:grid-cols-2">
							<Field>
								<FieldLabel htmlFor="runai-scale-min">
									Min replicas
								</FieldLabel>
								<Input
									id="runai-scale-min"
									type="number"
									min={0}
									value={minReplicas}
									onChange={(e) =>
										setMinReplicas(e.target.value)
									}
								/>
								<FieldDescription>
									0 enables scale-to-zero.
								</FieldDescription>
							</Field>
							<Field>
								<FieldLabel htmlFor="runai-scale-max">
									Max replicas
								</FieldLabel>
								<Input
									id="runai-scale-max"
									type="number"
									min={1}
									value={maxReplicas}
									onChange={(e) =>
										setMaxReplicas(e.target.value)
									}
								/>
							</Field>
						</div>

						{needsMetric ? (
							<div className="grid gap-3 sm:grid-cols-2">
								<Field>
									<FieldLabel htmlFor="runai-scale-metric">
										Autoscaling metric
									</FieldLabel>
									<Select
										value={metric}
										onValueChange={setMetric}
										items={[
											{
												value: "concurrency",
												label: "Concurrency",
											},
											{
												value: "throughput",
												label: "Throughput",
											},
											{
												value: "latency",
												label: "Latency",
											},
										]}
									>
										<SelectTrigger id="runai-scale-metric">
											<SelectValue />
										</SelectTrigger>
										<SelectContent>
											<SelectGroup>
												<SelectItem value="concurrency">
													Concurrency
												</SelectItem>
												<SelectItem value="throughput">
													Throughput
												</SelectItem>
												{minNum > 0 ? (
													<SelectItem value="latency">
														Latency
													</SelectItem>
												) : null}
											</SelectGroup>
										</SelectContent>
									</Select>
								</Field>
								<Field>
									<FieldLabel htmlFor="runai-scale-threshold">
										Target threshold
									</FieldLabel>
									<Input
										id="runai-scale-threshold"
										type="number"
										min={1}
										value={metricThreshold}
										onChange={(e) =>
											setMetricThreshold(e.target.value)
										}
										placeholder="10"
									/>
								</Field>
							</div>
						) : null}

						{minNum === 0 ? (
							<Field>
								<FieldLabel htmlFor="runai-scale-retention">
									Scale-to-zero retention (seconds)
								</FieldLabel>
								<Input
									id="runai-scale-retention"
									type="number"
									min={0}
									max={3600}
									value={retention}
									onChange={(e) =>
										setRetention(e.target.value)
									}
									placeholder="0–3600"
								/>
							</Field>
						) : null}

						<div className="grid gap-3 sm:grid-cols-2">
							<Field>
								<FieldLabel htmlFor="runai-scale-gpus">
									GPUs per replica
								</FieldLabel>
								<Input
									id="runai-scale-gpus"
									value={gpus}
									onChange={(e) => setGpus(e.target.value)}
									placeholder="Unchanged"
								/>
							</Field>
							{nodePools.length > 0 ? (
								<Field>
									<FieldLabel htmlFor="runai-scale-pool">
										Node pool
									</FieldLabel>
									<Select
										value={nodePool}
										onValueChange={setNodePool}
									>
										<SelectTrigger id="runai-scale-pool">
											<SelectValue placeholder="Unchanged" />
										</SelectTrigger>
										<SelectContent>
											<SelectGroup>
												{nodePools.map((np) => (
													<SelectItem
														key={np.nodePoolId}
														value={np.name}
													>
														{np.name}
													</SelectItem>
												))}
											</SelectGroup>
										</SelectContent>
									</Select>
								</Field>
							) : null}
						</div>
					</FieldGroup>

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
						<Button type="submit" disabled={isSubmitting}>
							{isSubmitting ? (
								<Spinner className="size-4" />
							) : null}
							Save Scaling
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}
