import type { ReactNode } from "react";
import { FieldDescription } from "@semoss/ui/field";
import { Muted, Small } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";

/** Props for the `AgentReadOnlyValue` component. */
export interface AgentReadOnlyValueProps {
	/** Field label shown above the value. */
	label: string;
	/** The value. Blank strings and null render `emptyLabel` instead. */
	children?: ReactNode;
	/** Text shown when there is no value. */
	emptyLabel?: string;
	/** Preserves line breaks and caps the height, for long prose like instructions. */
	multiline?: boolean;
	/** Help text under the value. */
	description?: ReactNode;
}

/**
 * A label and its value as plain text, used in view mode in place of a
 * disabled input so values stay at full contrast.
 */
export const AgentReadOnlyValue = ({
	label,
	children,
	emptyLabel = "Not set",
	multiline,
	description,
}: AgentReadOnlyValueProps) => {
	const isEmpty =
		children == null ||
		children === false ||
		(typeof children === "string" && children.trim() === "");

	return (
		<div className="flex min-w-0 flex-col gap-1.5">
			<Small>{label}</Small>
			{isEmpty ? (
				<Muted className="font-normal">{emptyLabel}</Muted>
			) : (
				<div
					className={cn(
						"text-foreground text-sm leading-relaxed wrap-break-word",
						multiline &&
							"border-border bg-muted/40 max-h-96 overflow-y-auto rounded-md border p-3 whitespace-pre-wrap",
					)}
				>
					{children}
				</div>
			)}
			{description && <FieldDescription>{description}</FieldDescription>}
		</div>
	);
};
