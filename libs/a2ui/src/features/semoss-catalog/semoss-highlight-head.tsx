import type { ReactNode } from "react";
import { Badge } from "@semoss/ui/badge";
import { TableHead } from "@semoss/ui/table";
import { cn } from "@semoss/ui/utils";

/** Props for {@link SemossHighlightHead}. */
export interface SemossHighlightHeadProps {
	children: ReactNode;
	/** Whether this column is the recommended one. */
	highlighted: boolean;
	/** The badge shown above a highlighted column. */
	badge: string;
	/** Extra classes, for the column's alignment. */
	className?: string;
}

/** A column header that marks the recommended column with a top rule, a tint and a badge. */
export function SemossHighlightHead({
	children,
	highlighted,
	badge,
	className,
}: SemossHighlightHeadProps) {
	return (
		<TableHead
			scope="col"
			className={cn(
				"h-auto py-2.5 align-bottom",
				highlighted &&
					"border-t-primary bg-primary/5 text-foreground border-t-2",
				className,
			)}
		>
			{highlighted && (
				<Badge variant="secondary" className="mb-1">
					{badge}
				</Badge>
			)}
			<div>{children}</div>
		</TableHead>
	);
}
