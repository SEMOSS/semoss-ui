import { Check, Pencil, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import {
	isRequestUserInputAction,
	type PendingAgentAction,
	parseUserInputRequest,
} from "@semoss/sdk";
import { LocalizedAgentUserInputCard } from "@semoss/shared";
import { Button } from "@semoss/ui/button";
import { Code, CodeContainer } from "@semoss/ui/code";
import { Textarea } from "@semoss/ui/textarea";
import { getErrorMessage } from "@semoss/utility/error";
import { isRecord } from "@semoss/utility/object";
import { agentToolLabel, formatAgentActionArguments } from "./agent-run.utils";

export type AgentRunActionDecision = "approve" | "edit" | "reject" | "respond";

interface AgentRunActionCardProps {
	action: PendingAgentAction;
	canResolve: boolean;
	resolving: boolean;
	resolved: boolean;
	onResolve: (
		action: PendingAgentAction,
		decision: AgentRunActionDecision,
		paramValues?: Record<string, unknown>,
	) => Promise<void>;
}

/** One pending tool decision or RequestUserInput action within an agent run. */
export function AgentRunActionCard({
	action,
	canResolve,
	resolving,
	resolved,
	onResolve,
}: AgentRunActionCardProps) {
	const { t } = useTranslation("agent", { keyPrefix: "automation" });
	const [editing, setEditing] = useState(false);
	const [argumentDraft, setArgumentDraft] = useState(
		formatAgentActionArguments({
			toolArgs: action.editedArgs ?? action.toolArgs,
		}),
	);
	const [argumentError, setArgumentError] = useState<string | null>(null);
	const [resolutionError, setResolutionError] = useState<string | null>(null);
	const inputRequest = useMemo(() => parseUserInputRequest(action), [action]);
	const isUserInput = isRequestUserInputAction(action);
	const disabled =
		!canResolve || resolving || resolved || action.status !== "PENDING";

	const persistedArguments = formatAgentActionArguments({
		toolArgs: action.editedArgs ?? action.toolArgs,
	});
	// Keyed on the action's identity and its stored arguments, not the object itself: the
	// action is re-fetched on a poll interval, so depending on the object would discard an
	// in-progress edit every couple of seconds.
	// biome-ignore lint/correctness/useExhaustiveDependencies: actionId keys the reset to the action itself, so a different action carrying identical arguments still clears the draft.
	useEffect(() => {
		setArgumentDraft(persistedArguments);
		setArgumentError(null);
		setResolutionError(null);
		setEditing(false);
	}, [action.actionId, persistedArguments]);

	const submitResolution = async (
		decision: AgentRunActionDecision,
		paramValues?: Record<string, unknown>,
	) => {
		setResolutionError(null);
		try {
			await onResolve(action, decision, paramValues);
		} catch (error) {
			setResolutionError(
				getErrorMessage(
					error,
					t("agentRun.action.submitFailed", {
						defaultValue: "Unable to submit this action.",
					}),
				),
			);
		}
	};

	const resolveEdited = async () => {
		let paramValues: Record<string, unknown>;
		try {
			const parsed: unknown = JSON.parse(argumentDraft);
			if (!isRecord(parsed)) {
				throw new Error(
					t("agentRun.action.argsObject", {
						defaultValue: "Tool arguments must be a JSON object.",
					}),
				);
			}
			paramValues = parsed as Record<string, unknown>;
		} catch (error) {
			setArgumentError(
				getErrorMessage(
					error,
					t("agentRun.action.argsInvalid", {
						defaultValue: "Tool arguments must be valid JSON.",
					}),
				),
			);
			return;
		}
		setArgumentError(null);
		await submitResolution("edit", paramValues);
	};

	if (isUserInput) {
		if (!inputRequest) {
			return (
				<p className="border-destructive/50 bg-destructive/10 text-destructive border-edge rounded-xl border p-2 text-xs">
					{t("agentRun.action.invalidInput", {
						defaultValue:
							"This input request is invalid and cannot be displayed.",
					})}
				</p>
			);
		}
		return (
			<div className="space-y-2">
				<LocalizedAgentUserInputCard
					request={inputRequest}
					disabled={disabled}
					onSubmit={(answers) => submitResolution("respond", answers)}
				/>
				{resolving || resolved ? (
					<p
						className={
							resolving
								? "text-ring text-xs"
								: "text-success text-xs"
						}
					>
						{resolving
							? t("agentRun.action.submitting", {
									defaultValue: "Submitting answers…",
								})
							: t("agentRun.action.submitted", {
									defaultValue:
										"Answers submitted. Waiting for the run to reconcile.",
								})}
					</p>
				) : null}
				{resolutionError ? (
					<p className="text-destructive text-xs">
						{resolutionError}
					</p>
				) : null}
				{!canResolve ? (
					<p className="text-muted-foreground text-xs">
						{t("agentRun.action.editorsOnly", {
							defaultValue:
								"Only Automation project editors can resolve this action.",
						})}
					</p>
				) : null}
			</div>
		);
	}

	return (
		<div className="border-edge bg-secondary rounded-2xl border p-3">
			<div className="flex flex-wrap items-start justify-between gap-2">
				<div className="min-w-0">
					<p className="truncate text-sm font-medium">
						{agentToolLabel(action.toolName, action.toolMeta)}
					</p>
					<p className="text-muted-foreground text-xs">
						{resolved
							? t("agentRun.action.decisionSubmitted", {
									defaultValue:
										"Decision submitted. Waiting for the run to reconcile.",
								})
							: t("agentRun.action.review", {
									defaultValue:
										"Review this tool call before the agent continues.",
								})}
					</p>
				</div>
				{resolving ? (
					<span className="border-info/40 bg-info/10 text-info border-edge rounded-xl border px-2 py-0.5 text-xs">
						{t("agentRun.action.resolving", {
							defaultValue: "Resolving",
						})}
					</span>
				) : resolved ? (
					<span className="border-success/50 bg-success/10 text-success border-edge rounded-xl border px-2 py-0.5 text-xs">
						{t("agentRun.action.resolved", {
							defaultValue: "Resolved",
						})}
					</span>
				) : null}
			</div>

			{editing ? (
				<div className="mt-3 space-y-2">
					<label
						htmlFor={`agent-run-action-${action.actionId}`}
						className="text-xs font-medium"
					>
						{t("agentRun.action.argsLabel", {
							defaultValue: "Tool arguments (JSON)",
						})}
					</label>
					<Textarea
						id={`agent-run-action-${action.actionId}`}
						value={argumentDraft}
						onChange={(event) =>
							setArgumentDraft(event.target.value)
						}
						disabled={disabled}
						className="min-h-32 font-mono text-xs"
						aria-invalid={Boolean(argumentError)}
					/>
					{argumentError ? (
						<p className="text-destructive text-xs">
							{argumentError}
						</p>
					) : null}
					<div className="flex flex-wrap gap-2">
						<Button
							type="button"
							size="sm"
							disabled={disabled}
							onClick={() => void resolveEdited()}
						>
							<Check className="size-4" aria-hidden />
							{t("agentRun.action.runWithEdits", {
								defaultValue: "Run with Edits",
							})}
						</Button>
						<Button
							type="button"
							variant="ghost"
							size="sm"
							disabled={disabled}
							onClick={() => {
								setEditing(false);
								setArgumentError(null);
							}}
						>
							{t("agentRun.action.cancelEdit", {
								defaultValue: "Cancel Edit",
							})}
						</Button>
					</div>
				</div>
			) : (
				<>
					<CodeContainer className="bg-secondary mt-3 max-h-40 overflow-auto">
						<Code
							code={formatAgentActionArguments(action)}
							language="json"
							className="text-xs"
						/>
					</CodeContainer>
					<div className="mt-3 flex flex-wrap gap-2">
						<Button
							type="button"
							size="sm"
							disabled={disabled}
							onClick={() => void submitResolution("approve")}
						>
							<Check className="size-4" aria-hidden />
							{t("agentRun.action.approve", {
								defaultValue: "Approve",
							})}
						</Button>
						<Button
							type="button"
							variant="outline"
							size="sm"
							disabled={disabled}
							onClick={() => setEditing(true)}
						>
							<Pencil className="size-4" aria-hidden />
							{t("agentRun.action.edit", {
								defaultValue: "Edit",
							})}
						</Button>
						<Button
							type="button"
							variant="outline"
							size="sm"
							disabled={disabled}
							onClick={() => void submitResolution("reject")}
						>
							<X className="size-4" aria-hidden />
							{t("agentRun.action.reject", {
								defaultValue: "Reject",
							})}
						</Button>
					</div>
				</>
			)}
			{resolutionError ? (
				<p className="text-destructive mt-2 text-xs">
					{resolutionError}
				</p>
			) : null}
		</div>
	);
}
