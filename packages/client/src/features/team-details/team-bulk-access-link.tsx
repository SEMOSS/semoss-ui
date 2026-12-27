import { SlidersHorizontal } from "lucide-react";
import { AccessViewLink } from "@/features/bulk-access-management/access-view-link";

/** Props for {@link TeamBulkAccessLink}. */
export interface TeamBulkAccessLinkProps {
	/** The path of the custom team's page, such as "/settings/managed-teams/Sales" */
	teamPath: string;
}

/**
 * The button in a custom team's header that opens its Bulk Access Management,
 * where its members and managers are changed together.
 */
export const TeamBulkAccessLink = ({ teamPath }: TeamBulkAccessLinkProps) => (
	<AccessViewLink
		to={`${teamPath}/bulk-access-management`}
		title="Bulk Access Management"
		icon={SlidersHorizontal}
		description="Change this team's members and managers together, add many people at once, copy them from another team, app or engine, and review everything before it is saved."
	/>
);
