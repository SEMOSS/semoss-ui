import {
	Activity,
	BookmarkPlus,
	Boxes,
	Copy,
	CopyPlus,
	EllipsisVertical,
	ExternalLink,
	Info,
	Link2,
	Lock,
	Play,
	SlidersHorizontal,
	Square,
	SquarePlus,
	Stethoscope,
	Trash2,
	TriangleAlert,
} from "lucide-react";
import type { ReactElement } from "react";
import { Link } from "react-router";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@semoss/ui/dropdown-menu";
import { Spinner } from "@semoss/ui/spinner";
import {
	Table,
	TableBody,
	TableCaption,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@semoss/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { InlineCode, Muted } from "@semoss/ui/typography";
import type { RunaiModel } from "@/api/runai-serving";
import { RunaiModelStateBadge } from "./runai-model-state-badge";
import { describeAutoscaling, describeModelGpu } from "./runai-serving-labels";
import {
	type RunaiEngineGroup,
	runaiEngineSettingsPath,
} from "./use-runai-serving";

/** The Run:ai row action values. */
export type RunaiRowAction =
	| "wake"
	| "stop"
	| "delete"
	| "scale"
	| "clone-deploy"
	| "save-template"
	| "details"
	| "diagnostics"
	| "metrics"
	| "engines"
	| "create-engine"
	| "link-engine"
	| "copy-endpoint";

/** The Run:ai pending action values. */
export type RunaiPendingAction = "waking" | "stopping" | "deleting";

/** Props for {@link RunaiModelsTable}. */
export interface RunaiModelsTableProps {
	models: RunaiModel[];
	pendingActions: ReadonlyMap<string, RunaiPendingAction>;
	enginesOf: (model: RunaiModel) => RunaiEngineGroup;
	areEnginesLoading: boolean;
	enginesError: string | null;
	onAction: (action: RunaiRowAction, model: RunaiModel) => void;
}

const PENDING_LABELS: Record<RunaiPendingAction, string> = {
	waking: "Waking...",
	stopping: "Stopping...",
	deleting: "Deleting...",
};

/** The Run:ai models table. */
export function RunaiModelsTable({
	models,
	pendingActions,
	enginesOf,
	areEnginesLoading,
	enginesError,
	onAction,
}: RunaiModelsTableProps): ReactElement {
	return (
		<Table>
			<TableCaption className="sr-only">
				NVIDIA Run:ai inference models, their state, resources,
				endpoints, linked engines, and actions
			</TableCaption>
			<TableHeader>
				<TableRow>
					<TableHead>Model</TableHead>
					<TableHead>Status</TableHead>
					<TableHead>Resources</TableHead>
					<TableHead>Endpoint</TableHead>
					<TableHead>Engines</TableHead>
					<TableHead className="text-right">Actions</TableHead>
				</TableRow>
			</TableHeader>
			<TableBody>
				{models.map((model) => {
					const pending = pendingActions.get(model.workloadId);
					const isStopping = model.state === "STOPPING";
					const canWake =
						model.state === "SCALED_TO_ZERO" ||
						model.state === "STOPPED";
					const canStop =
						model.state === "READY" ||
						model.state === "STARTING" ||
						model.state === "WAITING_FOR_GPU" ||
						model.state === "DEGRADED";
					const scalingText = describeAutoscaling(model.autoscaling);
					const group = enginesOf(model);

					return (
						<TableRow key={model.workloadId} className="align-top">
							<TableCell className="max-w-60 whitespace-normal">
								<div className="flex min-w-0 flex-col items-start gap-1">
									<Button
										variant="link"
										className="text-foreground h-auto p-0 text-left"
										onClick={() =>
											onAction("details", model)
										}
									>
										{model.name}
									</Button>
									<Muted className="text-xs break-all">
										{[
											model.projectName ??
												model.projectId,
											model.nodePools[0],
										]
											.filter(Boolean)
											.join(" · ") || "Inference"}
									</Muted>
									{model.submittedBy ? (
										<Muted className="text-xs break-all">
											By {model.submittedBy}
										</Muted>
									) : null}
								</div>
							</TableCell>

							<TableCell className="max-w-64 whitespace-normal">
								<div className="flex min-w-0 flex-col items-start gap-1">
									<RunaiModelStateBadge state={model.state} />
									<Muted className="text-xs tabular-nums">
										{model.runningPods} running pod
										{model.runningPods === 1 ? "" : "s"}
										{model.phase &&
										model.phase !== model.state
											? ` · ${model.phase}`
											: ""}
									</Muted>
									{model.phaseMessage ? (
										<Muted className="line-clamp-2 text-xs">
											{model.phaseMessage}
										</Muted>
									) : null}
									{model.warnings.length > 0 ? (
										<Muted className="flex items-center gap-1 text-xs">
											<TriangleAlert
												className="text-warning size-3.5"
												aria-hidden
											/>
											{model.warnings.length} warning
											{model.warnings.length === 1
												? ""
												: "s"}
										</Muted>
									) : null}
								</div>
							</TableCell>

							<TableCell className="whitespace-normal">
								<div className="flex flex-col items-start gap-1">
									<span className="text-sm tabular-nums">
										{describeModelGpu(model)}
									</span>
									{scalingText ? (
										<Badge
											variant="secondary"
											className="text-xs font-normal"
										>
											{scalingText}
										</Badge>
									) : null}
									{model.idleAllocatedGpus !== null &&
									model.idleAllocatedGpus > 0 ? (
										<Muted className="text-xs tabular-nums">
											{model.idleAllocatedGpus} idle GPU
										</Muted>
									) : null}
								</div>
							</TableCell>

							<TableCell className="max-w-72 whitespace-normal">
								{model.endpoint ? (
									<div className="flex min-w-0 flex-col items-start gap-1">
										<InlineCode className="text-xs break-all">
											{model.endpoint}
										</InlineCode>
										{model.authRequired ? (
											<Badge
												variant="outline"
												className="gap-1 text-xs font-normal"
											>
												<Lock
													className="size-3"
													aria-hidden
												/>
												Bearer auth
											</Badge>
										) : null}
									</div>
								) : (
									<Muted className="text-xs">None</Muted>
								)}
							</TableCell>

							<TableCell className="max-w-52 whitespace-normal">
								{areEnginesLoading ? (
									<Muted className="text-xs">
										Loading...
									</Muted>
								) : enginesError &&
									group.linked.length === 0 &&
									group.calling.length === 0 ? (
									<Muted className="text-xs">
										Unavailable
									</Muted>
								) : group.linked.length > 0 ||
									group.calling.length > 0 ? (
									<div className="flex flex-col items-start gap-1">
										{group.linked.map((eng) => (
											<Link
												key={eng.engineId}
												to={runaiEngineSettingsPath(
													eng.engineId,
												)}
												className="text-info inline-flex items-center gap-1 text-sm hover:underline"
											>
												{eng.engineName}
												<ExternalLink
													className="size-3 shrink-0"
													aria-hidden
												/>
											</Link>
										))}
										{group.calling.length > 0 ? (
											<Button
												variant="link"
												size="sm"
												className="text-muted-foreground h-auto p-0 text-xs"
												onClick={() =>
													onAction("engines", model)
												}
											>
												{group.calling.length} unlinked
											</Button>
										) : null}
									</div>
								) : (
									<Muted className="text-xs">None</Muted>
								)}
							</TableCell>

							<TableCell>
								<div className="flex items-center justify-end gap-1">
									{pending ? (
										<Button
											size="sm"
											variant="outline"
											disabled
										>
											<Spinner className="size-4" />
											{PENDING_LABELS[pending]}
										</Button>
									) : isStopping ? (
										<Button
											size="sm"
											variant="outline"
											disabled
										>
											<Spinner className="size-4" />
											Stopping...
										</Button>
									) : canWake ? (
										<Button
											size="sm"
											variant="outline"
											onClick={() =>
												onAction("wake", model)
											}
											aria-label={`Wake ${model.name}`}
										>
											<Play
												className="size-4"
												aria-hidden
											/>
											Wake
										</Button>
									) : canStop ? (
										<Button
											size="sm"
											variant="outline"
											onClick={() =>
												onAction("stop", model)
											}
											aria-label={`Stop ${model.name}`}
										>
											<Square
												className="size-4"
												aria-hidden
											/>
											Stop
										</Button>
									) : null}

									<DropdownMenu modal={false}>
										<Tooltip>
											<TooltipTrigger
												render={
													<DropdownMenuTrigger
														render={
															<Button
																size="icon-sm"
																variant="ghost"
																aria-label={`More actions for ${model.name}`}
															/>
														}
													/>
												}
											>
												<EllipsisVertical
													className="size-4"
													aria-hidden
												/>
											</TooltipTrigger>
											<TooltipContent>
												More actions
											</TooltipContent>
										</Tooltip>
										<DropdownMenuContent align="end">
											<DropdownMenuGroup>
												<DropdownMenuItem
													onClick={() =>
														onAction(
															"details",
															model,
														)
													}
												>
													<Info aria-hidden />
													Details
												</DropdownMenuItem>
												<DropdownMenuItem
													onClick={() =>
														onAction(
															"diagnostics",
															model,
														)
													}
												>
													<Stethoscope aria-hidden />
													Diagnostics
												</DropdownMenuItem>
												<DropdownMenuItem
													onClick={() =>
														onAction(
															"metrics",
															model,
														)
													}
												>
													<Activity aria-hidden />
													Metrics
												</DropdownMenuItem>
												<DropdownMenuItem
													onClick={() =>
														onAction("scale", model)
													}
												>
													<SlidersHorizontal
														aria-hidden
													/>
													Scale / Autoscale
												</DropdownMenuItem>
												<DropdownMenuItem
													onClick={() =>
														onAction(
															"clone-deploy",
															model,
														)
													}
												>
													<CopyPlus aria-hidden />
													Clone &amp; Deploy
												</DropdownMenuItem>
												<DropdownMenuItem
													onClick={() =>
														onAction(
															"save-template",
															model,
														)
													}
												>
													<BookmarkPlus aria-hidden />
													Save as Template
												</DropdownMenuItem>
											</DropdownMenuGroup>
											<DropdownMenuSeparator />
											<DropdownMenuGroup>
												<DropdownMenuItem
													onClick={() =>
														onAction(
															"create-engine",
															model,
														)
													}
													disabled={!model.endpoint}
												>
													<SquarePlus aria-hidden />
													{group.linked.length > 0
														? "Create Another Engine"
														: "Create SEMOSS Engine"}
												</DropdownMenuItem>
												<DropdownMenuItem
													onClick={() =>
														onAction(
															"link-engine",
															model,
														)
													}
												>
													<Link2 aria-hidden />
													Link an Engine
												</DropdownMenuItem>
												<DropdownMenuItem
													onClick={() =>
														onAction(
															"engines",
															model,
														)
													}
												>
													<Boxes aria-hidden />
													Manage Engines
												</DropdownMenuItem>
												{model.endpoint ? (
													<DropdownMenuItem
														onClick={() =>
															onAction(
																"copy-endpoint",
																model,
															)
														}
													>
														<Copy aria-hidden />
														Copy Endpoint
													</DropdownMenuItem>
												) : null}
											</DropdownMenuGroup>
											<DropdownMenuSeparator />
											<DropdownMenuGroup>
												<DropdownMenuItem
													variant="destructive"
													onClick={() =>
														onAction(
															"delete",
															model,
														)
													}
												>
													<Trash2 aria-hidden />
													Delete Workload
												</DropdownMenuItem>
											</DropdownMenuGroup>
										</DropdownMenuContent>
									</DropdownMenu>
								</div>
							</TableCell>
						</TableRow>
					);
				})}
			</TableBody>
		</Table>
	);
}
