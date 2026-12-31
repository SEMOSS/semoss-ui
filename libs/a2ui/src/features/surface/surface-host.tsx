import { A2uiSurface } from "@a2ui/react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Spinner } from "@semoss/ui/spinner";
import { H4 } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import { MediaGateContext } from "../media/media-gate.context";
import { surfaceHasOwnHeading } from "./surface-heading";
import { type A2uiActionHandler, useA2uiSurface } from "./use-a2ui-surface";

/** Props for {@link A2uiSurfaceHost}. */
export interface A2uiSurfaceHostProps {
	/** The serialized `ShowUI`/`RenderUI` arguments: `{ title, messages }`. */
	serialized: string;
	/** Whether the surface is a form that must end in a `Button`; false for a display. */
	requireButton: boolean;
	/** Called when the user triggers a button; not called after the host unmounts. */
	onAction: A2uiActionHandler;
	/**
	 * Called with the agent-facing repair message when the payload is invalid. It can fire
	 * more than once (StrictMode, a changed payload), so the receiver must be idempotent.
	 */
	onLoadError?: (message: string) => void;
	/** Makes the surface read-only: answered or waiting on the server. */
	frozen?: boolean;
	/** What an answered form sent, shown in its inputs; leave out while the form is open. */
	submitted?: Readonly<Record<string, unknown>>;
	/** Marks the region busy while a response is being saved. */
	busy?: boolean;
	/** Footer content below the surface: the caller's status line. */
	children?: ReactNode;
}

/**
 * Draws one agent-generated interface: the title, the checked surface or the reason it could
 * not be shown, and a footer the caller fills. It owns the surface lifecycle, so the caller
 * deals only in payloads, actions and outcomes.
 */
export function A2uiSurfaceHost({
	serialized,
	requireButton,
	onAction,
	onLoadError,
	frozen = false,
	submitted,
	busy = false,
	children,
}: A2uiSurfaceHostProps) {
	const { t, i18n } = useTranslation("a2ui");
	// One "Show media" press covers the whole surface, and a new payload starts closed again.
	const [allowedFor, setAllowedFor] = useState<string | null>(null);
	const state = useA2uiSurface(serialized, onAction, {
		requireButton,
		locale: i18n?.language,
		submitted,
	});
	const reportError = useRef(onLoadError);
	reportError.current = onLoadError;

	useEffect(() => {
		if (state?.status === "error") {
			reportError.current?.(state.error);
		}
	}, [state]);

	const result = state?.status === "ready" ? state.result : undefined;
	const title = result?.title ?? t("defaultTitle");
	const hideTitle = result ? surfaceHasOwnHeading(result.surface) : false;

	return (
		<section
			aria-label={title}
			aria-busy={busy}
			className="flex min-w-0 flex-col gap-4 p-4 wrap-anywhere sm:p-5"
		>
			{!hideTitle && <H4 className="min-w-0 wrap-anywhere">{title}</H4>}
			{state?.status === "error" ? (
				<Alert variant="destructive">
					<AlertDescription>
						{t("displayError", { error: state.error })}
					</AlertDescription>
				</Alert>
			) : result ? (
				// `@container/a2ui` lets `Grid` reflow by this panel's width, not the window's.
				<div
					className={cn(
						"@container/a2ui min-w-0 overflow-x-auto",
						frozen && !busy && "opacity-80",
					)}
					inert={frozen || busy ? true : undefined}
				>
					<MediaGateContext.Provider
						value={{
							remoteAllowed: allowedFor === serialized,
							allowRemote: () => setAllowedFor(serialized),
						}}
					>
						<A2uiSurface surface={result.surface} />
					</MediaGateContext.Provider>
				</div>
			) : (
				<Spinner aria-label={t("loading")} />
			)}
			{children}
		</section>
	);
}
