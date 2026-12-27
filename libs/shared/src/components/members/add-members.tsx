import { Check, ChevronDown, X } from "lucide-react";
import {
	type ChangeEvent,
	type KeyboardEvent,
	useCallback,
	useEffect,
	useRef,
	useState,
} from "react";

const PAGE_SIZE = 50;

import { useTranslation } from "@semoss/i18n";
import {
	addEngineUserPermissions,
	addProjectUserPermissions,
	getEngineUsersNoCredentials,
	getProjectUsersNoCredentials,
	getUserEnginePermission,
	getUserProjectPermission,
	type ModelUsageLimit,
	type PostUser,
	type Role,
} from "@semoss/sdk";
import { useIteratorApi } from "@semoss/sdk/react";
import { Button } from "@semoss/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import {
	DropdownMenu,
	DropdownMenuCheckboxItem,
	DropdownMenuContent,
	DropdownMenuTrigger,
} from "@semoss/ui/dropdown-menu";
import { useDebouncedValue } from "@semoss/ui/hooks/use-debounced-value";
import { useInfiniteScroll } from "@semoss/ui/hooks/use-infinite-scroll";
import { Input } from "@semoss/ui/input";
import { ScrollArea } from "@semoss/ui/scroll-area";
import { toast } from "@semoss/ui/toast";
import { cn } from "@semoss/ui/utils";
import { useIsCurrentLogin } from "../../hooks/use-is-current-login";
import { findModelUsageLimitProblem } from "../model-usage-limit/model-usage-limit-checks";
import {
	ModelUsageLimitEditor,
	type ModelUsageLimitEditorHandle,
} from "../model-usage-limit/model-usage-limit-editor";
import { UsageLimitGuideButton } from "../model-usage-limit/usage-limit-guide-button";
import { OWNERS_ONLY_LIMIT_REASON } from "../model-usage-limit/usage-limit-labels";
import { useScrollAreaViewport } from "../use-scroll-area-viewport";
import { AccessEndDayField } from "./access-end-day-field";
import { PersonIdentity } from "./person-identity";
import { useAccessEndDay } from "./use-access-end-day";
import { type UserSource, UserSourceToggle } from "./user-source-toggle";

/** A person the dialog lists and can add */
export interface AddMembersCandidate {
	/** User id */
	id: string;
	/** Login type */
	type: string;
	/** Display name */
	name: string | null;
	/** Email address */
	email: string | null;
	/** Login name */
	username: string | null;
}

/**
 * Where the dialog finds people and how it adds them, for a host that adds
 * people to something other than a project or engine, such as a team. Make it
 * with useMemo so the list does not reload on every render.
 */
export interface AddMembersPeopleSource {
	/** Loads a page of people who can be added */
	load: (
		searchTerm: string,
		limit: number,
		offset: number,
		msGraphLookup: boolean | undefined,
	) => Promise<AddMembersCandidate[]>;
	/**
	 * Adds the people picked, rejecting with a message when any fail. The dialog
	 * then stays open with the people still picked, and the host's list reloads
	 * when it closes. With `asksForEndDate`, `endDate` is when their access ends, as an
	 * ISO date and time in UTC, or undefined for no end.
	 */
	add: (people: AddMembersCandidate[], endDate?: string) => Promise<void>;
	/** Whether the dialog asks for an optional day the access of everyone added ends */
	asksForEndDate?: boolean;
	/** Why a listed person cannot be picked, or null when they can be */
	getUnavailableReason?: (person: AddMembersCandidate) => string | null;
	/** The dialog's title, in place of "Add Members" */
	title?: string;
	/** The line under the title */
	description?: string;
	/** The message shown after the people are added */
	successMessage?: string;
}

interface UserSelected extends AddMembersCandidate {
	permission: string;
}

/** The access level each choice in the dialog gives */
const ACCESS_LEVELS: Readonly<Record<string, Role>> = {
	Viewer: "READ_ONLY",
	Editor: "EDIT",
	Owner: "OWNER",
};

/**
 * @param choice - a choice in the dialog, such as Viewer
 * @returns the access level it gives, or READ_ONLY for an unknown one
 */
const getAccessLevel = (choice: string): Role =>
	ACCESS_LEVELS[choice] ?? "READ_ONLY";

/** Props for {@link AddMembersOverlay}. */
export interface AddMembersOverlayProps {
	/** Id of the project or engine members are added to; unused with `people` */
	id?: string;
	/** Kind of resource; projects and workspaces use the project endpoints. Unused with `people`. */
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
	/** Whether the dialog is open */
	open: boolean;
	/** Called when the dialog closes, with true after members were added */
	onClose: (success?: boolean) => void;
	/** Classes for the dialog */
	className?: string;
	/** Whether to use the admin endpoints */
	adminMode?: boolean;
	/**
	 * Whether the server can search the organization's Microsoft directory.
	 * When true, the dialog offers a choice between existing users and the
	 * whole organization, starting on the existing users.
	 */
	isDirectoryAvailable?: boolean;
	/**
	 * Lists and adds people through the host instead of a project's or engine's
	 * endpoints. The dialog then picks people without access levels.
	 */
	people?: AddMembersPeopleSource;
	/**
	 * On a model, whether it has known prices, so the usage limit can have cost
	 * rules. Cost is offered when this is left out, and the backend checks it.
	 */
	isCostAvailable?: boolean;
}

/** The text a person is shown and matched by: name, then email, then id */
const getDisplayName = (user: AddMembersCandidate): string =>
	user.name || user.email || user.id;

// Shared row style so the search-results list and the selected-users list read as one system
const MEMBER_ROW_CLASS =
	"flex items-center justify-between rounded-md border bg-muted/40 px-3 py-2";

/**
 * The dialog for adding people: to a project or engine with an access level
 * each and an optional day the access ends, or, with `people`, to whatever the
 * host's source adds them to, with that day when the source takes one.
 */
export const AddMembersOverlay = ({
	id,
	type,
	open,
	onClose,
	className,
	adminMode = false,
	isDirectoryAvailable = false,
	people,
	isCostAvailable = true,
}: AddMembersOverlayProps) => {
	const { t } = useTranslation("members");
	const inputRef = useRef<HTMLInputElement>(null);
	const [searchKey, setSearchKey] = useState<string>("");
	const debouncedSearchKey = useDebouncedValue(searchKey, 300);
	const isCurrentLogin = useIsCurrentLogin();
	const [selectedUsers, setSelectedUsers] = useState<UserSelected[]>([]);
	const [isSubmitting, setIsSubmitting] = useState(false);
	// whether an add through the host ran, so its list reloads when the dialog closes
	const [hasAttemptedAdd, setHasAttemptedAdd] = useState(false);
	// the limit every person added to a model gets; a new key starts the editor again
	const [usageLimit, setUsageLimit] = useState<ModelUsageLimit | null>(null);
	const [limitKey, setLimitKey] = useState(0);
	// the limit's problems show from the first add they stop
	const [shouldShowLimitProblems, setShouldShowLimitProblems] =
		useState(false);
	const limitEditorRef = useRef<ModelUsageLimitEditorHandle>(null);
	// the day the access of everyone added ends; a host's people have no levels
	const endDayField = useAccessEndDay(
		people
			? []
			: selectedUsers.map((user) => getAccessLevel(user.permission)),
	);
	const [userPermission, setUserPermission] = useState<string>("");
	// with both available, people already in the app are searched first
	const [source, setSource] = useState<UserSource>("existing");
	// Without the directory, leave the choice to the backend
	const msGraphLookup = isDirectoryAvailable
		? source === "directory"
		: undefined;
	const isProject = type === "PROJECT" || type === "WORKSPACE";
	const isOwner = adminMode || userPermission === "OWNER";
	// a host's people are added without project or engine access levels
	const hasAccessLevels = !people;
	const asksForEndDate = hasAccessLevels || people?.asksForEndDate === true;
	// Debounce hasn't caught up to the latest keystroke yet
	const isDebouncePending = searchKey !== debouncedSearchKey;
	const isModel = hasAccessLevels && type === "MODEL";
	// only owners, and admins in admin mode, set usage limits
	const canGiveLimit = isModel && isOwner;
	const limitProblem = canGiveLimit
		? findModelUsageLimitProblem(usageLimit, {
				source: "DIRECT",
				isCostAvailable,
			})
		: null;

	const usersIterator = useIteratorApi<AddMembersCandidate>(
		async (limit, offset) => {
			try {
				if (people) {
					return await people.load(
						debouncedSearchKey,
						limit,
						offset,
						msGraphLookup,
					);
				}
				if (!id) {
					return [];
				}
				const users = isProject
					? await getProjectUsersNoCredentials(
							id,
							adminMode,
							debouncedSearchKey,
							limit,
							offset,
							msGraphLookup,
						)
					: await getEngineUsersNoCredentials(
							id,
							adminMode,
							debouncedSearchKey,
							limit,
							offset,
							msGraphLookup,
						);
				return users as unknown as AddMembersCandidate[];
			} catch (error) {
				toast.add({
					type: "error",
					title:
						error instanceof Error
							? error.message
							: t("errors.loadUsersFailed"),
				});
				throw error;
			}
		},
		{ enabled: open, limit: PAGE_SIZE },
		// adminMode intentionally excluded to avoid refetch on prop change
		[debouncedSearchKey, id, isProject, msGraphLookup, people],
	);
	const isLoadingResults = isDebouncePending || usersIterator.isLoading;
	// Latches true the first time a fetch completes and never resets, so the
	// empty-results placeholder can settle on "No users found" for good after
	// that; otherwise every keystroke that still matches nothing flips the
	// text back and forth between that and "Searching...".
	const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
	useEffect(() => {
		if (!usersIterator.isLoading) {
			setHasLoadedOnce(true);
		}
	}, [usersIterator.isLoading]);

	// Stable onNext so useInfiniteScroll doesn't tear down its listener each
	// time the iterator's `next` identity changes (mirrors engine-select.tsx).
	const usersNextRef = useRef(usersIterator.next);
	useEffect(() => {
		usersNextRef.current = usersIterator.next;
	}, [usersIterator.next]);
	const handleUsersNext = useCallback(() => usersNextRef.current(), []);

	const { setScroll: setResultsScroll } = useInfiniteScroll({
		disabled: usersIterator.isLoading || !usersIterator.hasMore,
		onNext: handleUsersNext,
	});
	const resultsScrollRef = useScrollAreaViewport(setResultsScroll);

	// Fetch the current user's permission for this resource when the dialog opens
	useEffect(() => {
		if (!open || !hasAccessLevels || !id) return;
		const fetchMyPermission = async () => {
			try {
				const perm = isProject
					? await getUserProjectPermission(id)
					: await getUserEnginePermission(id);
				if (perm) setUserPermission(perm);
			} catch {
				// Non-fatal: falls back to the default (non-owner) permission
			}
		};
		fetchMyPermission();
	}, [open, id, isProject, hasAccessLevels]);

	const addNewMembers = async () => {
		if (selectedUsers.length === 0 || isSubmitting) return;
		if (!endDayField.checkDay()) {
			return;
		}
		if (limitProblem) {
			setShouldShowLimitProblems(true);
			limitEditorRef.current?.focusFirstProblem();
			return;
		}
		setIsSubmitting(true);
		try {
			await submitMembers();
		} finally {
			setIsSubmitting(false);
		}
	};

	const submitMembers = async () => {
		const endDate = endDayField.endDate ?? undefined;
		if (people) {
			// some may have been added even when the call fails
			setHasAttemptedAdd(true);
			try {
				await people.add(selectedUsers, endDate);
			} catch (error) {
				toast.add({
					type: "error",
					title:
						error instanceof Error
							? error.message
							: t("errors.addMembersFailed"),
				});
				return;
			}
			toast.add({
				type: "success",
				title: people.successMessage ?? t("success.membersAdded"),
			});
			resetState();
			onClose(true);
			return;
		}
		if (!id) return;

		const userpermissions = selectedUsers.map((m): PostUser => {
			return {
				userid: m.id,
				permission: getAccessLevel(m.permission),
				email: m.email,
				name: m.name,
				type: m.type,
				username: m.username,
				// people added with no limit have no limit defined
				...(canGiveLimit && usageLimit ? { usageLimit } : {}),
			};
		});

		try {
			const success = isProject
				? await addProjectUserPermissions(
						id,
						userpermissions,
						adminMode,
						endDate,
					)
				: await addEngineUserPermissions(
						id,
						userpermissions,
						adminMode,
						endDate,
					);
			if (success) {
				toast.add({
					type: "success",
					title: t("success.membersAdded"),
				});
				resetState();
				onClose(true);
			}
		} catch (error) {
			toast.add({
				type: "error",
				title:
					error instanceof Error
						? error.message
						: t("errors.addMembersFailed"),
			});
			resetState();
			onClose(true);
		}
	};

	const resetState = () => {
		setHasAttemptedAdd(false);
		setSelectedUsers([]);
		setSearchKey("");
		usersIterator.reset();
		setUsageLimit(null);
		setLimitKey((key) => key + 1);
		setShouldShowLimitProblems(false);
		endDayField.reset();
		setUserPermission("");
		setSource("existing");
	};

	const permissionLabel = (permission: string): string => {
		switch (permission) {
			case "Viewer":
				return t("permission.viewer");
			case "Editor":
				return t("permission.editor");
			case "Owner":
				return t("permission.owner");
			default:
				return permission;
		}
	};

	const toggleUserSelected = (user: AddMembersCandidate) => {
		setSelectedUsers((prev) =>
			prev.find((u) => u.id === user.id)
				? prev.filter((u) => u.id !== user.id)
				: [...prev, { ...user, permission: "Viewer" }],
		);
	};

	const tryAddFromText = (text: string) => {
		const trimmed = text.trim().toLowerCase();
		if (!trimmed) return;
		const match =
			usersIterator.data.length === 1
				? usersIterator.data[0]
				: usersIterator.data.find(
						(r) =>
							r.email?.toLowerCase() === trimmed ||
							r.name?.toLowerCase() === trimmed,
					);
		// Enter cannot pick someone the dialog shows as unavailable
		if (match && !people?.getUnavailableReason?.(match)) {
			toggleUserSelected(match);
		}
	};

	const handleSearchChange = (e: ChangeEvent<HTMLInputElement>) => {
		setSearchKey(e.target.value);
	};

	const handleSearchKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
		// Press Enter to add: exact name/email match, or auto-select if only one result remains
		if (e.key === "Enter" && searchKey.trim()) {
			e.preventDefault();
			tryAddFromText(searchKey);
			setSearchKey("");
		}
	};

	return (
		<Dialog
			open={open}
			onOpenChange={() => {
				if (isSubmitting) return;
				const shouldReload = hasAttemptedAdd;
				resetState();
				onClose(shouldReload);
			}}
		>
			<DialogContent
				className={cn(
					"flex max-h-[90vh] w-full flex-col gap-4 overflow-hidden sm:max-w-2xl",
					className,
				)}
			>
				<DialogHeader>
					<DialogTitle className="text-base leading-6 font-medium">
						{people?.title ?? t("dialog.title")}
					</DialogTitle>
					<DialogDescription>
						{people?.description ?? t("dialog.description")}
					</DialogDescription>
				</DialogHeader>

				{isDirectoryAvailable && (
					<UserSourceToggle
						className="shrink-0"
						value={source}
						onValueChange={setSource}
					/>
				)}

				{/* Search input */}
				<Input
					ref={inputRef}
					className="shrink-0"
					aria-label={t("search.placeholder")}
					placeholder={t("search.placeholder")}
					value={searchKey}
					autoComplete="off"
					autoCorrect="off"
					autoCapitalize="off"
					spellCheck={false}
					onChange={handleSearchChange}
					onKeyDown={handleSearchKeyDown}
				/>

				{/* Scrollable middle section */}
				<div className="flex flex-1 flex-col gap-4 overflow-y-auto">
					{/* Results + selected users share one fixed-height pane so the
					    dialog never resizes: results fill it entirely until the
					    first person is selected, then the selected-users list
					    claims a fixed slice at the bottom. */}
					<div className="flex h-[28rem] shrink-0 flex-col gap-4">
						{/* Search results */}
						<ScrollArea
							ref={resultsScrollRef}
							className={cn(
								"bg-background min-h-0 w-full flex-1 rounded-md border transition-opacity",
								isLoadingResults && "opacity-60",
							)}
						>
							<div className="flex flex-col gap-1.5 p-2">
								{usersIterator.data.length > 0 ? (
									usersIterator.data.map((item) => {
										const isAdded = selectedUsers.some(
											(u) => u.id === item.id,
										);
										const unavailableReason =
											people?.getUnavailableReason?.(
												item,
											) ?? null;
										return (
											<button
												key={`${item.type}-${item.id}`}
												type="button"
												disabled={
													unavailableReason !== null
												}
												className={cn(
													MEMBER_ROW_CLASS,
													"hover:bg-accent disabled:hover:bg-muted/40 w-full text-start disabled:cursor-not-allowed disabled:opacity-60",
												)}
												onClick={() =>
													toggleUserSelected(item)
												}
											>
												<PersonIdentity
													name={getDisplayName(item)}
													type={item.type}
													id={item.id}
													email={item.email}
													isCurrentLogin={isCurrentLogin(
														item.type,
														item.id,
													)}
												/>
												{unavailableReason ? (
													<span className="text-muted-foreground shrink-0 text-xs">
														{unavailableReason}
													</span>
												) : null}
												{isAdded && (
													<span className="text-info flex shrink-0 items-center gap-1 text-xs font-medium">
														{t("search.added")}
														<Check
															className="size-3"
															aria-hidden
														/>
													</span>
												)}
											</button>
										);
									})
								) : (
									<div className="text-muted-foreground px-3 py-4 text-center text-sm">
										{!hasLoadedOnce && isLoadingResults
											? t("search.searching")
											: msGraphLookup
												? t("search.emptyDirectory")
												: t("search.empty")}
									</div>
								)}
							</div>
						</ScrollArea>

						{/* Selected users: always shown at a fixed height so adding
					    the first person never resizes the dialog either */}
						<div className="flex h-48 shrink-0 flex-col gap-2">
							<span className="text-muted-foreground text-sm font-medium">
								{t("selected.count", {
									count: selectedUsers.length,
								})}
							</span>
							<ScrollArea className="bg-background min-h-0 w-full flex-1 rounded-md border">
								{selectedUsers.length > 0 ? (
									<div className="flex flex-col gap-1.5 p-2">
										{selectedUsers.map((u, i) => (
											<div
												key={`${u.type}-${u.id}`}
												className={MEMBER_ROW_CLASS}
											>
												<PersonIdentity
													name={getDisplayName(u)}
													type={u.type}
													id={u.id}
													email={u.email}
													isCurrentLogin={isCurrentLogin(
														u.type,
														u.id,
													)}
												/>
												<div className="flex flex-col items-end gap-1.5">
													<button
														type="button"
														aria-label={t(
															"selected.remove",
															{
																name: getDisplayName(
																	u,
																),
															},
														)}
														className="text-muted-foreground hover:text-destructive"
														onClick={() =>
															toggleUserSelected(
																u,
															)
														}
													>
														<X
															className="size-4"
															aria-hidden
														/>
													</button>
													{hasAccessLevels ? (
														<DropdownMenu>
															<DropdownMenuTrigger
																render={
																	<Button
																		variant="outline"
																		className="shrink-0"
																	/>
																}
															>
																{permissionLabel(
																	u.permission,
																)}
																<ChevronDown className="ms-1 h-4 w-4" />
															</DropdownMenuTrigger>
															<DropdownMenuContent>
																<DropdownMenuCheckboxItem
																	checked={
																		u.permission ===
																		"Viewer"
																	}
																	onCheckedChange={() =>
																		setSelectedUsers(
																			(
																				prev,
																			) =>
																				prev.map(
																					(
																						s,
																						idx,
																					) =>
																						idx ===
																						i
																							? {
																									...s,
																									permission:
																										"Viewer",
																								}
																							: s,
																				),
																		)
																	}
																>
																	{t(
																		"permission.viewer",
																	)}
																</DropdownMenuCheckboxItem>
																<DropdownMenuCheckboxItem
																	checked={
																		u.permission ===
																		"Editor"
																	}
																	onCheckedChange={() =>
																		setSelectedUsers(
																			(
																				prev,
																			) =>
																				prev.map(
																					(
																						s,
																						idx,
																					) =>
																						idx ===
																						i
																							? {
																									...s,
																									permission:
																										"Editor",
																								}
																							: s,
																				),
																		)
																	}
																>
																	{t(
																		"permission.editor",
																	)}
																</DropdownMenuCheckboxItem>
																{isOwner && (
																	<DropdownMenuCheckboxItem
																		checked={
																			u.permission ===
																			"Owner"
																		}
																		onCheckedChange={() =>
																			setSelectedUsers(
																				(
																					prev,
																				) =>
																					prev.map(
																						(
																							s,
																							idx,
																						) =>
																							idx ===
																							i
																								? {
																										...s,
																										permission:
																											"Owner",
																									}
																								: s,
																					),
																			)
																		}
																	>
																		{t(
																			"permission.owner",
																		)}
																	</DropdownMenuCheckboxItem>
																)}
															</DropdownMenuContent>
														</DropdownMenu>
													) : null}
												</div>
											</div>
										))}
									</div>
								) : (
									<div className="text-muted-foreground px-3 py-4 text-center text-sm">
										{t("selected.empty")}
									</div>
								)}
							</ScrollArea>
						</div>
					</div>

					{/* when the access ends, for everyone added */}
					{asksForEndDate ? (
						<div className="border-border rounded-md border p-3">
							<AccessEndDayField
								{...endDayField.fieldProps}
								label={t("endDate.labelForSelected")}
								disabled={isSubmitting}
							/>
						</div>
					) : null}

					{/* a model's usage limit, for everyone added */}
					{isModel ? (
						<div className="border-border flex flex-col gap-2 rounded-md border p-3">
							<ModelUsageLimitEditor
								key={limitKey}
								ref={limitEditorRef}
								defaultValue={null}
								onChange={setUsageLimit}
								source="DIRECT"
								isCostAvailable={isCostAvailable}
								label={t("usageLimit.titleForSelected")}
								readOnlyReason={
									canGiveLimit
										? null
										: OWNERS_ONLY_LIMIT_REASON
								}
								shouldShowProblems={shouldShowLimitProblems}
								disabled={isSubmitting}
							/>
							<UsageLimitGuideButton
								className="self-start"
								section="modes"
								viewer={{
									canSetModelLimits: canGiveLimit,
									isAdminMode: adminMode,
								}}
							/>
						</div>
					) : null}
				</div>
				{/* end scrollable middle section */}

				{/* Footer: permission selector + invite */}
				<div className="flex items-center justify-end border-t pt-3">
					{shouldShowLimitProblems &&
					limitProblem &&
					selectedUsers.length > 0 ? (
						<span className="text-destructive me-3 text-xs">
							{limitProblem}
						</span>
					) : null}
					<Button
						onClick={addNewMembers}
						disabled={selectedUsers.length === 0 || isSubmitting}
						aria-busy={isSubmitting}
					>
						{selectedUsers.length > 0
							? t("footer.addWithCount", {
									count: selectedUsers.length,
								})
							: t("footer.add")}
					</Button>
				</div>
			</DialogContent>
		</Dialog>
	);
};
