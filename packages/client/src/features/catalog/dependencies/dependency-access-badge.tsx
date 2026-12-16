import { Badge } from "@semoss/ui/badge";
import type { DependencyAccess } from "./catalog-dependency";
import {
	DELEGATED_ACCESS_STATUS,
	getDependencyAccessStatus,
} from "./dependency-access-status";

/** Props for {@link DependencyAccessBadge}. */
interface DependencyAccessBadgeProps {
	/** The user's access to the dependency */
	access: DependencyAccess;
	/**
	 * Whether the user, who cannot use it themselves, reaches it through
	 * delegated access; the badge then says Delegated
	 */
	hasDelegatedAccess?: boolean;
}

/** The user's access to a dependency, as a badge with its icon and words. */
export const DependencyAccessBadge = ({
	access,
	hasDelegatedAccess = false,
}: DependencyAccessBadgeProps) => {
	const {
		label,
		variant,
		icon: Icon,
	} = hasDelegatedAccess
		? DELEGATED_ACCESS_STATUS
		: getDependencyAccessStatus(access);
	return (
		<Badge variant={variant} className="gap-1">
			{Icon ? <Icon className="size-3" aria-hidden="true" /> : null}
			{label}
		</Badge>
	);
};
