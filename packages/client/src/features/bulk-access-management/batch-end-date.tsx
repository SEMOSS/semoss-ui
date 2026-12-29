import type { PermissionAllowedChanges } from "@semoss/sdk";
import { AccessEndDate } from "@semoss/shared";
import { formatLocalDateTime } from "@semoss/utility/date";
import {
	type BatchEntry,
	getEndDateBlockReason,
	isSameEndDay,
} from "./permission-batch";

/** Props for {@link BatchEndDate}. */
export interface BatchEndDateProps {
	/** The person or team */
	entry: BatchEntry;
	/** What they are called, for the button's accessible name */
	name: string;
	/** What the signed in user may change */
	allowedChanges: PermissionAllowedChanges;
	/**
	 * Called with when their access is to end, or null for never. Left out when
	 * the user cannot change it, which shows it as text.
	 */
	onChange?: (endDate: string | null) => void;
}

/**
 * When a person's or team's access ends once a permission batch is saved, with
 * a button to set, change or clear it, and what it was when the batch changes
 * it. An end date the user may not give is refused in the button's form.
 */
export const BatchEndDate = ({
	entry,
	name,
	allowedChanges,
	onChange,
}: BatchEndDateProps) => {
	const { current, staged } = entry;
	// someone whose access is taken away still shows when it ends now
	const grant = staged ?? current;
	const endDate = grant?.endDate ?? null;
	const isAuthor = grant?.level === "OWNER";
	const isChanged =
		current !== null &&
		staged !== null &&
		!isSameEndDay(current.endDate, staged.endDate);

	return (
		<>
			{onChange && staged ? (
				<AccessEndDate
					name={name}
					endDate={endDate}
					isAuthor={isAuthor}
					isSavedLater
					onSave={async (nextEndDate) => {
						const reason = getEndDateBlockReason(
							entry,
							nextEndDate,
							allowedChanges,
						);
						if (reason) {
							throw new Error(`${reason}.`);
						}
						onChange(nextEndDate);
						return true;
					}}
				/>
			) : endDate ? (
				<AccessEndDate name={name} endDate={endDate} />
			) : (
				<span className="text-muted-foreground">
					{isAuthor ? "Never Ends" : "No End Date"}
				</span>
			)}
			{isChanged ? (
				<div className="text-muted-foreground text-xs">
					Was{" "}
					{formatLocalDateTime(
						current.endDate ?? undefined,
						"MMM D, YYYY",
					) ?? "No End Date"}
				</div>
			) : null}
		</>
	);
};
