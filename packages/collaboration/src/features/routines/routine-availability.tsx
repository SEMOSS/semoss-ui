import { Link } from "react-router";
import { usePlatformTheme } from "@semoss/shared";
import { Alert, AlertDescription, AlertTitle } from "@semoss/ui/alert";
import { buttonVariants } from "@semoss/ui/button";
import { cn } from "@semoss/ui/utils";
import type { RoutineStatus } from "./routine-schema";

interface RoutineAvailabilityProps {
	/** Saved state and the server's availability report. */
	routine: Pick<RoutineStatus, "mailboxAvailable" | "availabilityMessage">;
	/** Whether the scheduler, mailbox, and assistant are all ready. */
	isAvailable: boolean;
	/** Replaces the card-bottom padding, such as for a place near the top. */
	className?: string;
	/** Connect the affected switch to the reason it cannot be enabled. */
	descriptionId?: string;
}

/** Keep connection and scheduler warnings visible beside an autosaving form. */
export function RoutineAvailability({
	routine,
	isAvailable,
	className,
	descriptionId,
}: RoutineAvailabilityProps) {
	const appName = usePlatformTheme<"collaboration">().brand.name;
	return (
		<>
			{!isAvailable && (
				<div className={cn("px-6 pb-6", className)}>
					<Alert>
						<AlertTitle>Setup needs attention</AlertTitle>
						<AlertDescription id={descriptionId}>
							<span className="block">
								{routine.availabilityMessage?.replace(
									/\bBrain\b/g,
									"Settings",
								) ||
									`Your inbox connection, scheduler, or ${appName} model is unavailable. Check your connection or contact your administrator.`}
							</span>
							{!routine.mailboxAvailable && (
								<Link
									to="/brain/sources"
									className={cn(
										buttonVariants({ variant: "link" }),
										"mt-1 h-auto w-fit p-0",
									)}
								>
									Manage inbox connection
								</Link>
							)}
						</AlertDescription>
					</Alert>
				</div>
			)}
		</>
	);
}
