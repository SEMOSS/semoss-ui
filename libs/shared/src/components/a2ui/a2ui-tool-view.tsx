import { A2uiSurface, type ReactCatalogComponent } from "@a2ui/react";
import type { ActionPayload, SurfaceModel } from "@a2ui/web_core/v1_0";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import {
	Alert,
	AlertDescription,
	Button,
	H4,
	Muted,
	Spinner,
} from "@semoss/ui/next";
import { isRecord } from "@semoss/utility/object";
import type {
	ToolCallOutcome,
	ToolViewProps,
} from "../tool-view/tool-view.types";
import { createA2uiProcessor, surfaceHasOwnHeading } from "./a2ui-catalog";

/**
 * Render an isolated A2UI 1.0 surface per tool call. Supports both blocking
 * interactive forms (`ShowUI`) and non-blocking visual displays (`RenderUI`).
 */
export function A2uiToolView({
	call,
	mode,
	params,
	onRespond,
	onDecline,
}: ToolViewProps) {
	const { t } = useTranslation("transcript");
	const defaultTitle = t("a2ui.defaultTitle", {
		defaultValue: "Interactive interface",
	});
	const isDisplay =
		params.mode === "display" || call.functionName === "RenderUI";
	const [surface, setSurface] =
		useState<SurfaceModel<ReactCatalogComponent> | null>(null);
	const [title, setTitle] = useState(defaultTitle);
	const [loadError, setLoadError] = useState<string | null>(null);
	const [submitError, setSubmitError] = useState<string | null>(null);
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [decision, setDecision] = useState<"responded" | "dismissed" | null>(
		null,
	);
	const submitting = useRef(false);
	const serialized = JSON.stringify(call.arguments);
	const isActive =
		!isDisplay &&
		mode === "approval" &&
		call.status === "pending" &&
		!decision;
	const handlers = useRef({ isActive, isDisplay, onRespond });
	// Keeping handlers in a ref lets parent callbacks refresh without wiping input state.
	useEffect(() => {
		handlers.current = { isActive, isDisplay, onRespond };
	}, [isActive, isDisplay, onRespond]);

	useEffect(() => {
		let processor:
			| ReturnType<typeof createA2uiProcessor>["processor"]
			| undefined;
		let isMounted = true;
		setLoadError(null);
		setSurface(null);
		setDecision(null);
		try {
			const result = createA2uiProcessor(
				serialized,
				(action: ActionPayload) => {
					if (
						!isMounted ||
						handlers.current.isDisplay ||
						!handlers.current.isActive ||
						submitting.current
					) {
						return;
					}
					submitting.current = true;
					setIsSubmitting(true);
					setSubmitError(null);
					const currentData = processor
						?.getSurface(action.surfaceId)
						?.dataModel.get("/");
					const outcome: ToolCallOutcome = {
						userAction: "a2ui-action",
						summary:
							"The user responded to the interactive interface.",
						result: {
							version: "1.0",
							action,
							...(isRecord(currentData)
								? { data: currentData }
								: {}),
						},
					};
					void handlers.current
						.onRespond(outcome)
						.then(() => {
							if (isMounted) {
								setDecision("responded");
							}
						})
						.catch((error: unknown) => {
							if (isMounted) {
								setSubmitError(
									error instanceof Error
										? error.message
										: "Could not save your response. Try again.",
								);
							}
						})
						.finally(() => {
							submitting.current = false;
							if (isMounted) {
								setIsSubmitting(false);
							}
						});
				},
				{ requireButton: !isDisplay },
			);
			processor = result.processor;
			setTitle(result.title);
			setSurface(processor.getSurfaces().values().next().value ?? null);
		} catch (error) {
			setLoadError(
				error instanceof Error
					? error.message
					: "This interface could not be loaded.",
			);
		}
		return () => {
			isMounted = false;
			processor?.dispose();
		};
	}, [serialized, isDisplay]);

	// Invalid ShowUI payloads automatically report back to the agent so it can repair them.
	useEffect(() => {
		if (!loadError || !isActive || isDisplay || submitting.current) {
			return;
		}
		submitting.current = true;
		setIsSubmitting(true);
		void handlers.current
			.onRespond({
				userAction: "a2ui-invalid",
				summary:
					"The interface is invalid, so the user did not see it and has not answered. Correct the error and call ShowUI again. After two invalid attempts, ask in plain text instead.",
				result: { error: loadError.slice(0, 2000) },
			})
			.then(() => setDecision("responded"))
			.catch((error: unknown) =>
				setSubmitError(
					error instanceof Error
						? error.message
						: "Could not tell the agent what went wrong.",
				),
			)
			.finally(() => {
				submitting.current = false;
				setIsSubmitting(false);
			});
	}, [loadError, isActive, isDisplay]);

	const handleDismiss = async (): Promise<void> => {
		if (!isActive || isDisplay || submitting.current) {
			return;
		}
		submitting.current = true;
		setIsSubmitting(true);
		setSubmitError(null);
		try {
			await onDecline();
			setDecision("dismissed");
		} catch (error) {
			setSubmitError(
				error instanceof Error
					? error.message
					: "Could not dismiss this interface. Try again.",
			);
		} finally {
			submitting.current = false;
			setIsSubmitting(false);
		}
	};

	const isFrozen = (!isDisplay && !isActive) || isSubmitting;
	const hideOuterTitle = surface ? surfaceHasOwnHeading(surface) : false;

	return (
		<section
			aria-label={title}
			aria-busy={isSubmitting}
			className="flex min-w-0 flex-col gap-4 p-4 wrap-anywhere sm:p-5"
		>
			{!hideOuterTitle && (
				<H4 className="min-w-0 text-base font-semibold tracking-tight wrap-anywhere">
					{title}
				</H4>
			)}
			{loadError ? (
				<Alert variant="destructive">
					<AlertDescription>
						{t("a2ui.displayError", {
							error: loadError,
							defaultValue: `This interface could not be displayed. ${loadError}`,
						})}
					</AlertDescription>
				</Alert>
			) : surface ? (
				<div
					className={cnSurfaceContainer(isFrozen && !isDisplay)}
					inert={isFrozen ? true : undefined}
				>
					<A2uiSurface surface={surface} />
				</div>
			) : isActive || isDisplay ? (
				<Spinner
					aria-label={t("a2ui.loading", {
						defaultValue: "Loading interface",
					})}
				/>
			) : null}
			{submitError && isActive && (
				<Alert variant="destructive">
					<AlertDescription>
						{submitError}
						{loadError &&
							` ${t("a2ui.dismissRetryHint", {
								defaultValue:
									"Dismiss this and ask the agent to try again.",
							})}`}
					</AlertDescription>
				</Alert>
			)}
			{isDisplay ? null : isActive ? (
				<div className="flex flex-wrap items-center gap-3">
					<Button
						type="button"
						variant="outline"
						disabled={isSubmitting}
						onClick={() => void handleDismiss()}
					>
						{t("a2ui.dismiss", { defaultValue: "Dismiss" })}
					</Button>
					{isSubmitting && (
						<output className="flex items-center gap-2">
							<Spinner />
							{loadError
								? t("a2ui.updatingAgent", {
										defaultValue: "Updating the agent…",
									})
								: t("a2ui.savingResponse", {
										defaultValue: "Saving response…",
									})}
						</output>
					)}
				</div>
			) : (
				<output>
					<Muted>
						{call.status === "declined" || decision === "dismissed"
							? t("a2ui.dismissed", {
									defaultValue: "Dismissed.",
								})
							: call.status === "succeeded" ||
									decision === "responded"
								? loadError
									? t("a2ui.agentNotified", {
											defaultValue:
												"The agent was told why and can try again.",
										})
									: t("a2ui.responseSent", {
											defaultValue:
												"Response sent. This interface is closed.",
										})
								: t("a2ui.closed", {
										defaultValue:
											"This interface is no longer accepting responses.",
									})}
					</Muted>
				</output>
			)}
		</section>
	);
}

function cnSurfaceContainer(dimmed: boolean): string {
	return dimmed
		? "@container/a2ui min-w-0 overflow-x-auto opacity-85"
		: "@container/a2ui min-w-0 overflow-x-auto";
}
