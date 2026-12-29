import { ListChecks, SlidersHorizontal } from "lucide-react";
import { AccessViewLink } from "./access-view-link";

/** Props for {@link AccessViewLinks}. */
export interface AccessViewLinksProps {
	/** The access control tab's path, such as "/model/abc/access-control" */
	accessControlPath: string;
	/** What the tab controls access to, in sentences, such as "app" or "engine" */
	noun: string;
	/** Whether it is a model, whose calls count against usage limits */
	isModel?: boolean;
}

/**
 * The buttons on an access control page that open its other views, Bulk Access
 * Management and Effective Permissions.
 */
export const AccessViewLinks = ({
	accessControlPath,
	noun,
	isModel = false,
}: AccessViewLinksProps) => (
	<>
		<AccessViewLink
			to={`${accessControlPath}/bulk-access-management`}
			title="Bulk Access Management"
			icon={SlidersHorizontal}
			description={`Make many changes at once to who can use this ${noun}, copy access from another app or engine, and review everything before it is saved.`}
		/>
		<AccessViewLink
			to={`${accessControlPath}/effective-permissions`}
			title="Effective Permissions"
			icon={ListChecks}
			description={
				isModel
					? `See everyone who can use this ${noun}, with the most access they have, where it comes from, and which usage limit applies to their calls.`
					: `See everyone who can use this ${noun}, with the most access they have and where it comes from.`
			}
		/>
	</>
);
