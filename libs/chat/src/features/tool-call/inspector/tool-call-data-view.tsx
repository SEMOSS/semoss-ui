import { type ReactNode, useMemo, useRef, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
	ToggleGroup,
	ToggleGroupItem,
} from "@semoss/ui/next";
import { ToolPayloadEditor } from "./tool-call-payload-editor";
import { ToolPayloadToolbar } from "./tool-call-payload-toolbar";

/**
 * Format a payload without hiding empty strings, nulls, or false values.
 *
 * @param value - The payload to show.
 * @param parseResponse - Whether a string is a response to parse as JSON;
 * one that is not JSON is shown as plain text.
 * @returns The text to show and the language to highlight it as.
 */
export const formatToolPayload = (
	value: unknown,
	parseResponse = false,
): { text: string; language: "json" | "plaintext" } => {
	if (parseResponse && typeof value === "string") {
		try {
			return {
				text: JSON.stringify(JSON.parse(value), null, 2),
				language: "json",
			};
		} catch {
			return { text: value, language: "plaintext" };
		}
	}
	return { text: JSON.stringify(value, null, 2) ?? "", language: "json" };
};

/** Props for {@link ToolDataView}. */
interface ToolDataViewProps {
	/** The complete payload to show. */
	value: unknown;
	/** The payload's accessible name, and the expanded dialog's title. */
	label: string;
	/** Tool results can contain either serialized JSON or plain text. */
	parseResponse?: boolean;
	/** When provided, start with readable fields and offer the raw JSON. */
	prettyContent?: ReactNode;
}

/** The same complete payload in the panel and its expanded dialog. */
export const ToolDataView = ({
	value,
	label,
	parseResponse = false,
	prettyContent,
}: ToolDataViewProps) => {
	const { t, i18n } = useTranslation("tool");
	const [isExpanded, setIsExpanded] = useState(false);
	const [view, setView] = useState("pretty");
	// the raw editor mounts the first time it is chosen, then stays mounted
	const [hasViewedRaw, setHasViewedRaw] = useState(false);
	const containerRef = useRef<HTMLDivElement>(null);
	const payload = useMemo(
		() => formatToolPayload(value, parseResponse),
		[value, parseResponse],
	);
	const viewSelector = prettyContent ? (
		<ToggleGroup
			type="single"
			value={view}
			onValueChange={(value) => {
				if (value) setView(value);
				if (value === "raw") setHasViewedRaw(true);
			}}
			dir={i18n.dir()}
			size="sm"
			aria-label={t("inspector.inputView")}
		>
			<ToggleGroupItem value="pretty" className="px-2 text-xs">
				{t("inspector.pretty")}
			</ToggleGroupItem>
			<ToggleGroupItem value="raw" className="px-2 text-xs">
				{t("inspector.raw")}
			</ToggleGroupItem>
		</ToggleGroup>
	) : undefined;
	/**
	 * Render the pretty and raw views, once in the panel and once in the dialog.
	 *
	 * @param onExpand - Opens the dialog; left out inside the dialog itself.
	 * @returns The payload's views.
	 */
	const renderPayload = (onExpand?: (trigger: HTMLButtonElement) => void) => (
		<>
			{prettyContent && (
				<div
					className="h-full"
					hidden={view !== "pretty"}
					data-payload-view="pretty"
				>
					<div className="bg-background flex h-full min-h-0 min-w-0 flex-col overflow-hidden rounded-md border">
						<ToolPayloadToolbar
							text={payload.text}
							onExpand={onExpand}
						>
							{viewSelector}
						</ToolPayloadToolbar>
						<section
							className="min-h-0 flex-1 overflow-auto"
							aria-label={label}
							// biome-ignore lint/a11y/noNoninteractiveTabindex: Enable keyboard scrolling in browsers that do not focus scroll containers automatically.
							tabIndex={0}
						>
							{prettyContent}
						</section>
					</div>
				</div>
			)}
			{(!prettyContent || hasViewedRaw) && (
				<div
					className="h-full"
					hidden={!!prettyContent && view !== "raw"}
					data-payload-view="raw"
				>
					<ToolPayloadEditor
						{...payload}
						label={label}
						toolbarStart={viewSelector}
						onExpand={onExpand}
					/>
				</div>
			)}
		</>
	);

	return (
		<>
			<div ref={containerRef} className="h-full min-h-0">
				{renderPayload(() => setIsExpanded(true))}
			</div>
			<Dialog open={isExpanded} onOpenChange={setIsExpanded}>
				{/* `[scrollbar-gutter:auto]` undoes the Dialog's stable gutter: the payload scrolls inside, not the dialog */}
				<DialogContent
					className="h-5/6 min-h-0 [scrollbar-gutter:auto] gap-3 overflow-hidden p-4 sm:w-11/12 sm:max-w-7xl"
					onCloseAutoFocus={(event) => {
						// return focus to the Expand button of the view that is showing
						event.preventDefault();
						containerRef.current
							?.querySelector<HTMLButtonElement>(
								`[data-payload-view="${prettyContent ? view : "raw"}"] [data-tool-expand]`,
							)
							?.focus();
					}}
				>
					<DialogHeader className="shrink-0 pe-8 text-start">
						<DialogTitle
							className="truncate leading-normal"
							title={label}
						>
							{label}
						</DialogTitle>
						<DialogDescription className="sr-only">
							{t("inspector.expandedDescription")}
						</DialogDescription>
					</DialogHeader>
					<div className="min-h-0 flex-1">{renderPayload()}</div>
				</DialogContent>
			</Dialog>
		</>
	);
};
