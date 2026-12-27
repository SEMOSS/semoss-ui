import { Info, UserRound } from "lucide-react";
import { Button } from "@semoss/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { EmailAddressRow } from "@/features/email/email-address-row";

/** Outlook owns the sender identity; the application login is not a mailbox identity. */
export function EmailFromRow() {
	return (
		<EmailAddressRow label="From">
			<span className="inline-flex min-h-8 items-center gap-2">
				<UserRound
					className="text-muted-foreground size-4"
					aria-hidden="true"
				/>
				Your Outlook account
			</span>
			<Tooltip>
				<TooltipTrigger
					render={
						<Button
							type="button"
							variant="ghost"
							size="icon-sm"
							className="text-muted-foreground size-8 pointer-coarse:size-11"
							aria-label="About the sender account"
						/>
					}
				>
					<Info className="size-4" aria-hidden="true" />
				</TooltipTrigger>
				<TooltipContent className="max-w-64">
					Uses your connected Microsoft account. Review or change the
					sender in Outlook.
				</TooltipContent>
			</Tooltip>
		</EmailAddressRow>
	);
}
