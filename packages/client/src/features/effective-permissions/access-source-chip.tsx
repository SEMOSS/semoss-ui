import { UserRound } from "lucide-react";
import type { PermissionSource } from "@semoss/sdk";
import { cn } from "@semoss/ui/utils";
import { formatLocalDateTime } from "@semoss/utility/date";
import { getLevelLabel } from "@/features/bulk-access-management/permission-batch";
import { CUSTOM_TEAM_TYPE } from "@/features/team-type/team-type";
import { TeamTypeIcon } from "@/features/team-type/team-type-icon";
import { useTeamTypeName } from "@/features/team-type/use-team-type-name";

interface AccessSourceChipProps {
	/** Where part of a person's access comes from */
	source: PermissionSource;
	/** Whether this source gives the person the access they end up with */
	isEffective: boolean;
}

/**
 * One place a person's access comes from, as a chip: given to them directly,
 * or a team with its type's icon, then the level and when it ends. The sources
 * that give the access they end up with are highlighted.
 */
export const AccessSourceChip = ({
	source,
	isEffective,
}: AccessSourceChipProps) => {
	const teamTypeName = useTeamTypeName(
		source.sourceType === "TEAM" ? source.type : CUSTOM_TEAM_TYPE,
	);
	const endDate = formatLocalDateTime(
		source.endDate ?? undefined,
		"MMM D, YYYY",
	);

	return (
		<span
			className={cn(
				"inline-flex max-w-full items-center gap-1.5 rounded-md border px-2 py-1 text-xs",
				isEffective
					? "border-info/30 bg-info/10 text-foreground"
					: "border-border bg-muted/40 text-muted-foreground",
			)}
		>
			{source.sourceType === "TEAM" ? (
				<TeamTypeIcon
					type={source.type}
					name={teamTypeName}
					className="size-3.5"
				/>
			) : (
				<UserRound className="size-3.5 shrink-0" aria-hidden />
			)}
			<span className="truncate font-medium">
				{source.sourceType === "TEAM" ? (
					<>
						{/* the icon alone shows the team's type, so it is read out here */}
						<span className="sr-only">{teamTypeName} team </span>
						{source.id}
					</>
				) : (
					"Direct"
				)}
			</span>
			<span className="bg-border h-3 w-px shrink-0" aria-hidden />
			<span className="shrink-0">{getLevelLabel(source.level)}</span>
			{endDate ? (
				<span className="text-muted-foreground shrink-0">
					until {endDate}
				</span>
			) : null}
		</span>
	);
};
