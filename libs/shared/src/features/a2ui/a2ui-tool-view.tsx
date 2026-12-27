import { useRef, useState } from "react";
import { A2uiSurfaceHost } from "@semoss/a2ui";
import { useTranslation } from "@semoss/i18n";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Spinner } from "@semoss/ui/spinner";
import { Muted } from "@semoss/ui/typography";
import type { ToolViewProps } from "../../components/tool-view/tool-view.types";
import {
	type A2uiDecision,
	a2uiActionOutcome,
	a2uiInvalidOutcome,
	a2uiSubmittedValues,
} from "./a2ui-tool-outcome";

/**
 * Shows an agent-generated interface for one tool call: a blocking input form (`ShowUI`) whose
 * button resolves the call with the user's data, or a read-only display (`RenderUI`). An
 * invalid form is reported to the agent on its own so it can repair it. Turning a form down is
 * the host's own cancel for a waiting call, so the view offers no button for it.
 */
export function A2uiToolView({ call, mode, params, onRespond }: ToolViewProps) {
	const { t } = useTranslation("a2ui");
	const isDisplay =
		params.mode === "display" || call.functionName === "RenderUI";
	const [decision, setDecision] = useState<A2uiDecision>(null);
	const [loadError, setLoadError] = useState<string | null>(null);
	const [submitError, setSubmitError] = useState<string | null>(null);
	const [submitting, setSubmitting] = useState(false);
	// what this view sent, until the saved result carries it
	const [sent, setSent] = useState<Record<string, unknown>>();
	// One response at a time, and one is all a form gets; state would lag the second click.
	const inFlight = useRef(false);
	const isActive =
		!isDisplay &&
		mode === "approval" &&
		call.status === "pending" &&
		decision === null;

	const send = async (
		run: () => Promise<void>,
		failure: string,
	): Promise<void> => {
		if (inFlight.current) {
			return;
		}
		inFlight.current = true;
		setSubmitting(true);
		setSubmitError(null);
		try {
			await run();
			setDecision("responded");
		} catch (error) {
			setSubmitError(error instanceof Error ? error.message : failure);
		} finally {
			inFlight.current = false;
			setSubmitting(false);
		}
	};

	// an answered form shows what was sent in its inputs
	const submitted = isDisplay
		? undefined
		: (a2uiSubmittedValues(call.result) ??
			(decision === "responded" ? sent : undefined));

	return (
		<A2uiSurfaceHost
			serialized={JSON.stringify(call.arguments)}
			requireButton={!isDisplay}
			submitted={submitted}
			frozen={!isDisplay && !isActive}
			busy={submitting}
			onAction={(action, data) => {
				if (isActive) {
					setSent(action.context);
					void send(
						() => onRespond(a2uiActionOutcome(action, data)),
						t("saveFailed"),
					);
				}
			}}
			onLoadError={(message) => {
				setLoadError(message);
				if (isActive) {
					void send(
						() => onRespond(a2uiInvalidOutcome(message)),
						t("reportFailed"),
					);
				}
			}}
		>
			{submitError && isActive && (
				<Alert variant="destructive">
					<AlertDescription>{submitError}</AlertDescription>
				</Alert>
			)}
			{!isDisplay && isActive && submitting && (
				<output className="flex items-center gap-2">
					<Spinner />
					{loadError ? t("updatingAgent") : t("savingResponse")}
				</output>
			)}
			{!isDisplay &&
				!isActive &&
				loadError !== null &&
				decision === "responded" && (
					<output>
						<Muted>{t("agentNotified")}</Muted>
					</output>
				)}
		</A2uiSurfaceHost>
	);
}
