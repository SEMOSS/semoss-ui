import {
	CheckIcon,
	ChevronRightIcon,
	CircleAlertIcon,
	XIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import { isRequestUserInputAction } from "@semoss/sdk";
import { Button } from "@semoss/ui/button";
import { Code, CodeContainer } from "@semoss/ui/code";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "@semoss/ui/collapsible";
import { Spinner } from "@semoss/ui/spinner";
import { toast } from "@semoss/ui/toast";
import { cn } from "@semoss/ui/utils";
import { getErrorMessage as toErrorMessage } from "@semoss/utility/error";
import { hasPendingToolUi } from "@/features/assistant-tools/assistant-tool-ui";
import { useAssistant } from "@/hooks/use-assistant";
import type {
	BuildPendingAction,
	BuildRun,
} from "@/stores/assistant/assistant.runs";
import { actionDetails, friendlyToolName } from "./assistant-tools";

interface ActionRequestDetailsProps {
	/** Pretty-printed request payload text */
	details: string;
}

/**
 * Collapsible request payload for one review action, closed by default
 * behind a "Request details" trigger and rendered as syntax-highlighted
 * JSON.
 *
 * @name ActionRequestDetails
 * @param details - Pretty-printed request payload text.
 * @return The collapsible request-details block.
 */
const ActionRequestDetails = ({ details }: ActionRequestDetailsProps) => {
	const [open, setOpen] = useState(false);

	return (
		<Collapsible
			open={open}
			onOpenChange={setOpen}
			className="text-muted-foreground mt-1 text-xs"
		>
			<CollapsibleTrigger className="flex cursor-pointer items-center gap-1 font-medium select-none">
				<ChevronRightIcon
					className={cn(
						"size-3 transition-transform",
						open && "rotate-90",
					)}
				/>
				Request details
			</CollapsibleTrigger>
			<CollapsibleContent>
				<CodeContainer className="bg-muted mt-1 max-h-40 overflow-auto rounded-md p-2 font-mono break-all">
					<Code code={details} language="json" className="text-xs" />
				</CodeContainer>
			</CollapsibleContent>
		</Collapsible>
	);
};

interface AssistantPendingActionsProps {
	/** The run whose pending review actions are shown */
	run: BuildRun;
	/** Authored content enables its own fallback after a page fails or is dismissed. */
	includeToolUiActions?: boolean;
}

/**
 * Review panel for pending tool actions that need an approve/reject decision.
 * Supports per-action decisions and a sequential "Approve all". While the run
 * is INPUT_REQUIRED it also polls `reconcileRun` every two seconds so
 * decisions made elsewhere (or a resumed run) are picked up. Renders nothing
 * when the run has no review actions.
 *
 * @name AssistantPendingActions
 * @param run - The run whose pending review actions are shown.
 * @return The pending-actions review panel, or null when there are none.
 */
export const AssistantPendingActions = ({
	run,
	includeToolUiActions = false,
}: AssistantPendingActionsProps) => {
	const decideAction = useAssistant((state) => state.decideAction);
	const reconcileRun = useAssistant((state) => state.reconcileRun);
	const [busyActionId, setBusyActionId] = useState<string | null>(null);
	const [approvingAll, setApprovingAll] = useState(false);
	const [approveAllProgress, setApproveAllProgress] = useState(0);

	const reviewActions = run.pendingActions.filter(
		(action) =>
			!isRequestUserInputAction(action) &&
			(includeToolUiActions || !hasPendingToolUi(run, action)),
	);
	const inputRequired = run.status.toUpperCase() === "INPUT_REQUIRED";

	useEffect(() => {
		if (!inputRequired || busyActionId || approvingAll) return;
		const interval = window.setInterval(() => {
			void reconcileRun(run.runId);
		}, 2_000);
		return () => window.clearInterval(interval);
	}, [approvingAll, busyActionId, inputRequired, reconcileRun, run.runId]);

	if (reviewActions.length === 0) return null;

	const decideOne = async (
		action: BuildPendingAction,
		decision: "approve" | "reject",
	) => {
		if (!action.actionId || busyActionId || approvingAll) return;
		setBusyActionId(action.actionId);
		try {
			await decideAction(run.runId, action.actionId, decision);
		} catch (error) {
			toast.add({
				type: "error",
				title: toErrorMessage(
					error,
					`Unable to ${decision} this action.`,
				),
			});
		} finally {
			setBusyActionId(null);
		}
	};

	const approveEveryAction = async () => {
		if (approvingAll || busyActionId) return;
		const actions = reviewActions.filter((action) => action.actionId);
		if (actions.length === 0) {
			toast.add({
				type: "error",
				title: "No actionable reviews were found.",
			});
			return;
		}

		setApprovingAll(true);
		setApproveAllProgress(0);
		try {
			for (let index = 0; index < actions.length; index += 1) {
				setApproveAllProgress(index + 1);
				const actionId = actions[index].actionId;
				if (!actionId) continue;
				await decideAction(run.runId, actionId, "approve");
			}
		} catch (error) {
			toast.add({
				type: "error",
				title: toErrorMessage(error, "Approve all did not finish."),
			});
		} finally {
			setApprovingAll(false);
			setApproveAllProgress(0);
		}
	};

	return (
		<div className="border-border bg-card flex flex-col gap-2 rounded-lg border p-3">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<div className="flex min-w-0 items-center gap-2 text-sm font-medium">
					<CircleAlertIcon className="text-primary size-4 shrink-0" />
					<span>
						{reviewActions.length} review{" "}
						{reviewActions.length === 1 ? "action" : "actions"}
					</span>
				</div>
				{reviewActions.length > 1 ? (
					<Button
						type="button"
						size="sm"
						disabled={Boolean(busyActionId) || approvingAll}
						onClick={() => void approveEveryAction()}
					>
						{approvingAll ? (
							<Spinner className="size-3.5" />
						) : (
							<CheckIcon className="size-3.5" />
						)}
						{approvingAll
							? `Approving ${approveAllProgress} of ${reviewActions.length}`
							: "Approve all"}
					</Button>
				) : null}
			</div>
			<p className="text-muted-foreground text-xs">
				The assistant will continue after every pending item is handled.
			</p>

			<div className="flex flex-col gap-2">
				{reviewActions.map((action, index) => {
					const id = action.actionId || `missing-${index}`;
					const loading = busyActionId === action.actionId;
					const details = actionDetails(action);
					return (
						<div
							key={id}
							className="border-border rounded-md border p-2"
						>
							<div className="flex flex-col gap-2">
								<div className="min-w-0">
									<p className="truncate text-sm font-medium">
										{friendlyToolName(
											String(
												action.toolName ||
													"Review action",
											),
											action.toolMeta ?? undefined,
										)}
									</p>
									{details ? (
										<ActionRequestDetails
											details={details}
										/>
									) : null}
								</div>

								<div className="flex flex-wrap items-center gap-1.5">
									<Button
										type="button"
										size="sm"
										disabled={
											!action.actionId ||
											Boolean(busyActionId) ||
											approvingAll
										}
										onClick={() =>
											void decideOne(action, "approve")
										}
									>
										{loading ? (
											<Spinner className="size-3.5" />
										) : (
											<CheckIcon className="size-3.5" />
										)}
										Approve
									</Button>
									<Button
										type="button"
										variant="outline"
										size="sm"
										disabled={
											!action.actionId ||
											Boolean(busyActionId) ||
											approvingAll
										}
										onClick={() =>
											void decideOne(action, "reject")
										}
									>
										{loading ? (
											<Spinner className="size-3.5" />
										) : (
											<XIcon className="size-3.5" />
										)}
										Reject
									</Button>
								</div>
							</div>
						</div>
					);
				})}
			</div>
		</div>
	);
};
