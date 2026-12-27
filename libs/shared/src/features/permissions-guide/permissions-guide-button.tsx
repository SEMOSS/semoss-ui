import { CircleHelp } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "@semoss/ui/button";
import {
	Sheet,
	SheetContent,
	SheetDescription,
	SheetHeader,
	SheetTitle,
} from "@semoss/ui/sheet";
import { H3 } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import {
	UsageLimitGuide,
	type UsageLimitGuideViewer,
} from "../../components/model-usage-limit/usage-limit-guide";
import { PermissionsGuide } from "./permissions-guide";
import {
	PERMISSIONS_AND_LIMITS_GUIDE_DESCRIPTION,
	PERMISSIONS_AND_LIMITS_GUIDE_TITLE,
	PERMISSIONS_GUIDE_DESCRIPTION,
	PERMISSIONS_GUIDE_TITLE,
} from "./permissions-guide-content";

/** Props for {@link PermissionsGuideButton}. */
export interface PermissionsGuideButtonProps {
	/** Whether it is on a model, whose guide goes on to usage limits */
	hasUsageLimits?: boolean;
	/** What the viewer can set on a model, to mark those limits; left out, nothing is marked */
	viewer?: UsageLimitGuideViewer;
	/** Classes for the button */
	className?: string;
}

/**
 * The one way into the whole guide on an access page: a button that opens How
 * Permissions Work in a side sheet, with How Usage Limits Work after it on a
 * model. A page's cards explain only themselves and leave the rest to it.
 */
export const PermissionsGuideButton = ({
	hasUsageLimits = false,
	viewer,
	className,
}: PermissionsGuideButtonProps) => {
	const [isOpen, setIsOpen] = useState(false);
	const permissionsId = useId();
	const limitsId = useId();
	const title = hasUsageLimits
		? PERMISSIONS_AND_LIMITS_GUIDE_TITLE
		: PERMISSIONS_GUIDE_TITLE;
	return (
		<>
			<Button
				type="button"
				variant="ghost"
				size="sm"
				className={cn("text-muted-foreground", className)}
				onClick={() => setIsOpen(true)}
			>
				<CircleHelp aria-hidden="true" />
				{title}
			</Button>
			<Sheet open={isOpen} onOpenChange={setIsOpen}>
				<SheetContent className="overflow-y-auto sm:max-w-xl">
					<SheetHeader className="pb-0">
						<SheetTitle className="pe-8">{title}</SheetTitle>
						<SheetDescription>
							{hasUsageLimits
								? PERMISSIONS_AND_LIMITS_GUIDE_DESCRIPTION
								: PERMISSIONS_GUIDE_DESCRIPTION}
						</SheetDescription>
					</SheetHeader>
					{hasUsageLimits ? (
						<div className="flex flex-col gap-6 px-4 pb-6">
							<section aria-labelledby={permissionsId}>
								<H3
									id={permissionsId}
									className="mb-1 text-base font-medium"
								>
									Permissions
								</H3>
								<PermissionsGuide />
							</section>
							<section aria-labelledby={limitsId}>
								<H3
									id={limitsId}
									className="mb-1 text-base font-medium"
								>
									Usage Limits
								</H3>
								<UsageLimitGuide viewer={viewer} isCollapsed />
							</section>
						</div>
					) : (
						<PermissionsGuide className="px-4 pb-6" />
					)}
				</SheetContent>
			</Sheet>
		</>
	);
};
