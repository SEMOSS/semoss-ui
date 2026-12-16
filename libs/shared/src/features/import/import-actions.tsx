import type { ReactNode } from "react";
import { cn } from "@semoss/ui/utils";

export interface ImportActionsProps {
	/** A line at the start, such as "Required fields are marked *". */
	note?: ReactNode;
	/** The buttons; the primary action last, at the end. */
	children: ReactNode;
	/** Extra classes for the row. */
	className?: string;
}

/** The row under an import form's sections: its primary action (Connect, Create) at the end. */
export const ImportActions = ({
	note,
	children,
	className,
}: ImportActionsProps) => (
	<div
		className={cn(
			"flex flex-wrap items-center justify-end gap-3",
			className,
		)}
	>
		{note ? (
			<span className="text-muted-foreground me-auto text-sm">
				{note}
			</span>
		) : null}
		<div className="flex w-full gap-2 sm:w-auto [&>*]:flex-1 sm:[&>*]:flex-none">
			{children}
		</div>
	</div>
);
