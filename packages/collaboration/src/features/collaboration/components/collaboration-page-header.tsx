import type { ReactNode } from "react";
import { H1, P } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";

interface CollaborationPageHeaderProps {
	/** The current page or record name. */
	title: ReactNode;
	/** Supporting purpose or context for the page. */
	description?: ReactNode;
	/** Page-level controls aligned beside the heading when space permits. */
	actions?: ReactNode;
	/** Adapt heading and action placement to the owning surface's available space. */
	layoutClassName?: string;
	/** Page-header spacing supplied by an owning workbench. */
	className?: string;
	/** Adapt the title to compact workbench heights while retaining heading semantics. */
	titleClassName?: string;
	/** Related metadata or filters below the heading. */
	children?: ReactNode;
}

/** Consistent page hierarchy, matching the landing Brief's heading and action rhythm. */
export function CollaborationPageHeader({
	title,
	description,
	actions,
	layoutClassName,
	className,
	titleClassName,
	children,
}: CollaborationPageHeaderProps) {
	return (
		<header className={cn("mb-8 space-y-4", className)}>
			<div
				className={cn(
					"flex flex-wrap items-start justify-between gap-x-8 gap-y-4",
					layoutClassName,
				)}
			>
				<div className="max-w-3xl min-w-0 flex-1 space-y-2">
					<H1
						className={cn(
							// the board's page title (H2 role, 30/36 semibold), as the hero header draws it
							"text-3xl leading-9 font-semibold tracking-tight break-words",
							titleClassName,
						)}
					>
						{title}
					</H1>
					{description && (
						<P className="text-muted-foreground max-w-prose text-sm leading-relaxed">
							{description}
						</P>
					)}
				</div>
				{actions && (
					<div className="flex flex-wrap items-center gap-2">
						{actions}
					</div>
				)}
			</div>
			{children}
		</header>
	);
}
