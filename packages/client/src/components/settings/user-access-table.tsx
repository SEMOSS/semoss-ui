import { Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import type { Role } from "@semoss/sdk";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@semoss/ui/select";
import { Spinner } from "@semoss/ui/spinner";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@semoss/ui/table";
import type { UserResourceAccess } from "@/api";

/**
 * The permission levels an admin can assign, in priority order. Wire values
 * (OWNER/EDIT/READ_ONLY) are what the backend expects; labels mirror the
 * legacy BI app and the settings area's SETTINGS_ROLE.
 */
export const ACCESS_PERMISSIONS: { value: Role; label: string }[] = [
	{ value: "OWNER", label: "Author" },
	{ value: "EDIT", label: "Editor" },
	{ value: "READ_ONLY", label: "Read-Only" },
];

interface UserAccessTableProps {
	/** Resources the selected user currently has access to */
	rows: UserResourceAccess[];
	/** Show a Type column (used for engines and apps) */
	showType?: boolean;
	/** Loading state for the initial fetch */
	loading?: boolean;
	/** A further page is being fetched via infinite scroll (bottom spinner) */
	loadingMore?: boolean;
	/** Disable controls while a mutation is in-flight */
	busy?: boolean;
	/** Attaches the infinite-scroll listener to the scrollable body */
	scrollRef?: (node: HTMLDivElement | null) => void;
	/** Optional leading logo/icon for each row */
	renderIcon?: (row: UserResourceAccess) => ReactNode;
	/** Change a resource's permission level */
	onEdit: (row: UserResourceAccess, permission: Role) => void;
	/** Revoke access to a resource */
	onRemove: (row: UserResourceAccess) => void;
	/** Message shown when the user has no access */
	emptyMessage?: string;
}

/**
 * Presentational table of the resources a single user can access, with an
 * inline permission selector and a remove action per row. The inverse of the
 * resource-centric MembersTable.
 */
export const UserAccessTable = ({
	rows,
	showType = false,
	loading = false,
	loadingMore = false,
	busy = false,
	scrollRef,
	renderIcon,
	onEdit,
	onRemove,
	emptyMessage = "No access",
}: UserAccessTableProps) => {
	const columnCount = showType ? 4 : 3;

	return (
		<div
			ref={scrollRef}
			// Fills to the bottom on lg+ (the detail pane has a definite height
			// there). Below lg the whole ancestor chain is content-height, so a
			// bare flex-1 would never establish a scroll port and useInfiniteScroll
			// would cascade-load the entire catalog — the max-h keeps it a bounded
			// scroll container there.
			className="border-border/60 max-h-[360px] min-h-0 flex-1 overflow-y-auto rounded-md border lg:max-h-none"
		>
			<Table className="[&_td]:py-1.5 [&_th]:h-9">
				<TableHeader className="bg-background sticky top-0 z-10">
					<TableRow>
						<TableHead>Name</TableHead>
						{showType ? <TableHead>Type</TableHead> : null}
						<TableHead className="w-[160px]">Permission</TableHead>
						<TableHead className="w-[80px] text-right">
							Actions
						</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{loading ? (
						<TableRow>
							<TableCell colSpan={columnCount}>
								<div className="flex h-24 items-center justify-center">
									<Spinner className="size-5" />
								</div>
							</TableCell>
						</TableRow>
					) : rows.length === 0 ? (
						<TableRow>
							<TableCell
								colSpan={columnCount}
								className="text-muted-foreground h-24 text-center text-sm"
							>
								{emptyMessage}
							</TableCell>
						</TableRow>
					) : (
						rows.map((row) => (
							<TableRow key={row.id}>
								<TableCell>
									<div className="flex items-center gap-2">
										{renderIcon ? (
											<span className="flex size-8 shrink-0 items-center justify-center overflow-hidden">
												{renderIcon(row)}
											</span>
										) : null}
										<div className="flex min-w-0 flex-col leading-tight">
											<span className="max-w-[280px] truncate font-medium">
												{row.name || row.id}
											</span>
											<span className="text-muted-foreground text-xs">
												id: {row.id}
											</span>
										</div>
									</div>
								</TableCell>
								{showType ? (
									<TableCell>
										{row.type ? (
											<Badge
												variant="secondary"
												className="rounded-full"
											>
												{row.type}
											</Badge>
										) : (
											"—"
										)}
									</TableCell>
								) : null}
								<TableCell>
									<Select
										items={ACCESS_PERMISSIONS}
										value={row.permission}
										disabled={busy}
										onValueChange={(value) =>
											onEdit(row, value as Role)
										}
									>
										<SelectTrigger className="h-8 w-[150px]">
											<SelectValue />
										</SelectTrigger>
										<SelectContent>
											{ACCESS_PERMISSIONS.map(
												(option) => (
													<SelectItem
														key={option.value}
														value={option.value}
													>
														{option.label}
													</SelectItem>
												),
											)}
										</SelectContent>
									</Select>
								</TableCell>
								<TableCell className="text-right">
									<Button
										variant="ghost"
										size="icon-sm"
										disabled={busy}
										aria-label={`Remove access to ${row.name || row.id}`}
										onClick={() => onRemove(row)}
									>
										<Trash2 className="size-4" />
									</Button>
								</TableCell>
							</TableRow>
						))
					)}
					{loadingMore && rows.length > 0 ? (
						<TableRow>
							<TableCell colSpan={columnCount}>
								<div className="flex items-center justify-center py-2">
									<Spinner className="size-4" />
								</div>
							</TableCell>
						</TableRow>
					) : null}
				</TableBody>
			</Table>
		</div>
	);
};
