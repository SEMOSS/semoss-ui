import { X } from "lucide-react";
import { type ReactNode, useEffect, useRef } from "react";
import { Button } from "@semoss/ui/button";
import { ScrollArea } from "@semoss/ui/scroll-area";
import { H4, Muted } from "@semoss/ui/typography";
import { MapTooltip } from "./map-tooltip";

/**
 * The classes of a drawer's facts, as the drawers and the audit sheet lay
 * them out: a two-column list (`DRAWER_FACTS_CLASS` on the `dl`), each fact a
 * label above its value (`DRAWER_FACT_CLASS`, or `DRAWER_WIDE_FACT_CLASS` for
 * one across both columns), the label small and muted, and an empty value or
 * a side note in the description style.
 */
export const DRAWER_FACTS_CLASS = "grid grid-cols-2 gap-x-4 gap-y-3 text-sm";
export const DRAWER_FACT_CLASS = "flex min-w-0 flex-col gap-1";
export const DRAWER_WIDE_FACT_CLASS = `${DRAWER_FACT_CLASS} col-span-2`;
export const DRAWER_FACT_LABEL_CLASS = "text-muted-foreground text-xs";
export const DRAWER_FACT_VALUE_CLASS = "min-w-0 break-words";
export const DRAWER_NOTE_CLASS = "text-muted-foreground text-sm";

/** Props for {@link DependencyDrawer}. */
interface DependencyDrawerProps {
	/** The drawer's accessible name */
	label: string;
	/** The heading: the item's name, or what is shown */
	title: string;
	/** A line under the heading, such as a link's two ends */
	description?: string;
	/** The image before the heading */
	media?: ReactNode;
	/** Icon buttons for the item, at the end of the row under the heading */
	actions?: ReactNode;
	/** What the item is, under the heading, beside the actions */
	meta?: ReactNode;
	/** What is shown; the heading takes focus again when it changes */
	focusKey: string;
	/** Closes the drawer, from Close */
	onClose: () => void;
	/** The details, scrolling under the header */
	children: ReactNode;
}

/**
 * The drawer both dependency graphs open beside their canvas, the admin
 * Ontology and the Ontology tab: an `aside` that slides in, with a header of
 * the image, the heading (up to two lines) and Close (Esc) on one row, then
 * what the item is with the item's actions at the end of the row under it,
 * so the name keeps the width of a narrow drawer, and the details scrolling
 * below. Its heading takes focus whenever something new opens, so the details
 * are read next. Where focus goes on close is the owner's, in `onClose`.
 */
export const DependencyDrawer = ({
	label,
	title,
	description,
	media,
	actions,
	meta,
	focusKey,
	onClose,
	children,
}: DependencyDrawerProps) => {
	const headingRef = useRef<HTMLHeadingElement>(null);

	// a newly opened item takes focus, so its details are read next
	// biome-ignore lint/correctness/useExhaustiveDependencies: the heading moves focus each time something else opens
	useEffect(() => {
		headingRef.current?.focus();
	}, [focusKey]);

	return (
		<aside
			aria-label={label}
			className="slide-in-from-right animate-in bg-background flex size-full min-h-0 flex-col border-l duration-300"
		>
			<div className="flex flex-col gap-2 border-b p-3">
				<div className="flex min-w-0 items-start gap-2">
					{media}
					<div className="flex min-w-0 flex-1 flex-col gap-0.5 self-center">
						<H4
							ref={headingRef}
							tabIndex={-1}
							title={title}
							className="line-clamp-2 text-base leading-snug break-words focus-visible:outline-none"
						>
							{title}
						</H4>
						{description ? (
							<Muted className="break-words">{description}</Muted>
						) : null}
					</div>
					<MapTooltip label="Close (Esc)">
						<Button
							type="button"
							size="icon-sm"
							variant="ghost"
							className="shrink-0"
							aria-label="Close details"
							onClick={onClose}
						>
							<X aria-hidden="true" />
						</Button>
					</MapTooltip>
				</div>
				{meta || actions ? (
					<div className="flex min-w-0 items-start gap-2">
						<div className="min-w-0 flex-1">{meta}</div>
						{actions ? (
							<div className="-my-1 shrink-0">{actions}</div>
						) : null}
					</div>
				) : null}
			</div>
			<ScrollArea className="min-h-0 flex-1">
				<div className="px-3 pb-3">{children}</div>
			</ScrollArea>
		</aside>
	);
};
