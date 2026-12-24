import {
	ChevronLeft,
	ChevronRight,
	ChevronsLeft,
	ChevronsRight,
	Pencil,
	Trash2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
	editEngineUserPermissions,
	editProjectUserPermissions,
	getEngineUsers,
	getProjectUsers,
	type ModelUsageLimit,
	type PostUserChange,
	type Role,
	removeEngineUserPermissions,
	removeProjectUserPermissions,
} from "@semoss/sdk";
import { Button } from "@semoss/ui/button";
import { Checkbox } from "@semoss/ui/checkbox";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogTitle,
} from "@semoss/ui/dialog";
import { PaginationPageSize } from "@semoss/ui/pagination";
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
	TableCaption,
	TableCell,
	TableEmpty,
	TableHead,
	TableHeader,
	TableRow,
} from "@semoss/ui/table";
import { toast } from "@semoss/ui/toast";
import { getErrorMessage } from "@semoss/utility/error";
import { getLoginTypeName } from "../../features/login/login-type-names.constants";
import { RelativeTime } from "../../features/relative-time/relative-time";
import { useIsCurrentLogin } from "../../hooks/use-is-current-login";
import { ModelUsageLimitRules } from "../model-usage-limit/model-usage-limit-rules";
import { OWNERS_END_LIMITED_ACCESS_REASON } from "../model-usage-limit/usage-limit-labels";
import { AccessEndDate } from "./access-end-date";
import { getAccessTableColumns } from "./access-table-columns";
import { PersonIdentity } from "./person-identity";

// the widths of a list with no permissions: its three columns share the width evenly and leave
// the row's button a tenth
const PEOPLE_COLUMNS = { name: "w-2/5", type: "w-1/4", date: "w-1/4" };

/** A member as the members endpoints list them */
export interface MemberUser {
	/** User id */
	id: string;
	/** Display name */
	name: string;
	/** Login type, such as NATIVE or MICROSOFT */
	type: string;
	/** Email address */
	email: string;
	/** Access level: OWNER, EDIT or READ_ONLY */
	permission: string;
	/** Id of who gave the access */
	permission_granted_by: string;
	/** Login type of who gave the access */
	permission_granted_by_type: string;
	/** When the access was given or the member was added */
	date_added: string;
	/**
	 * When the access ends, in UTC, or null for no end. Shown under the date, on a
	 * project or engine and for a host whose `source` has `saveEndDate`, with a
	 * button to change it for whoever can remove the member.
	 */
	end_date?: string | null;
	/**
	 * When the access ends, in the words of a host whose `source` has no
	 * `saveEndDate`, such as "Until Dec 31, 2026". Shown under the date added;
	 * left out for access with no end.
	 */
	access_ends?: string;
	/** On a model engine, the usage limit on their own grant, or null for no limit defined */
	usage_limit?: ModelUsageLimit | null;
}

/** Page sizes, the same as the other paged access tables */
const ROWS_PER_PAGE_OPTIONS = [50, 100, 200];

/** Keys a member row by its login: a person is listed once for each login with access */
const memberKey = (user: MemberUser): string => `${user.type}:${user.id}`;

/** What the list calls each access level */
const ACCESS_LEVEL_LABELS: Readonly<Record<string, string>> = {
	OWNER: "Author",
	EDIT: "Editor",
	READ_ONLY: "Read-Only",
};

/** The levels a member can hold, in the order the permission select lists them */
const ACCESS_LEVELS: readonly Role[] = ["READ_ONLY", "EDIT", "OWNER"];

/** The permission select's options */
const MEMBER_ACCESS_LEVELS = ACCESS_LEVELS.map((level) => ({
	value: level,
	label: ACCESS_LEVEL_LABELS[level],
}));

/**
 * @param permission - an access level, such as READ_ONLY
 * @returns what the list calls it
 */
export const getAccessLevelLabel = (permission: string): string =>
	ACCESS_LEVEL_LABELS[permission] ?? "Select Access";

/**
 * Where the list reads and removes members, for a host whose members are not a
 * project's or engine's, such as a team's. Make it with useMemo so the list does
 * not reload on every render.
 */
export interface MembersListSource {
	/** Loads a page of members and how many there are in all, rejecting with a message when it fails */
	load: (
		searchTerm: string,
		limit: number,
		offset: number,
	) => Promise<{ members: MemberUser[]; total: number }>;
	/** Removes members, rejecting with a message when any fail */
	remove: (members: MemberUser[]) => Promise<void>;
	/**
	 * Saves when a member's access ends, as an ISO date and time in UTC, or null
	 * for no end, rejecting with a message when it fails. The list then shows each
	 * member's `end_date`, for who can remove them to change. Left out for members
	 * with no end date.
	 */
	saveEndDate?: (member: MemberUser, endDate: string | null) => Promise<void>;
	/** What one member is called, such as "Manager", in place of "Member" */
	memberLabel?: string;
}

/** Props for {@link MembersList}. */
interface MembersListProps {
	/** Id of the project or engine; unused with `source` */
	id?: string;
	/** Kind of resource; unused with `source` */
	type?:
		| "PROJECT"
		| "ENGINE"
		| "DATABASE"
		| "STORAGE"
		| "MODEL"
		| "VECTOR"
		| "FUNCTION"
		| "WORKSPACE"
		| "GUARDRAIL";
	/** Lists only the members matching this search */
	search?: string;
	/** Whether the list is inside the add dialog, which hides selection and row actions */
	isAddMember?: boolean;
	/** Reloads the list from the start whenever it changes */
	refreshList?: number;
	/** Lists only the members with this access level, or all for "" or "select access" */
	permission?: string;
	/** Called when a member's Edit button is clicked */
	onEdit?: (user: MemberUser) => void;
	/** Whether the viewer is an owner, who can change other owners and make people owners */
	isOwner?: boolean;
	/** Whether to use the admin endpoints, where the viewer can change anyone */
	adminMode?: boolean;
	/** The signed in user's id, starred when a member's login type is not known */
	currentUserId?: string;
	/** The viewer's access level on the project or engine; OWNER and EDIT can change members */
	myPermission?: string;
	/**
	 * Read-only mode: hides bulk-select, the checkbox column, the
	 * per-row Actions, and renders permission as static text.
	 */
	readOnly?: boolean;
	/**
	 * Reads and removes members through the host instead of a project's or
	 * engine's endpoints. The list then has no permission column.
	 */
	source?: MembersListSource;
}

/**
 * The members of a project or engine, or of a host's `source`, with each
 * person's login, the day their access ends and, for a project or engine, their
 * access level. Its endpoints read a page at a time, so it pages under the table
 * like the other paged tables, and asks before removing anyone.
 */
export const MembersList = ({
	id,
	type,
	search = "",
	isAddMember = false,
	refreshList = 0,
	permission = "",
	onEdit,
	isOwner = false,
	adminMode = false,
	currentUserId,
	myPermission = "",
	readOnly = false,
	source,
}: MembersListProps) => {
	// a host's members have no project or engine permission
	const hasPermissions = !source;
	const shouldShowEndDates =
		hasPermissions || source?.saveEndDate !== undefined;
	const memberLabel = source?.memberLabel ?? "Member";
	const isCurrentLogin = useIsCurrentLogin();
	const [userData, setUserData] = useState<MemberUser[]>([]);
	const [totalMembers, setTotalMembers] = useState<number>(0);
	const [refreshData, setRefreshData] = useState<number>(0);
	const [page, setPage] = useState(0);
	const [rowsPerPage, setRowsPerPage] = useState(ROWS_PER_PAGE_OPTIONS[0]);
	const [usersToDelete, setUsersToDelete] = useState<MemberUser[]>([]);
	const [userDataLoading, setUserDataLoading] = useState<boolean>(false);
	const [loadError, setLoadError] = useState<string | null>(null);
	const [isDeleting, setIsDeleting] = useState(false);
	const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
	const fetchVersionRef = useRef(0);
	const offset = page * rowsPerPage;

	// a new member list, source or search starts again on the first page; set
	// during render so the read below never asks for the old offset first
	const [query, setQuery] = useState({ id, type, search, source });
	if (
		query.id !== id ||
		query.type !== type ||
		query.search !== search ||
		query.source !== source
	) {
		setQuery({ id, type, search, source });
		setPage(0);
	}

	// Delete Selected only acts on the rows shown, so a new page drops the selection
	// biome-ignore lint/correctness/useExhaustiveDependencies: intentional reset
	useEffect(() => {
		setSelectedKeys(new Set());
	}, [id, type, search, source, page, rowsPerPage, refreshData]);

	// biome-ignore lint/correctness/useExhaustiveDependencies: intentional
	useEffect(() => {
		// a newer read replaces this one, so a slow page never lands over a later one
		const version = ++fetchVersionRef.current;
		async function fetchUserData() {
			setUserDataLoading(true);
			setLoadError(null);
			const isProject = type === "PROJECT" || type === "WORKSPACE";
			try {
				if (source) {
					const data = await source.load(search, rowsPerPage, offset);
					if (fetchVersionRef.current !== version) return;
					showPage(data.members, data.total);
					return;
				}
				if (!id) return;
				const data = await (isProject
					? getProjectUsers(
							id,
							adminMode,
							search || undefined,
							undefined,
							rowsPerPage,
							offset,
						)
					: getEngineUsers(
							id,
							adminMode,
							search || undefined,
							undefined,
							rowsPerPage,
							offset,
						));
				if (fetchVersionRef.current !== version) return;
				showPage(
					(data.members || []) as unknown as MemberUser[],
					data.totalMembers || 0,
				);
			} catch (error) {
				if (fetchVersionRef.current !== version) return;
				console.error("Error fetching user data:", error);
				setLoadError(
					getErrorMessage(
						error,
						`Could not load the ${memberLabel.toLowerCase()}s`,
					),
				);
			} finally {
				if (fetchVersionRef.current === version)
					setUserDataLoading(false);
			}
		}
		/** Shows a page, or steps back when a removal emptied a later one */
		function showPage(members: MemberUser[], total: number) {
			if (members.length === 0 && total > 0 && page > 0) {
				setPage(Math.max(0, Math.ceil(total / rowsPerPage) - 1));
				return;
			}
			setUserData(members);
			setTotalMembers(total);
		}
		fetchUserData();
	}, [id, type, search, refreshData, page, rowsPerPage, adminMode, source]);

	useEffect(() => {
		if (refreshList) {
			setRefreshData((prev) => prev + 1);
		}
	}, [refreshList]);

	const updateUserPermission = async (user: MemberUser, permission: Role) => {
		if (!id) return;
		const isProject = type === "PROJECT" || type === "WORKSPACE";
		// a level change sends only the level, so the end date and a model member's
		// limit stay as they are
		const payload: PostUserChange = {
			userid: user.id,
			type: user.type,
			permission,
		};
		const success = await (isProject
			? editProjectUserPermissions(id, [payload], adminMode)
			: editEngineUserPermissions(id, [payload], adminMode)
		).catch((error: Error) => {
			toast.add({
				type: "error",
				title: error?.message || "Error updating user permission.",
			});
			return false;
		});
		if (success) {
			setUserData((prev) =>
				prev.map((u) =>
					memberKey(u) === memberKey(user)
						? {
								...u,
								permission,
								// making someone an Author removes their end date
								...(permission === "OWNER"
									? { end_date: null }
									: {}),
							}
						: u,
				),
			);
			toast.add({
				type: "success",
				title: "User permission updated successfully.",
			});
		}
	};

	/** Saves when a person's access to the project or engine ends */
	const savePermissionEndDate = async (
		user: MemberUser,
		endDate: string | null,
	): Promise<boolean> => {
		if (!id) {
			return false;
		}
		const isProject = type === "PROJECT" || type === "WORKSPACE";
		// the level and a model member's limit are left out, which keeps them
		const person: PostUserChange = { userid: user.id, type: user.type };
		return isProject
			? editProjectUserPermissions(id, [person], adminMode, endDate)
			: editEngineUserPermissions(id, [person], adminMode, endDate);
	};

	/** Saves when a member's access ends, or null for no end, and shows it */
	const saveEndDate = async (
		user: MemberUser,
		endDate: string | null,
	): Promise<boolean> => {
		if (source) {
			// a host rejects when the end date is not saved
			await source.saveEndDate?.(user, endDate);
		} else if (!(await savePermissionEndDate(user, endDate))) {
			return false;
		}
		setUserData((prev) =>
			prev.map((u) =>
				memberKey(u) === memberKey(user)
					? { ...u, end_date: endDate }
					: u,
			),
		);
		return true;
	};

	const resetSelectedMembers = () => {
		setUsersToDelete([]);
		setSelectedKeys(new Set());
		setRefreshData((prev) => prev + 1);
	};

	const deleteSelectedMembers = () => {
		if (isDeleting) return;
		const isProjectDel = type === "PROJECT" || type === "WORKSPACE";
		const people = usersToDelete.map((u) => ({ id: u.id, type: u.type }));
		setIsDeleting(true);

		(source
			? source.remove(usersToDelete)
			: isProjectDel
				? removeProjectUserPermissions(id ?? "", people, adminMode)
				: removeEngineUserPermissions(id ?? "", people, adminMode)
		)
			.then(() => {
				toast.add({
					type: "success",
					title: `Selected ${memberLabel.toLowerCase()}s have been deleted successfully.`,
				});
			})
			.catch((error: Error) => {
				toast.add({
					type: "error",
					title:
						error?.message ||
						`There was an error deleting the selected ${memberLabel.toLowerCase()}s.`,
				});
			})
			.finally(() => {
				setIsDeleting(false);
				resetSelectedMembers();
			});
	};

	const userDataFiltered =
		permission !== ""
			? userData.filter((user) => {
					if (permission !== "select access")
						return user.permission === permission;
					return true;
				})
			: userData;

	// a host decides who can change its members through readOnly
	const canActOnOwners = !hasPermissions || adminMode || isOwner;
	const canShowOwnerOption = adminMode || isOwner;
	const canEditMembers = hasPermissions
		? adminMode || myPermission === "OWNER" || myPermission === "EDIT"
		: !readOnly;
	// on a model, only its owners take away the access of someone with a usage
	// limit: the limit goes with it, and they would fall through to another one
	const canEndLimitedAccess = adminMode || isOwner;
	const canRemove = (user: MemberUser): boolean =>
		canEditMembers &&
		(user.permission !== "OWNER" || canActOnOwners) &&
		(type !== "MODEL" || !user.usage_limit || canEndLimitedAccess);
	const hasLimitedMembersToKeep =
		type === "MODEL" &&
		canEditMembers &&
		!canEndLimitedAccess &&
		userDataFiltered.some((user) => Boolean(user.usage_limit));
	// the selection is for taking access away
	const selectableUsers = userDataFiltered.filter(canRemove);
	const allSelected =
		selectableUsers.length > 0 &&
		selectableUsers.every((u) => selectedKeys.has(memberKey(u)));
	const someSelected = selectableUsers.some((u) =>
		selectedKeys.has(memberKey(u)),
	);
	const showSelectionAndActions = !isAddMember && !readOnly;
	const accessColumns = getAccessTableColumns(type === "MODEL");
	const columns = hasPermissions ? accessColumns : PEOPLE_COLUMNS;
	const colCount =
		(type === "MODEL" ? 4 : 3) -
		(hasPermissions ? 0 : 1) +
		(showSelectionAndActions ? 1 : 0) +
		1;

	function toggleSelectAll() {
		if (allSelected) {
			setSelectedKeys(new Set());
		} else {
			setSelectedKeys(new Set(selectableUsers.map(memberKey)));
		}
	}

	function toggleSelectUser(user: MemberUser) {
		setSelectedKeys((prev) => {
			const next = new Set(prev);
			const key = memberKey(user);
			if (next.has(key)) next.delete(key);
			else next.add(key);
			return next;
		});
	}

	const totalPages = Math.max(1, Math.ceil(totalMembers / rowsPerPage));
	const isFirstPage = page <= 0;
	const isLastPage = page >= totalPages - 1;
	const startRow = totalMembers > 0 ? offset + 1 : 0;
	const endRow = offset + userData.length;

	return (
		<>
			<div className="flex h-full w-full flex-col">
				{showSelectionAndActions && selectedKeys.size > 0 && (
					<div className="border-destructive/30 bg-destructive/5 flex items-center justify-between border px-3 py-2">
						<span className="text-sm font-medium">
							{selectedKeys.size} user
							{selectedKeys.size !== 1 ? "s" : ""} selected
						</span>
						<Button
							type="button"
							variant="destructive"
							size="sm"
							onClick={() => {
								const users = userDataFiltered.filter((u) =>
									selectedKeys.has(memberKey(u)),
								);
								setUsersToDelete(users);
							}}
						>
							<Trash2 className="me-1.5 h-4 w-4" />
							Delete Selected
						</Button>
					</div>
				)}
				{/* a long page scrolls inside the kit's table container, which scrolls sideways already; sticky rows would show the rows through the glass, so the pager sits under the box instead */}
				<div className="w-full [&>[data-slot=table-container]]:max-h-100">
					{/* the shared widths line this table up with the others on the access control page; below min-w-5xl the grid scrolls instead of squashing */}
					<Table className="min-w-5xl table-fixed [&_tr>*:first-child]:ps-6 [&_tr>*:last-child]:pe-6">
						<TableHeader>
							<TableRow>
								<TableHead className={columns.name}>
									{/* the select box sits in the name column so the columns line up with the other tables' */}
									<div className="flex items-center gap-3">
										{showSelectionAndActions ? (
											<Checkbox
												checked={allSelected}
												indeterminate={
													someSelected && !allSelected
												}
												onCheckedChange={
													toggleSelectAll
												}
												aria-label="Select all"
											/>
										) : null}
										Name
									</div>
								</TableHead>
								<TableHead className={columns.type}>
									Login Type
								</TableHead>
								{hasPermissions && (
									<TableHead
										className={accessColumns.permission}
									>
										Permission
									</TableHead>
								)}
								{type === "MODEL" && (
									<TableHead
										className={accessColumns.usageLimit}
									>
										Usage Limit
									</TableHead>
								)}
								<TableHead
									className={
										showSelectionAndActions
											? columns.date
											: undefined
									}
								>
									{hasPermissions
										? "Permission Date"
										: "Date Added"}
								</TableHead>
								{showSelectionAndActions && (
									<TableHead>
										{/* the column has no visible label; screen readers still name it */}
										<span className="sr-only">Actions</span>
									</TableHead>
								)}
							</TableRow>
						</TableHeader>
						<TableBody>
							{userDataFiltered.length > 0 ? (
								userDataFiltered.map((user) => (
									<TableRow
										key={`members-row-${user.type}-${user.id}`}
										data-state={
											selectedKeys.has(memberKey(user))
												? "selected"
												: undefined
										}
										className={
											!canEditMembers ||
											(user.permission === "OWNER" &&
												!canActOnOwners)
												? "opacity-50"
												: undefined
										}
									>
										<TableCell>
											<div className="flex min-w-0 items-center gap-3">
												{showSelectionAndActions ? (
													<Checkbox
														checked={selectedKeys.has(
															memberKey(user),
														)}
														disabled={
															!canRemove(user)
														}
														onCheckedChange={() =>
															toggleSelectUser(
																user,
															)
														}
														aria-label={`Select ${user.name}`}
													/>
												) : null}
												{/* the login the session is signed in with, or the
												host's user id when the login type is not known */}
												<PersonIdentity
													name={user.name}
													type={user.type}
													id={user.id}
													email={user.email}
													// one detail line, so every row keeps one height
													isCompact
													isCurrentLogin={
														user.type
															? isCurrentLogin(
																	user.type,
																	user.id,
																)
															: user.id ===
																currentUserId
													}
												/>
											</div>
										</TableCell>
										<TableCell>
											{user.type ? (
												// the avatar's badge carries the login's logo, so the name stands alone here
												<span className="text-sm">
													{getLoginTypeName(
														user.type,
													)}
												</span>
											) : (
												<span className="text-sm">
													-
												</span>
											)}
										</TableCell>
										{hasPermissions && (
											<TableCell>
												{readOnly ? (
													<span className="text-sm">
														{getAccessLevelLabel(
															user.permission,
														)}
													</span>
												) : (
													<Select
														items={
															MEMBER_ACCESS_LEVELS
														}
														value={user.permission}
														disabled={
															!canEditMembers ||
															(user.permission ===
																"OWNER" &&
																!canActOnOwners)
														}
														onValueChange={(
															value,
														) => {
															const level =
																ACCESS_LEVELS.find(
																	(item) =>
																		item ===
																		value,
																);
															if (
																level &&
																level !==
																	user.permission
															) {
																updateUserPermission(
																	user,
																	level,
																);
															}
														}}
													>
														<SelectTrigger
															size="sm"
															className="w-36"
															aria-label={`Permission for ${user.name}`}
														>
															<SelectValue />
														</SelectTrigger>
														<SelectContent>
															{MEMBER_ACCESS_LEVELS.map(
																(option) => (
																	<SelectItem
																		key={
																			option.value
																		}
																		value={
																			option.value
																		}
																		// only owners and admins make someone an author
																		disabled={
																			option.value ===
																				"OWNER" &&
																			!canShowOwnerOption
																		}
																	>
																		{
																			option.label
																		}
																	</SelectItem>
																),
															)}
														</SelectContent>
													</Select>
												)}
											</TableCell>
										)}
										{type === "MODEL" && (
											<TableCell className="min-w-52 whitespace-normal">
												{hasPermissions &&
												showSelectionAndActions &&
												onEdit ? (
													// the limit opens the member's edit dialog, where it is changed
													<Button
														type="button"
														variant="ghost"
														size="sm"
														className="group -ms-2 h-auto max-w-full justify-start gap-2 px-2 py-1 whitespace-normal"
														disabled={
															!canEditMembers ||
															(user.permission ===
																"OWNER" &&
																!canActOnOwners)
														}
														onClick={() =>
															onEdit(user)
														}
													>
														<span className="sr-only">
															{`Usage limit for ${user.name}: `}
														</span>
														<ModelUsageLimitRules
															limit={
																user.usage_limit
															}
															source="DIRECT"
														/>
														<Pencil
															className="text-muted-foreground group-hover:text-foreground size-3.5 shrink-0"
															aria-hidden
														/>
													</Button>
												) : (
													<ModelUsageLimitRules
														limit={user.usage_limit}
														source="DIRECT"
													/>
												)}
											</TableCell>
										)}
										<TableCell className="whitespace-normal">
											{/* read in its own direction, or a right to left page would put the number of "5 min ago" last */}
											<span
												dir="auto"
												className="text-muted-foreground text-sm"
											>
												<RelativeTime
													value={user.date_added}
												/>
											</span>
											{shouldShowEndDates ? (
												<AccessEndDate
													name={user.name}
													endDate={user.end_date}
													isAuthor={
														hasPermissions &&
														user.permission ===
															"OWNER"
													}
													// an end date takes access away later, so
													// it is for who can remove the member
													onSave={
														showSelectionAndActions &&
														canRemove(user)
															? (endDate) =>
																	saveEndDate(
																		user,
																		endDate,
																	)
															: undefined
													}
												/>
											) : user.access_ends ? (
												<span className="block text-sm">
													{user.access_ends}
												</span>
											) : null}
										</TableCell>
										{showSelectionAndActions && (
											<TableCell>
												<div className="flex items-center justify-end gap-1">
													<Button
														type="button"
														variant="ghost"
														size="icon-sm"
														aria-label={`Delete ${user.name}`}
														disabled={
															!canRemove(user)
														}
														onClick={() =>
															setUsersToDelete(
																(prev) => [
																	...prev,
																	user,
																],
															)
														}
													>
														<Trash2 className="h-4 w-4" />
													</Button>
												</div>
											</TableCell>
										)}
									</TableRow>
								))
							) : userDataLoading ? (
								<TableEmpty colSpan={colCount}>
									<Spinner />
									Loading...
								</TableEmpty>
							) : loadError ? (
								<TableEmpty colSpan={colCount}>
									<div className="flex flex-col items-center gap-2">
										<span className="text-destructive">
											{loadError}
										</span>
										<Button
											type="button"
											variant="outline"
											size="sm"
											onClick={() =>
												setRefreshData(
													(prev) => prev + 1,
												)
											}
										>
											Try Again
										</Button>
									</div>
								</TableEmpty>
							) : (
								<TableEmpty colSpan={colCount}>
									No {memberLabel.toLowerCase()}s found
								</TableEmpty>
							)}
						</TableBody>
						{/* the pager gives the count, so the caption only carries the owners' note */}
						{hasLimitedMembersToKeep ? (
							<TableCaption>
								{`${OWNERS_END_LIMITED_ACCESS_REASON}.`}
							</TableCaption>
						) : null}
					</Table>
				</div>
				{/* the same pager as the client's TablePagination, which this library cannot import, under the scroll box so it stays in view */}
				<div className="border-edge border-t px-6 py-2 font-medium">
					<div className="text-muted-foreground flex flex-wrap items-center justify-between gap-3 text-xs">
						{/* the page size reads like the outline page buttons beside it, clear over the card, and is named for screen readers only */}
						<PaginationPageSize
							className="[&_[data-slot=select-trigger]]:border-border [&_[data-slot=select-trigger]]:hover:bg-accent [&_[data-slot=select-trigger]]:backdrop-filter-none gap-0 [&_[data-slot=select-trigger]]:h-7 [&_[data-slot=select-trigger]]:bg-transparent [&_[data-slot=select-trigger]]:shadow-none"
							label={
								<span className="sr-only">Rows Per Page</span>
							}
							options={ROWS_PER_PAGE_OPTIONS}
							value={rowsPerPage}
							onValueChange={(value) => {
								setRowsPerPage(value);
								setPage(0);
							}}
							disabled={userDataLoading}
						/>
						<div className="flex items-center gap-3">
							<span aria-live="polite">
								{startRow}-{endRow} of {totalMembers}
							</span>
							<div className="flex items-center gap-1">
								<Button
									type="button"
									variant="outline"
									size="icon-sm"
									aria-label="First page"
									disabled={userDataLoading || isFirstPage}
									onClick={() => setPage(0)}
								>
									<ChevronsLeft aria-hidden />
								</Button>
								<Button
									type="button"
									variant="outline"
									size="icon-sm"
									aria-label="Previous page"
									disabled={userDataLoading || isFirstPage}
									onClick={() => setPage(page - 1)}
								>
									<ChevronLeft aria-hidden />
								</Button>
								<Button
									type="button"
									variant="outline"
									size="icon-sm"
									aria-label="Next page"
									disabled={userDataLoading || isLastPage}
									onClick={() => setPage(page + 1)}
								>
									<ChevronRight aria-hidden />
								</Button>
								<Button
									type="button"
									variant="outline"
									size="icon-sm"
									aria-label="Last page"
									disabled={userDataLoading || isLastPage}
									onClick={() => setPage(totalPages - 1)}
								>
									<ChevronsRight aria-hidden />
								</Button>
							</div>
						</div>
					</div>
				</div>
			</div>
			<Dialog
				open={usersToDelete.length > 0}
				onOpenChange={() => {
					if (!isDeleting) resetSelectedMembers();
				}}
			>
				<DialogContent className="w-full max-w-md">
					<DialogTitle className="text-base leading-6 font-medium">
						{usersToDelete.length === 1
							? `Delete ${memberLabel}`
							: `Delete ${usersToDelete.length} ${memberLabel}s`}
					</DialogTitle>
					<DialogDescription>
						{hasPermissions
							? "Remove member access from this resource. This action cannot be undone."
							: `Remove the selected ${memberLabel.toLowerCase()}s. This action cannot be undone.`}
					</DialogDescription>
					<div className="flex max-h-64 flex-col gap-2 overflow-y-auto py-2 pe-1">
						{usersToDelete.map((u) => (
							<div
								key={`${u.type}-${u.id}`}
								className="bg-muted/40 rounded-md border px-3 py-2.5"
							>
								<PersonIdentity
									name={u.name}
									type={u.type}
									id={u.id}
									email={u.email}
									isCurrentLogin={isCurrentLogin(
										u.type,
										u.id,
									)}
								/>
							</div>
						))}
					</div>
					<DialogFooter>
						<Button
							variant="ghost"
							disabled={isDeleting}
							onClick={resetSelectedMembers}
						>
							Cancel
						</Button>
						<Button
							variant="destructive"
							disabled={isDeleting}
							onClick={deleteSelectedMembers}
						>
							{isDeleting ? "Deleting..." : "Delete"}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</>
	);
};
