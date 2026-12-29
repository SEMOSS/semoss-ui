import { CircleHelp as HelpOutlineIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@semoss/ui/button";
import { Label } from "@semoss/ui/label";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { Small } from "@semoss/ui/typography";

/**
 * Standardized styling for all setting sections
 */

export const BaseSettingSection = (props: {
	label: string;
	children: ReactNode;
	wide?: boolean;
	description?: string;
	/** ID of the control named by this section. */
	htmlFor?: string;
}) => {
	return (
		<div className="base-setting-section flex min-w-0 flex-col gap-1">
			<div className="flex min-w-0 items-center gap-1">
				{props.htmlFor ? (
					<Label
						htmlFor={props.htmlFor}
						className="text-foreground min-w-0 flex-1 text-xs leading-4 font-medium"
					>
						{props.label}
					</Label>
				) : (
					<Small className="text-foreground min-w-0 flex-1 text-xs leading-4 font-medium">
						{props.label}
					</Small>
				)}
				{!!props.description?.length && (
					<Tooltip>
						<TooltipTrigger
							render={
								<Button
									type="button"
									variant="ghost"
									size="icon-sm"
									className="text-muted-foreground size-6"
									aria-label={`${props.label} help`}
								/>
							}
						>
							<HelpOutlineIcon
								className="size-4"
								aria-hidden="true"
							/>
						</TooltipTrigger>
						<TooltipContent>{props.description}</TooltipContent>
					</Tooltip>
				)}
			</div>
			<div className="flex w-full min-w-0 flex-row justify-start gap-1">
				{props.children}
			</div>
		</div>
	);
};
