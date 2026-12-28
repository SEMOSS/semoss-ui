import { Check, ChevronDown, X } from "lucide-react";
import { useEffect, useState } from "react";
import {
	approveProjectUserAccessRequest,
	denyProjectUserAccessRequest,
} from "@semoss/sdk";
import { usePixel } from "@semoss/sdk/react";
import { Button } from "@semoss/ui/button";
import { Checkbox } from "@semoss/ui/checkbox";
import { Collapsible, CollapsibleContent } from "@semoss/ui/collapsible";
import { Label } from "@semoss/ui/label";
import { RadioGroup, RadioGroupItem } from "@semoss/ui/radio-group";
import { Spinner } from "@semoss/ui/spinner";
import {
	Table,
	TableBody,
	TableCell,
	TableEmpty,
	TableHead,
	TableHeader,
	TableRow,
} from "@semoss/ui/table";
import { toast } from "@semoss/ui/toast";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { H4 } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import {
	approveEngineUserAccessRequest,
	denyEngineUserAccessRequest,
} from "@/api";
import { useSettings } from "@/hooks";
import type { ALL_TYPES } from "@/types";
import type { SETTINGS_PENDING_USER, SETTINGS_ROLE } from "./settings.types";

// maps for permissions,
const permissionMapper = {
	1: "Author", // BE: 'DISPLAY'
	OWNER: "Author", // BE: 'DISPLAY'
	Author: "OWNER", // DISPLAY: BE
	2: "Editor", // BE: 'DISPLAY'
	EDIT: "Editor", // BE: 'DISPLAY'
	Editor: "EDIT", // DISPLAY: BE
	3: "Read-Only", // BE: 'DISPLAY'
	READ_ONLY: "Read-Only", // BE: 'DISPLAY'
	"Read-Only": "READ_ONLY", // DISPLAY: BE
};

/** The roles a pending request can be granted, in the order the radio group shows them */
const PENDING_ROLES = [
	{ value: "Author", testId: "author-radio" },
	{ value: "Editor", testId: "editor-radio" },
	{ value: "Read-Only", testId: "read-only-radio" },
] as const;

interface PendingMemberTableProps {
	/**
	 * Id of the engine
	 */
	id: string;

	/**
	 * Type of the engine
	 */
	type: ALL_TYPES;

	/**
	 * Called when permissions are changed
	 */
	onChange?: () => void;
}

export const PendingMembersTable = (props: PendingMemberTableProps) => {
	const { id, type, onChange = () => null } = props;

	const { adminMode } = useSettings();

	const [renderedMembers, setRenderedMembers] = useState<
		SETTINGS_PENDING_USER[]
	>([]);
	const [selectedMembers, setSelectedMembers] = useState<
		Record<string, true>
	>({});
	// null until the user toggles, when their choice wins over the default, and
	// again once the last request is answered
	const [openOverride, setOpenOverride] = useState<boolean | null>(null);

	const pendingUserAccessPixel =
		type === "DATABASE" ||
		type === "STORAGE" ||
		type === "MODEL" ||
		type === "VECTOR" ||
		type === "GUARDRAIL" ||
		type === "FUNCTION"
			? `${adminMode ? "AdminGetEngineUserAccessRequest" : "GetEngineUserAccessRequest"}(engine='${id}');`
			: type === "PROJECT"
				? `${adminMode ? "AdminGetProjectUserAccessRequest" : "GetProjectUserAccessRequest"}(project='${id}')`
				: "";

	// Pending Member Requests Pixel call
	const pendingUserAccess = usePixel<SETTINGS_PENDING_USER[]>(
		pendingUserAccessPixel,
	);

	// track if the page is loading
	const isLoading =
		pendingUserAccess.status === "INITIAL" ||
		pendingUserAccess.status === "LOADING";

	// set the rendered users
	useEffect(() => {
		if (pendingUserAccess.status !== "SUCCESS") {
			return;
		}

		const updatedMembers = pendingUserAccess.data.map((m) => ({
			...m,
			PERMISSION: permissionMapper[m.PERMISSION], // comes in as 1,2,3 -> map to Author, Edit, Read-only
		}));
		setRenderedMembers(updatedMembers);
	}, [pendingUserAccess.status, pendingUserAccess.data]);

	/** API Functions */
	/**
	 * @name approvePendingMembers
	 * @param members - members to pass to approve api call
	 * @description Approve list of Pending Members
	 */
	const approvePendingMembers = async (members: SETTINGS_PENDING_USER[]) => {
		try {
			// construct requests for post data
			const requests = members.map((mem, _i) => {
				return {
					requestid: mem.ID,
					userid: mem.REQUEST_USERID,
					permission: permissionMapper[mem.PERMISSION],
					type: mem.REQUEST_TYPE as string,
				};
			});

			if (requests.length === 0) {
				toast.add({
					type: "warning",
					title: `No permissions to change`,
				});

				return;
			}

			let response:
				| boolean
				| Awaited<ReturnType<typeof approveEngineUserAccessRequest>>
				| null = null;
			if (
				type === "DATABASE" ||
				type === "STORAGE" ||
				type === "MODEL" ||
				type === "VECTOR" ||
				type === "GUARDRAIL" ||
				type === "FUNCTION"
			) {
				response = await approveEngineUserAccessRequest(
					adminMode,
					id,
					requests,
				);
			} else if (type === "PROJECT") {
				response = await approveProjectUserAccessRequest(
					id,
					requests,
					adminMode,
				);
			}

			if (
				typeof response === "boolean"
					? response
					: response?.data?.success
			) {
				const updatedMembers = {
					...selectedMembers,
				} as Record<string, true>;

				for (const m of members) {
					if (updatedMembers[m.ID]) {
						delete updatedMembers[m.ID];
					}
				}
				setSelectedMembers(updatedMembers);
				if (members.length === renderedMembers.length) {
					// none are left, so it collapses even if the user opened it
					setOpenOverride(null);
				}

				// refresh the data
				pendingUserAccess.refresh();

				// trigger onChange
				onChange();

				toast.add({
					type: "success",
					title: "Successfully approved user permissions",
				});
			} else {
				toast.add({
					type: "error",
					title: `Error changing user permissions`,
				});
			}
		} catch (e) {
			toast.add({ type: "error", title: String(e) });
		}
	};

	/**
	 * @name denyPendingMembers
	 * @param members - members to pass to deny api call
	 * @param quickActionFlag - quick deny button on table
	 * @description Deny Selected Pending Members
	 */
	const denyPendingMembers = async (members: SETTINGS_PENDING_USER[]) => {
		try {
			// construct requests for post data
			const requests = members.map((m) => {
				return m.ID;
			});

			if (requests.length === 0) {
				toast.add({
					type: "warning",
					title: `No permissions to change`,
				});

				return;
			}

			let response:
				| boolean
				| {
						response: Response;
						data: {
							success: boolean;
						};
				  }
				| null = null;
			if (
				type === "DATABASE" ||
				type === "STORAGE" ||
				type === "MODEL" ||
				type === "VECTOR" ||
				type === "GUARDRAIL" ||
				type === "FUNCTION"
			) {
				response = await denyEngineUserAccessRequest(
					adminMode,
					id,
					requests,
				);
			} else if (type === "PROJECT") {
				response = await denyProjectUserAccessRequest(
					id,
					requests,
					adminMode,
				);
			}

			if (
				typeof response === "boolean"
					? response
					: response?.data?.success
			) {
				const updatedMembers = {
					...selectedMembers,
				} as Record<string, true>;

				for (const m of members) {
					if (updatedMembers[m.ID]) {
						delete updatedMembers[m.ID];
					}
				}
				setSelectedMembers(updatedMembers);
				if (members.length === renderedMembers.length) {
					// none are left, so it collapses even if the user opened it
					setOpenOverride(null);
				}

				// refresh the data
				pendingUserAccess.refresh();

				// trigger onChange
				onChange();

				toast.add({
					type: "success",
					title: "Successfully denied user permissions",
				});
			} else {
				toast.add({
					type: "error",
					title: `Error changing user permissions`,
				});
			}
		} catch (e) {
			toast.add({ type: "error", title: String(e) });
		}
	};

	/** HELPERS */
	/**
	 * @name updatePendingMemberPermission
	 * @param member
	 * @param value
	 * @desc Updates pending member permission in radiogroup
	 */
	const updatePendingMemberPermission = (
		member: SETTINGS_PENDING_USER,
		role: SETTINGS_ROLE,
	) => {
		const updatedRenderedMembers = renderedMembers.map((m) => {
			if (member.ID === m.ID) {
				return {
					...m,
					PERMISSION: role,
				};
			}

			return m;
		});

		setRenderedMembers(updatedRenderedMembers);
	};

	const pendingCount = renderedMembers.length;
	const hasPending = !isLoading && pendingCount > 0;
	// open while there are requests to answer, and collapsed with none; the
	// requests of the last read count while they are read again, so answering one
	// of several does not close it and open it again
	const openTable = openOverride ?? pendingCount > 0;
	const hasFailed = pendingUserAccess.status === "ERROR";
	const selectedCount = Object.keys(selectedMembers).length;
	const selectedPending = renderedMembers.filter(
		(m) => selectedMembers[m.ID],
	);

	/** Selects every pending request, or clears the selection when all are selected */
	const toggleAll = () => {
		if (selectedCount === pendingCount) {
			setSelectedMembers({});
			return;
		}
		setSelectedMembers(
			Object.fromEntries(
				renderedMembers.map((m) => [m.ID, true as const]),
			),
		);
	};

	/** Adds or removes one request from the selection */
	const toggleOne = (memberId: string) => {
		setSelectedMembers((prev) => {
			const next = { ...prev };
			if (next[memberId]) delete next[memberId];
			else next[memberId] = true;
			return next;
		});
	};

	return (
		<div className="bg-card border-edge w-full overflow-hidden rounded-3xl border shadow-xs">
			<div className="flex flex-wrap items-center justify-between gap-2 px-6 py-3">
				<div className="flex min-w-0 flex-1 items-center gap-3">
					<H4
						className="shrink-0"
						data-testid="pendingMembers-section-title"
					>
						Pending Requests
					</H4>
					{hasPending ? (
						<span
							className="text-muted-foreground truncate text-sm"
							data-testid="pending-requests-count"
						>
							<span className="sr-only">{`${pendingCount} pending request${pendingCount === 1 ? "" : "s"}`}</span>
							<span aria-hidden>{pendingCount}</span>
						</span>
					) : (
						// says why it is collapsed without opening it
						<span
							className="text-muted-foreground flex items-center gap-2 text-sm"
							aria-live="polite"
							data-testid="pending-requests-status"
						>
							{isLoading ? (
								<>
									<Spinner />
									Loading...
								</>
							) : hasFailed ? (
								"Could not be loaded"
							) : (
								"None"
							)}
						</span>
					)}
				</div>
				{hasPending ? (
					// on a phone the title and the arrow share the first line, and these go under them
					<div className="flex items-center gap-2 max-sm:order-last max-sm:w-full">
						<Button
							variant="outline"
							size="sm"
							// shown with any request, usable once one is selected
							disabled={selectedCount === 0}
							onClick={() => denyPendingMembers(selectedPending)}
							data-testid="deny-selected-btn"
						>
							Deny Selected
						</Button>
						<Button
							size="sm"
							disabled={selectedCount === 0}
							onClick={() =>
								approvePendingMembers(selectedPending)
							}
							data-testid="approve-selected-btn"
						>
							Approve Selected
						</Button>
					</div>
				) : null}
				<Tooltip>
					<TooltipTrigger
						render={
							<Button
								type="button"
								variant="ghost"
								size="icon-sm"
								aria-expanded={openTable}
								aria-label={
									openTable
										? "Hide Requests"
										: "Show Requests"
								}
								onClick={() => setOpenOverride(!openTable)}
								data-testid="pending-members-expand-collapse-btn"
							/>
						}
					>
						<ChevronDown
							className={cn(
								"size-4 transition-transform",
								openTable && "rotate-180",
							)}
							aria-hidden
						/>
					</TooltipTrigger>
					<TooltipContent>
						{openTable ? "Hide Requests" : "Show Requests"}
					</TooltipContent>
				</Tooltip>
			</div>
			<Collapsible open={openTable}>
				<CollapsibleContent>
					{/* below min-w-4xl the grid scrolls instead of squashing */}
					<Table className="border-edge min-w-4xl border-t [&_tr>*:first-child]:ps-6 [&_tr>*:last-child]:pe-6">
						<TableHeader>
							<TableRow>
								<TableHead className="w-10">
									<Checkbox
										aria-label="Select All Requests"
										checked={
											hasPending &&
											selectedCount === pendingCount
										}
										disabled={!hasPending}
										onCheckedChange={toggleAll}
										data-testid="select-all-pending-members-checkbox"
									/>
								</TableHead>
								<TableHead>ID</TableHead>
								<TableHead>Name</TableHead>
								<TableHead>Request Date</TableHead>
								<TableHead>Permission</TableHead>
								<TableHead>
									{/* the column has no visible label; screen readers still name it */}
									<span className="sr-only">Actions</span>
								</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{isLoading ? (
								<TableEmpty colSpan={6}>
									<Spinner />
									Loading requests...
								</TableEmpty>
							) : null}
							{!isLoading && pendingCount === 0 ? (
								<TableEmpty colSpan={6}>
									{hasFailed
										? "The requests could not be loaded"
										: "No pending requests"}
								</TableEmpty>
							) : null}
							{hasPending &&
								renderedMembers.map((member) => (
									<TableRow
										key={member.ID}
										data-state={
											selectedMembers[member.ID]
												? "selected"
												: undefined
										}
									>
										<TableCell>
											<Checkbox
												aria-label={`Select ${member.NAME}`}
												checked={
													!!selectedMembers[member.ID]
												}
												onCheckedChange={() =>
													toggleOne(member.ID)
												}
											/>
										</TableCell>
										<TableCell>
											{member.REQUEST_USERID}
										</TableCell>
										<TableCell>{member.NAME}</TableCell>
										<TableCell>
											{member.REQUEST_TIMESTAMP}
										</TableCell>
										<TableCell>
											<RadioGroup
												value={member.PERMISSION}
												onValueChange={(val) => {
													if (val) {
														updatePendingMemberPermission(
															member,
															val as SETTINGS_ROLE,
														);
													}
												}}
												className="flex flex-row gap-3"
											>
												{PENDING_ROLES.map((role) => (
													<Label
														key={role.value}
														className="font-normal"
													>
														<RadioGroupItem
															value={role.value}
															data-testid={
																role.testId
															}
														/>
														{role.value}
													</Label>
												))}
											</RadioGroup>
										</TableCell>
										<TableCell>
											<div className="flex items-center justify-end gap-1">
												<Tooltip>
													<TooltipTrigger
														render={
															<Button
																type="button"
																variant="ghost"
																size="icon-sm"
																aria-label={`Approve ${member.NAME}`}
																onClick={() =>
																	approvePendingMembers(
																		[
																			member,
																		],
																	)
																}
																data-testid="approve-pending-member-btn"
															/>
														}
													>
														<Check
															className="text-success size-4"
															aria-hidden
														/>
													</TooltipTrigger>
													<TooltipContent>
														Approve
													</TooltipContent>
												</Tooltip>
												<Tooltip>
													<TooltipTrigger
														render={
															<Button
																type="button"
																variant="ghost"
																size="icon-sm"
																aria-label={`Deny ${member.NAME}`}
																onClick={() =>
																	denyPendingMembers(
																		[
																			member,
																		],
																	)
																}
																data-testid="deny-pending-member-btn"
															/>
														}
													>
														<X
															className="size-4"
															aria-hidden
														/>
													</TooltipTrigger>
													<TooltipContent>
														Deny
													</TooltipContent>
												</Tooltip>
											</div>
										</TableCell>
									</TableRow>
								))}
						</TableBody>
					</Table>
				</CollapsibleContent>
			</Collapsible>
		</div>
	);
};
