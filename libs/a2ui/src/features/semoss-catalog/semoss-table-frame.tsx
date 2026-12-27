import type { ReactNode } from "react";
import { Small } from "@semoss/ui/typography";

/** Props for {@link SemossTableFrame}. */
export interface SemossTableFrameProps {
	/** A title shown in a ruled strip above the table. */
	title?: string;
	children: ReactNode;
}

/**
 * The bordered rounded box the kit draws tables in; `Table` brings no frame of its own.
 */
export function SemossTableFrame({ title, children }: SemossTableFrameProps) {
	return (
		<div className="border-edge bg-card min-w-0 overflow-hidden rounded-2xl border">
			{title?.trim() && (
				<div className="border-edge border-b px-3 py-2.5">
					<Small>{title}</Small>
				</div>
			)}
			{children}
		</div>
	);
}
