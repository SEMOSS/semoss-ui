import type { ModelUsageLimit } from "@semoss/sdk";
import {
	ModelUsageLimitRules,
	type ModelUsageLimitSource,
} from "@semoss/shared";
import { UsageLimitEditButton } from "@/features/bulk-access-management/usage-limit-edit-button";

/** Props for {@link UsageLimitBarValue}. */
export interface UsageLimitBarValueProps {
	/** What the limit is called, such as "Model Total", for the button's accessible name */
	name: string;
	/** The limit, or null for no limit defined */
	limit: ModelUsageLimit | null;
	/** Where the limit is set, which decides how its rules are said */
	source: ModelUsageLimitSource;
	/** Whether the limit has been read, so null means that none is defined */
	isRead: boolean;
	/** Whether a limit that has not been read is on its way */
	isLoading: boolean;
	/** Called to change the limit, or null for a viewer who can only see it */
	onEdit: (() => void) | null;
}

/**
 * One limit's value in a {@link UsageLimitBar}: its rules, as the button that
 * changes them for the people who can, and as text for everyone else.
 */
export const UsageLimitBarValue = ({
	name,
	limit,
	source,
	isRead,
	isLoading,
	onEdit,
}: UsageLimitBarValueProps) => {
	if (!isRead) {
		return (
			// as tall as the one line of a limit that takes its place
			<span className="text-muted-foreground block leading-4.5">
				{isLoading ? "Loading..." : "Unknown"}
			</span>
		);
	}
	const rules = (
		<ModelUsageLimitRules
			limit={limit}
			source={source}
			// full strength, where a table's summary is muted
			className="text-foreground"
		/>
	);
	return onEdit ? (
		<UsageLimitEditButton
			context={name}
			// its padding overlaps the cell's, so its text stays on the line
			className="-my-1 max-w-none"
			onClick={onEdit}
		>
			{rules}
		</UsageLimitEditButton>
	) : (
		rules
	);
};
