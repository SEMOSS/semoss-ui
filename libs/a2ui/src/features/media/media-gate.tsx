import type { ReactNode } from "react";
import { useTranslation } from "@semoss/i18n";
import { Button } from "@semoss/ui/button";
import { Muted } from "@semoss/ui/typography";
import { useMediaGate } from "./media-gate.context";
import type { MediaSource } from "./media-policy";

/** Props for {@link MediaGateBox}. */
export interface MediaGateBoxProps {
	/** How the URL was classified; decides whether to show the media or a placeholder. */
	source: MediaSource;
	/** The media itself, rendered only once its source may load. */
	children: ReactNode;
}

/**
 * Shows media when its source may load, and otherwise a placeholder that says why: a remote
 * host waits for the reader to press "Show media" (one press covers the surface), anything
 * refused says it cannot be shown. Mirrors the mail viewer's "show images" step.
 */
export function MediaGateBox({ source, children }: MediaGateBoxProps) {
	const { t } = useTranslation("a2ui");
	const { remoteAllowed, allowRemote } = useMediaGate();

	if (source.kind === "embedded" || source.kind === "local") {
		return children;
	}
	if (source.kind === "remote" && remoteAllowed) {
		return children;
	}
	return (
		<div className="border-edge flex min-w-0 flex-wrap items-center gap-2 rounded-2xl border p-3">
			<Muted className="min-w-0 wrap-anywhere">
				{source.kind === "remote"
					? t("mediaHidden", { host: source.host })
					: t("mediaBlocked")}
			</Muted>
			{source.kind === "remote" && (
				<Button
					type="button"
					variant="outline"
					size="sm"
					onClick={allowRemote}
				>
					{t("showMedia")}
				</Button>
			)}
		</div>
	);
}
