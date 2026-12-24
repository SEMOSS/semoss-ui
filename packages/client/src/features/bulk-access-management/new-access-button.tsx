import { KeyRound } from "lucide-react";
import type { PermissionGrant } from "@semoss/sdk";
import { Button } from "@semoss/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { cn } from "@semoss/ui/utils";
import { describeNewAccess } from "./permission-batch";

/** Props for {@link NewAccessButton}. */
export interface NewAccessButtonProps {
	/** The access people are added with */
	access: PermissionGrant;
	/** Whether people get a usage limit too, which it then says after the end date */
	hasUsageLimit: boolean;
	/** Disables the button, for a user who cannot add people */
	disabled?: boolean;
	/** Called to change the access */
	onClick: () => void;
}

/**
 * The access people are added with in Bulk Access Management, as the button
 * that changes it: "Read-Only, No End Date, Unlimited". It has one width
 * whatever the access is, so the row it is in stays still. A usage limit with
 * rules can be longer than that, and a tooltip then has all of it, as the
 * dialog it opens does.
 */
export const NewAccessButton = ({
	access,
	hasUsageLimit,
	disabled = false,
	onClick,
}: NewAccessButtonProps) => {
	const text = describeNewAccess(access, hasUsageLimit);
	const hasRules =
		hasUsageLimit && (access.usageLimit?.rules.length ?? 0) > 0;

	return (
		<Tooltip disabled={!hasRules}>
			<TooltipTrigger
				render={
					<Button
						type="button"
						variant="outline"
						className={cn(
							"max-w-full justify-start",
							// two lines on a phone, where the level, the end date and the limit do not fit on one
							hasUsageLimit
								? "h-auto min-h-8 w-96 py-1 text-start whitespace-normal"
								: "w-64",
						)}
						disabled={disabled}
						onClick={onClick}
						data-testid="bulkAccessManagement-newAccess-btn"
					/>
				}
			>
				<KeyRound className="size-4 shrink-0" aria-hidden />
				<span className="sr-only">Access for the people you add: </span>
				<span
					className={
						hasUsageLimit
							? "line-clamp-2 @md:line-clamp-1"
							: "truncate"
					}
				>
					{text}
				</span>
			</TooltipTrigger>
			<TooltipContent>{text}</TooltipContent>
		</Tooltip>
	);
};
