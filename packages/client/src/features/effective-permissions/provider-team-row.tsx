import { Info, UsersRound } from "lucide-react";
import type { UnlistedTeam } from "@semoss/sdk";
import {
	getUsageSourceLabel,
	LoginTypeLabel,
	ModelUsageLimitRules,
} from "@semoss/shared";
import { Avatar } from "@semoss/ui/avatar";
import { TableCell, TableRow } from "@semoss/ui/table";
import { getLevelLabel } from "@/features/bulk-access-management/permission-batch";
import { useTeamTypeName } from "@/features/team-type/use-team-type-name";

interface ProviderTeamRowProps {
	/** The team, which mirrors a group in a login provider */
	team: UnlistedTeam;
	/** Whether the target is a model, so the row shows the team limit */
	isModel?: boolean;
	/** Whether the table has a last column for each person's limits */
	hasActionsColumn?: boolean;
}

/**
 * A team whose members come from a login provider, as one row of the
 * Effective Permissions table: this app does not keep who is in it, so its
 * members cannot be listed one by one, and the row says so. On a model it
 * shows the team limit that applies to its members' calls when nothing more
 * specific applies to them.
 */
export const ProviderTeamRow = ({
	team,
	isModel = false,
	hasActionsColumn = false,
}: ProviderTeamRowProps) => {
	const providerName = useTeamTypeName(team.type);

	return (
		<TableRow className="bg-secondary">
			<TableCell className="pl-6">
				<div className="flex items-center gap-2">
					<Avatar className="bg-muted text-muted-foreground items-center justify-center">
						<UsersRound className="size-4" aria-hidden />
					</Avatar>
					<span className="flex min-w-0 flex-col">
						<span className="truncate text-sm font-semibold">
							{team.id}
						</span>
						<span className="text-muted-foreground text-xs">
							Team
						</span>
					</span>
				</div>
			</TableCell>
			<TableCell>
				<LoginTypeLabel
					type={team.type}
					name={providerName}
					className="text-sm"
				/>
			</TableCell>
			<TableCell className="font-medium">
				{getLevelLabel(team.level)}
			</TableCell>
			<TableCell className="min-w-56 whitespace-normal">
				<span className="text-muted-foreground flex items-start gap-1.5 text-sm">
					<Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
					Everyone in this {providerName} group gets this access. Its
					members are managed in {providerName}, so they cannot be
					listed one by one.
				</span>
			</TableCell>
			{isModel ? (
				<>
					<TableCell className="min-w-40 text-sm whitespace-normal">
						{team.usageLimit ? (
							getUsageSourceLabel("TEAM", team.id)
						) : (
							<span className="text-muted-foreground">
								No Limit Defined
							</span>
						)}
					</TableCell>
					<TableCell className="min-w-52 text-sm whitespace-normal">
						<ModelUsageLimitRules
							limit={team.usageLimit}
							source="TEAM"
						/>
					</TableCell>
				</>
			) : null}
			{hasActionsColumn ? <TableCell /> : null}
		</TableRow>
	);
};
