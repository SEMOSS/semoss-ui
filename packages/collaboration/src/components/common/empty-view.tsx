import { Compass } from "lucide-react";
import type { ReactNode } from "react";
import { H3, P } from "@semoss/ui/typography";

/** A centered empty or error state with an icon, a title, and an optional action. */
export function EmptyView({
	title,
	children,
	action,
}: {
	title: string;
	children?: ReactNode;
	action?: ReactNode;
}) {
	return (
		<div className="flex h-full w-full flex-col items-center justify-center gap-3 px-5 py-12 text-center">
			<Compass
				aria-hidden="true"
				className="text-muted-foreground size-7"
			/>
			<H3 className="text-base font-semibold">{title}</H3>
			{children && (
				<P className="text-muted-foreground max-w-xs text-sm">
					{children}
				</P>
			)}
			{action}
		</div>
	);
}
