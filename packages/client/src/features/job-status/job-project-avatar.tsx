import { CalendarClock } from "lucide-react";
import type { ReactElement } from "react";
import { AppCatalogAvatar } from "@semoss/shared";
import { cn } from "@semoss/ui/utils";

/** Props for {@link JobProjectAvatar}. */
export interface JobProjectAvatarProps {
	/** The job's group: the id of the project it runs for. */
	group: string;
	/** The project's name, or null for a job that runs for no project. */
	name: string | null;
	/** Its size and rounding, such as "size-5 rounded". */
	className?: string;
}

/**
 * The picture of the project a job runs for: the project's image, or for a
 * job that runs for no project, a schedule icon on a muted tile of the same
 * size, as such a job is a cron job of its own. The job list and the Project
 * filter draw this, so the two kinds look the same in both.
 */
export const JobProjectAvatar = ({
	group,
	name,
	className,
}: JobProjectAvatarProps): ReactElement =>
	name === null ? (
		<span
			aria-hidden="true"
			className={cn(
				"bg-muted text-muted-foreground flex shrink-0 items-center justify-center",
				className,
			)}
		>
			<CalendarClock className="size-3/5" />
		</span>
	) : (
		<AppCatalogAvatar
			projectId={group}
			name={name}
			className={cn("shrink-0 text-xs", className)}
		/>
	);
