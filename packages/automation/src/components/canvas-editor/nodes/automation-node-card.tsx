import type { LucideIcon } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { P } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";

interface AutomationNodeCardProps extends ComponentProps<"div"> {
	/** Public display label for the step. */
	label: string;
	/** Icon chosen from the existing automation node catalog. */
	icon: LucideIcon;
	/** Catalog color or semantic token for the icon. */
	iconClassName?: string;
	/** Optional zero-based step number used by the editor. */
	index?: number;
	/** Optional editor metadata below the label. */
	subtitle?: string;
	/** Editor-owned status indicator. */
	status?: ReactNode;
	/** Editor-owned hover actions. */
	actions?: ReactNode;
	/** Connection handles surrounding the card. */
	ports?: ReactNode;
	/** Optional editor details below the heading. */
	children?: ReactNode;
	/** State styling supplied by the editor. */
	className?: string;
}

/** Shared node presentation with no automation state, configuration, or actions of its own. */
export function AutomationNodeCard({
	label,
	icon: Icon,
	iconClassName,
	index,
	subtitle,
	status,
	actions,
	ports,
	children,
	className,
	...props
}: AutomationNodeCardProps) {
	return (
		<div
			{...props}
			className={cn(
				"group border-border relative w-70 rounded-2xl border-2 shadow-sm",
				className,
			)}
		>
			<div className="bg-card relative z-1 m-0.5 rounded-xl">
				{actions}
				<div className="px-4 py-3">
					<div className="flex items-center gap-3">
						<span
							className={cn(
								"bg-muted text-primary relative flex size-9 shrink-0 items-center justify-center rounded-xl",
								iconClassName,
							)}
						>
							<Icon className="size-4.5" aria-hidden />
							{index !== undefined && (
								<span className="border-border bg-muted text-muted-foreground absolute -top-1.5 -left-1.5 flex size-4 items-center justify-center rounded-full border text-xs font-medium">
									{index + 1}
								</span>
							)}
						</span>
						<div className="min-w-0 flex-1">
							<Tooltip disableHoverablePopup={false}>
								<TooltipTrigger
									render={
										<P className="truncate text-sm leading-snug font-semibold" />
									}
								>
									{label}
								</TooltipTrigger>
								<TooltipContent side="top">
									{label}
								</TooltipContent>
							</Tooltip>
							{subtitle && (
								<P className="text-muted-foreground mt-0.5 truncate text-xs tracking-wide uppercase">
									{subtitle}
								</P>
							)}
						</div>
						{status}
					</div>
					{children}
				</div>
			</div>
			{ports}
		</div>
	);
}
