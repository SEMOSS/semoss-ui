import { Lock, Play, Plus, Trash2, X } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "@semoss/ui/button";
import { Field, FieldLabel } from "@semoss/ui/field";
import { Input } from "@semoss/ui/input";
import { Textarea } from "@semoss/ui/textarea";
import type { AutomationNode } from "../../../domain/automation.types";
import type { AutomationGlobalVariable } from "../../../domain/automation-workflow.types";
import { SchedulePanel } from "../schedule-dialog";

interface TriggerEditPanelProps {
	appId: string;
	description: string;
	onDescriptionChange: (value: string) => void;
	onClose: () => void;
	onPrepareSchedule: () => Promise<boolean>;
	step: AutomationNode;
	onUpdate: (step: AutomationNode) => void;
	/** Retained for host compatibility; trigger nodes never expose Python. */
	devMode?: boolean;
	readOnly?: boolean;
}

interface GlobalInputRow {
	id: string;
	value: AutomationGlobalVariable;
}

type OptionalTriggerMode = "schedule" | "event-based";

function createGlobalInputRow(value: AutomationGlobalVariable): GlobalInputRow {
	return { id: crypto.randomUUID(), value };
}

export function TriggerEditPanel({
	appId,
	description,
	onDescriptionChange,
	onClose,
	onPrepareSchedule,
	step,
	onUpdate,
	readOnly = false,
}: TriggerEditPanelProps) {
	const [globalRows, setGlobalRows] = useState<GlobalInputRow[]>(() => {
		const globals = Array.isArray(step.workflowConfig?.globals)
			? (step.workflowConfig.globals as AutomationGlobalVariable[])
			: [];
		return globals.map(createGlobalInputRow);
	});
	const manualTriggerHeadingId = useId();
	const scheduleTriggerHeadingId = useId();
	const eventTriggerHeadingId = useId();
	const optionalTriggerModes: OptionalTriggerMode[] = Array.isArray(
		step.workflowConfig?.triggerModes,
	)
		? step.workflowConfig.triggerModes.filter(
				(mode): mode is OptionalTriggerMode =>
					mode === "schedule" || mode === "event-based",
			)
		: step.workflowConfig?.triggerType === "schedule" ||
				step.workflowConfig?.triggerType === "event-based"
			? [step.workflowConfig.triggerType]
			: [];

	const updateOptionalTriggerMode = (
		mode: OptionalTriggerMode,
		enabled: boolean,
	) => {
		if (readOnly) return;
		const triggerModes = enabled
			? [...optionalTriggerModes, mode]
			: optionalTriggerModes.filter((item) => item !== mode);
		onUpdate({
			...step,
			workflowConfig: {
				...step.workflowConfig,
				triggerModes,
			},
		});
	};

	const updateGlobals = (nextRows: GlobalInputRow[]) => {
		if (readOnly) return;
		setGlobalRows(nextRows);
		onUpdate({
			...step,
			workflowConfig: {
				...step.workflowConfig,
				globals: nextRows.map((row) => row.value),
			},
		});
	};

	return (
		<div className="flex h-full flex-col">
			<div className="flex items-center justify-between border-b px-4 py-3">
				<div className="flex items-center gap-2">
					<span className="bg-success/15 flex h-7 w-7 items-center justify-center rounded-lg">
						<Play
							className="text-success h-3.5 w-3.5"
							aria-hidden
						/>
					</span>
					<span className="text-sm font-semibold">Trigger</span>
					{readOnly && (
						<span className="bg-background text-muted-foreground border-edge flex items-center gap-1 rounded-xl border px-1.5 py-0.5 text-xs">
							<Lock className="size-3" aria-hidden />
							View only
						</span>
					)}
				</div>
				<Button
					size="sm"
					variant="ghost"
					className="size-8 p-0"
					onClick={onClose}
					aria-label="Close trigger editor"
				>
					<X className="size-4" aria-hidden />
				</Button>
			</div>
			<div className="flex-1 overflow-y-auto px-4 py-4">
				<div className="space-y-4">
					<section className="border-edge rounded-2xl border p-3">
						<Field>
							<FieldLabel className="text-xs">
								Description
							</FieldLabel>
							<Textarea
								className="resize-none text-sm"
								rows={3}
								value={description}
								onChange={(event) => {
									if (!readOnly)
										onDescriptionChange(event.target.value);
								}}
								placeholder="I want to monitor new files and notify my team"
								readOnly={readOnly}
							/>
						</Field>
					</section>
					<section
						className="border-edge space-y-1 rounded-2xl border p-3"
						aria-labelledby={manualTriggerHeadingId}
					>
						<h3
							id={manualTriggerHeadingId}
							className="text-sm font-medium"
						>
							Manual
						</h3>
						<p className="text-muted-foreground text-xs">
							Run this automation directly from the workspace.
						</p>
					</section>
					<section
						className="border-edge space-y-3 rounded-2xl border p-3"
						aria-labelledby={scheduleTriggerHeadingId}
					>
						<div className="flex items-center justify-between gap-3">
							<div>
								<h3
									id={scheduleTriggerHeadingId}
									className="text-sm font-medium"
								>
									Schedule
								</h3>
								<p className="text-muted-foreground text-xs">
									Run this automation on a recurring schedule.
								</p>
							</div>
							{!readOnly && (
								<Button
									size="sm"
									variant={
										optionalTriggerModes.includes(
											"schedule",
										)
											? "outline"
											: "default"
									}
									onClick={() =>
										updateOptionalTriggerMode(
											"schedule",
											!optionalTriggerModes.includes(
												"schedule",
											),
										)
									}
								>
									{optionalTriggerModes.includes("schedule")
										? "Remove"
										: "Add"}
								</Button>
							)}
						</div>
						{optionalTriggerModes.includes("schedule") && (
							<SchedulePanel
								projectId={appId}
								onPrepareSchedule={onPrepareSchedule}
							/>
						)}
					</section>
					{/* The runtime accepts MANUAL, PLAYGROUND, and SCHEDULED triggers only,
					    so this is shown as upcoming rather than as a control that stores
					    a setting nothing acts on. */}
					<section
						className="bg-secondary border-edge space-y-1 rounded-2xl border border-dashed p-3"
						aria-labelledby={eventTriggerHeadingId}
					>
						<h3
							id={eventTriggerHeadingId}
							className="text-muted-foreground flex items-center gap-2 text-sm font-medium"
						>
							Event Based
							<span className="bg-background text-muted-foreground border-edge rounded-xl border px-1.5 py-0.5 text-[10px] font-normal">
								In development
							</span>
						</h3>
						<p className="text-muted-foreground text-xs">
							Starting this automation from a received event is
							not available yet.
						</p>
					</section>
					<div className="border-edge space-y-3 rounded-2xl border p-3">
						<div>
							<p className="text-sm font-medium">Global Inputs</p>
							<p className="text-muted-foreground text-xs">
								Inputs provided when this automation is started.
								The value set here is used when none is given.
							</p>
						</div>
						{globalRows.map((row) => (
							<div
								key={row.id}
								className="grid grid-cols-[1fr_1fr_auto] gap-2"
							>
								<Input
									value={row.value.name}
									placeholder="variable_name"
									aria-label="Global input name"
									readOnly={readOnly}
									onChange={(event) =>
										updateGlobals(
											globalRows.map((item) =>
												item.id === row.id
													? {
															...item,
															value: {
																...item.value,
																name: event
																	.target
																	.value,
															},
														}
													: item,
											),
										)
									}
								/>
								<Input
									value={row.value.defaultValue}
									placeholder="Value"
									aria-label="Global input value"
									readOnly={readOnly}
									onChange={(event) =>
										updateGlobals(
											globalRows.map((item) =>
												item.id === row.id
													? {
															...item,
															value: {
																...item.value,
																defaultValue:
																	event.target
																		.value,
															},
														}
													: item,
											),
										)
									}
								/>
								{!readOnly && (
									<Button
										size="sm"
										variant="ghost"
										aria-label={`Remove ${row.value.name || "global input"}`}
										onClick={() =>
											updateGlobals(
												globalRows.filter(
													(item) =>
														item.id !== row.id,
												),
											)
										}
									>
										<Trash2
											className="size-4"
											aria-hidden
										/>
									</Button>
								)}
							</div>
						))}
						{!readOnly && (
							<Button
								size="sm"
								variant="outline"
								className="self-start"
								onClick={() =>
									updateGlobals([
										...globalRows,
										createGlobalInputRow({
											name: "",
											defaultValue: "",
										}),
									])
								}
							>
								<Plus className="mr-1.5 size-4" aria-hidden />
								Add Input
							</Button>
						)}
					</div>
				</div>
			</div>
		</div>
	);
}
