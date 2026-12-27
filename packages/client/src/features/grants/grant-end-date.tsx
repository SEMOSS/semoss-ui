import { AccessEndDate } from "@semoss/shared";

/** Props for {@link GrantEndDate}. */
export interface GrantEndDateProps {
	/** Who has the permission, and on what when the table lists many, for the button's accessible name */
	name: string;
	/** When the permission ends, as an ISO date and time, or null for never */
	endDate: string | null | undefined;
	/**
	 * Saves when the permission ends, or null for never, rejecting with the
	 * reason when it is refused; without it the end date is text
	 */
	onSave?: (endDate: string | null) => Promise<boolean>;
	/** Whether the end date cannot be changed for now, while saving or reading again */
	disabled?: boolean;
}

/**
 * When a permission ends in a table row, with a button to set, change or clear
 * it for who can change the permission; for everyone else, the day it ends or
 * that it has no end date.
 */
export const GrantEndDate = ({
	name,
	endDate,
	onSave,
	disabled = false,
}: GrantEndDateProps) =>
	onSave || endDate ? (
		<AccessEndDate
			name={name}
			endDate={endDate}
			disabled={disabled}
			onSave={onSave}
		/>
	) : (
		<span className="text-muted-foreground">No End Date</span>
	);
