import { ArrowLeftIcon } from "lucide-react";
import { type ReactNode, useEffect, useRef } from "react";
import { ScrollArea } from "@semoss/ui/scroll-area";
import { H4 } from "@semoss/ui/typography";
import { ConnectorIconButton } from "./connector-icon-button";

/** One labelled value under an open item's heading, such as its sender. */
interface ConnectorDetailField {
	label: string;
	value: string;
}

/** Props for {@link ConnectorDetailView}. */
interface ConnectorDetailViewProps {
	/** Hidden retained details must not move focus. Defaults to true. */
	isVisible?: boolean;
	/** Changes whenever the host explicitly opens or reopens this detail. */
	focusRequestId?: number;
	/** The item's subject or name. */
	title: string;
	/**
	 * Goes back to the list. Without it there is no back button, as when the
	 * item is shown on its own, such as in a tool call.
	 */
	onBack?: () => void;
	/** The back button's label, such as `Back to Inbox`. */
	backLabel?: string;
	/** Labelled values under the heading. Empty values are left out. */
	fields?: ConnectorDetailField[];
	/** The item's actions, drawn above its content. */
	actions?: ReactNode;
	/** The item's content: its text, attachments, or replies. */
	children?: ReactNode;
}

/**
 * An opened email, thread, chat, or event, in place of the viewer's list.
 *
 * Opening it from a list moves focus to the heading, so keyboard and screen
 * reader users land in what they opened. Shown on its own, without `onBack`,
 * it leaves focus where it is.
 */
export const ConnectorDetailView = ({
	title,
	onBack,
	backLabel,
	fields = [],
	actions,
	children,
	isVisible = true,
	focusRequestId,
}: ConnectorDetailViewProps) => {
	const headingRef = useRef<HTMLHeadingElement>(null);
	const shownFields = fields.filter((field) => field.value.trim() !== "");
	const isOpenedFromList = onBack !== undefined;

	useEffect(() => {
		if (isVisible && (isOpenedFromList || focusRequestId !== undefined)) {
			headingRef.current?.focus();
		}
	}, [isOpenedFromList, isVisible, focusRequestId]);

	return (
		<div className="flex h-full min-h-0 flex-col">
			<div className="border-border bg-muted/30 flex min-h-10 min-w-0 shrink-0 items-center gap-2 border-b px-2 py-1">
				{onBack ? (
					<ConnectorIconButton
						icon={ArrowLeftIcon}
						isDirectional
						label={backLabel ?? ""}
						onClick={onBack}
					/>
				) : null}
				<H4
					ref={headingRef}
					tabIndex={-1}
					className="focus-visible:outline-ring min-w-0 flex-1 truncate text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2"
					title={title}
				>
					{title}
				</H4>
			</div>
			{actions ? (
				<div className="border-border bg-muted/20 shrink-0 border-b px-3 py-1.5">
					{actions}
				</div>
			) : null}
			{/* block, not the scroll area's table, so long text wraps to the
			    panel's width instead of widening it */}
			<ScrollArea className="min-h-0 flex-1 [&>div>div]:block!">
				<div className="flex flex-col gap-4 p-3">
					{shownFields.length > 0 ? (
						<dl className="flex flex-col gap-1 text-sm">
							{shownFields.map((field) => (
								<div
									key={field.label}
									className="flex min-w-0 gap-2"
								>
									<dt className="text-muted-foreground shrink-0">
										{field.label}
									</dt>
									<dd className="min-w-0 wrap-anywhere">
										{field.value}
									</dd>
								</div>
							))}
						</dl>
					) : null}
					{children}
				</div>
			</ScrollArea>
		</div>
	);
};
