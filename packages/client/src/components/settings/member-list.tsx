import { Plus, Search, ShieldCheck, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { PersonIdentity } from "@semoss/shared";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import { Card } from "@semoss/ui/card";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupInput,
} from "@semoss/ui/input-group";
import { Spinner } from "@semoss/ui/spinner";
import type { SETTINGS_MEMBER } from "./settings.types";
import { useMembers } from "./use-members";
import { UserAddOverlay } from "./user-add-overlay";

interface MemberListProps {
	/** id of the currently selected user */
	selectedUserId?: string;
	/** Called when a user is selected (or cleared, e.g. after delete) */
	onSelectUser: (user: SETTINGS_MEMBER | null) => void;
	/** Bump to force a refresh (e.g. after the access panel edits the user) */
	refreshKey?: number;
	/** When true (desktop with both panels), select the first user on load */
	autoSelectFirst?: boolean;
}

/**
 * Compact, searchable, paginated list of platform members (left pane of the
 * members tab). Selecting a row surfaces that user's access in the right pane.
 */
export const MemberList = ({
	selectedUserId,
	onSelectUser,
	refreshKey,
	autoSelectFirst,
}: MemberListProps) => {
	const {
		search,
		setSearch,
		users,
		isLoading,
		totalUsers,
		filteredUsers,
		hasSearch,
		page,
		totalPages,
		setPage,
		refresh,
		removeMember,
	} = useMembers();

	const [addOpen, setAddOpen] = useState(false);
	const [addUser, setAddUser] = useState<SETTINGS_MEMBER | null>(null);
	const [deleteTarget, setDeleteTarget] = useState<SETTINGS_MEMBER | null>(
		null,
	);
	const [isDeleting, setIsDeleting] = useState(false);

	// biome-ignore lint/correctness/useExhaustiveDependencies: refresh on external signal only
	useEffect(() => {
		if (refreshKey) {
			refresh();
		}
	}, [refreshKey]);

	// On desktop (both panels visible) default to the first user so the right
	// pane isn't empty on load.
	useEffect(() => {
		if (autoSelectFirst && !selectedUserId && users.length > 0) {
			onSelectUser(users[0]);
		}
	}, [autoSelectFirst, selectedUserId, users, onSelectUser]);

	const memberLabel = totalUsers === 1 ? "member" : "members";

	const confirmDelete = async () => {
		if (!deleteTarget) {
			return;
		}
		setIsDeleting(true);
		const ok = await removeMember(deleteTarget);
		setIsDeleting(false);
		if (ok && deleteTarget.id === selectedUserId) {
			onSelectUser(null);
		}
		setDeleteTarget(null);
	};

	return (
		<Card className="border-border/60 flex h-full min-h-0 flex-col gap-0 overflow-hidden border py-0">
			<div className="border-border/60 flex flex-col gap-2 border-b p-3">
				<div className="flex flex-wrap items-center justify-between gap-2">
					<div className="flex items-center gap-2">
						<span className="text-sm font-semibold">Members</span>
						<Badge variant="secondary" className="rounded-full">
							{hasSearch
								? `${filteredUsers} of ${totalUsers}`
								: `${totalUsers} ${memberLabel}`}
						</Badge>
					</div>
					<Button
						size="sm"
						onClick={() => {
							setAddUser(null);
							setAddOpen(true);
						}}
					>
						<Plus className="size-4" aria-hidden />
						Add
					</Button>
				</div>
				<InputGroup>
					<InputGroupAddon>
						<Search className="size-4" aria-hidden />
					</InputGroupAddon>
					<InputGroupInput
						placeholder="Search users"
						value={search}
						onChange={(e) => setSearch(e.target.value)}
					/>
				</InputGroup>
			</div>

			<div className="min-h-0 flex-1 overflow-y-auto">
				{isLoading ? (
					<div className="flex h-40 items-center justify-center">
						<Spinner className="size-5" />
					</div>
				) : users.length === 0 ? (
					<div className="text-muted-foreground flex h-40 items-center justify-center text-sm">
						No members found
					</div>
				) : (
					users.map((user) => {
						const displayName = user.name || user.id || "Unknown";
						const isSelected = user.id === selectedUserId;
						return (
							<button
								// two people can share an id on different logins
								key={`${user.type}:${user.id}`}
								type="button"
								data-state={isSelected ? "selected" : undefined}
								className={`border-border/40 hover:bg-accent flex w-full items-center gap-2.5 border-b px-3 py-2 text-start ${
									isSelected ? "bg-accent" : ""
								}`}
								onClick={() => onSelectUser(user)}
							>
								<PersonIdentity
									name={displayName}
									type={user.type ?? ""}
									id={user.id}
									email={user.email}
									className="flex-1"
									nameAddon={
										<>
											{user.admin ? (
												<span
													title="Admin"
													className="text-primary inline-flex shrink-0"
												>
													<ShieldCheck
														className="size-4"
														aria-label="Admin"
													/>
												</span>
											) : null}
											{user.awaiting_first_login ? (
												<Badge
													variant="secondary"
													className="shrink-0 rounded-full"
												>
													Not Signed In Yet
												</Badge>
											) : null}
										</>
									}
								/>
								<Button
									variant="ghost"
									size="icon-sm"
									aria-label={`Delete ${displayName}`}
									onClick={(e) => {
										e.stopPropagation();
										setDeleteTarget(user);
									}}
								>
									<Trash2 className="size-4" aria-hidden />
								</Button>
							</button>
						);
					})
				)}
			</div>

			{totalPages > 1 ? (
				<div className="border-border/60 flex items-center justify-between gap-2 border-t p-3">
					<Button
						variant="outline"
						size="sm"
						disabled={page === 0}
						onClick={() => setPage(Math.max(0, page - 1))}
					>
						Previous
					</Button>
					<span className="text-muted-foreground text-sm">
						{page + 1} of {totalPages}
					</span>
					<Button
						variant="outline"
						size="sm"
						disabled={page + 1 >= totalPages}
						onClick={() =>
							setPage(Math.min(totalPages - 1, page + 1))
						}
					>
						Next
					</Button>
				</div>
			) : null}

			<UserAddOverlay
				user={addUser}
				open={addOpen}
				onClose={(success) => {
					setAddOpen(false);
					setAddUser(null);
					if (success) {
						refresh();
					}
				}}
			/>

			<Dialog
				open={!!deleteTarget}
				onOpenChange={(open) => !open && setDeleteTarget(null)}
			>
				<DialogContent>
					<DialogHeader>
						<DialogTitle className="text-base leading-6 font-medium">
							Delete member
						</DialogTitle>
						<DialogDescription>
							Are you sure you want to delete{" "}
							<span className="text-foreground font-medium">
								{deleteTarget?.name || deleteTarget?.id}
							</span>
							? This action cannot be undone.
						</DialogDescription>
					</DialogHeader>
					<DialogFooter>
						<Button
							variant="outline"
							onClick={() => setDeleteTarget(null)}
						>
							Cancel
						</Button>
						<Button
							variant="destructive"
							onClick={confirmDelete}
							disabled={isDeleting}
						>
							{isDeleting ? "Deleting..." : "Delete"}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</Card>
	);
};
