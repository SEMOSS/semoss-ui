import { useCallback, useState } from "react";
import {
	getManagedTeamTotalLimit,
	getTeamTotalLimit,
	type ModelUsageLimit,
	setTeamTotalLimit,
} from "@semoss/sdk";
import { UsageLimitGuideButton } from "@semoss/shared";
import { toast } from "@semoss/ui/toast";
import { useStoredUsageLimit } from "@/components/settings/use-stored-usage-limit";
import { UsageLimitDialog } from "@/features/bulk-access-management/usage-limit-dialog";
import { UsageLimitBar } from "@/features/usage-limit-bar/usage-limit-bar";
import { UsageLimitBarValue } from "@/features/usage-limit-bar/usage-limit-bar-value";

/** What the bar and its dialog are called */
const TITLE = "Team Total";

/** What the total is, in the bar's info and where it is edited */
const OVERVIEW =
	"A cap on everything this team uses, on every model added together.";

/** What happens once the total is used up */
const WHEN_USED_UP =
	"When it runs out, calls move to the member's next team, and stop when there is none.";

/** Which calls the total counts */
const WHAT_COUNTS =
	"Only calls that use one of this team's limits count. Calls that use a member's Direct Limit do not, and neither do calls to a model where the team has No Limit Defined.";

/** Props for {@link TeamTotalBar}. */
export interface TeamTotalBarProps {
	/** The team's name, which is also its id */
	id: string;
	/** CUSTOM, or the login provider whose group the team mirrors */
	type: string;
	/**
	 * Whether this is the admin's view of the team, where the total can be
	 * changed. The managers of a custom team see it and cannot change it.
	 */
	admin: boolean;
}

/**
 * A team's total, a cap on its use of every model together, in the bar a
 * model's own limits show in. Admins press the value to change it in a dialog,
 * which saves it at once; the team's managers see it with the reason they
 * cannot change it.
 */
export const TeamTotalBar = ({ id, type, admin }: TeamTotalBarProps) => {
	const read = useCallback(
		() =>
			admin ? getTeamTotalLimit(id, type) : getManagedTeamTotalLimit(id),
		[admin, id, type],
	);
	const write = useCallback(
		(usageLimit: ModelUsageLimit | null) =>
			setTeamTotalLimit(id, type, usageLimit),
		[id, type],
	);
	const { value, isLoading, error, refresh, save } = useStoredUsageLimit(
		read,
		write,
	);
	const [isEditing, setIsEditing] = useState(false);
	const [dialogKey, setDialogKey] = useState(0);

	const handleOpen = () => {
		setDialogKey((key) => key + 1);
		setIsEditing(true);
	};

	const handleSave = async (usageLimit: ModelUsageLimit | null) => {
		// a refused change rejects, and the dialog shows the backend's reason
		await save(usageLimit);
		setIsEditing(false);
		toast.add({ type: "success", title: `The total for ${id} was saved` });
	};

	return (
		<>
			<UsageLimitBar
				title={TITLE}
				info={
					<>
						<p>
							{OVERVIEW} {WHEN_USED_UP}
						</p>
						<p className="text-muted-foreground">{WHAT_COUNTS}</p>
					</>
				}
				readOnlyNote={
					admin ? null : "Only admins can change the Team Total."
				}
				error={
					error === null
						? null
						: `The Team Total could not be read. ${error}`
				}
				onRetry={refresh}
				hasOneValue
				action={
					<UsageLimitGuideButton
						// nothing is marked as theirs to set for a manager
						viewer={admin ? { isAdminMode: true } : undefined}
						// its padding is pulled in, so its icon lines up with the value above it on a narrow bar
						className="-ms-2.5"
					/>
				}
			>
				{/* the first line of the value lines up with the bar's title */}
				<div className="flex min-h-7 items-baseline pt-1.5 pb-1 text-xs">
					<UsageLimitBarValue
						name={TITLE}
						limit={value}
						source="TEAM_TOTAL"
						isRead={!isLoading && error === null}
						isLoading={isLoading}
						onEdit={admin ? handleOpen : null}
					/>
				</div>
			</UsageLimitBar>
			{isEditing ? (
				<UsageLimitDialog
					// a new key per open starts from the total saved now, with no problems shown
					key={dialogKey}
					open
					title={TITLE}
					description={`${OVERVIEW} ${WHEN_USED_UP}`}
					source="TEAM_TOTAL"
					defaultValue={value}
					isCostAvailable
					saveLabel="Save Limit"
					onSave={handleSave}
					onClose={() => setIsEditing(false)}
				/>
			) : null}
		</>
	);
};
