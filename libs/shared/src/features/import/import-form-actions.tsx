import type { ReactNode } from "react";
import { surfaceVariants } from "@semoss/ui/surface";
import { cn } from "@semoss/ui/utils";

export interface ImportFormActionsProps {
	/** A line at the start, such as "Required fields are marked *". */
	note?: ReactNode;
	/** The buttons, in order: Cancel first, the primary action last. */
	children: ReactNode;
	/** Extra classes for the bar. */
	className?: string;
}

/** The glass bar under a form's sections that holds Cancel and the primary action. */
export const ImportFormActions = ({
	note,
	children,
	className,
}: ImportFormActionsProps) => (
	<div
		className={cn(
			surfaceVariants({ material: "card" }),
			"flex flex-wrap items-center justify-between gap-3 rounded-3xl py-2.5 ps-5 pe-3",
			className,
		)}
	>
		<span className="text-muted-foreground text-sm">{note}</span>
		<div className="ms-auto flex gap-2">{children}</div>
	</div>
);
