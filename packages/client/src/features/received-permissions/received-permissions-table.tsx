import { Plus, Trash2 } from "lucide-react";
import { useId, useRef, useState } from "react";
import { getAccessTableColumns } from "@semoss/shared";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Button } from "@semoss/ui/button";
import { Spinner } from "@semoss/ui/spinner";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@semoss/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { capitalize } from "@semoss/utility/text";
import { UsageLimitDialog } from "@/features/bulk-access-management/usage-limit-dialog";
import { AddGrantedAccessDialog } from "@/features/granted-access/add-granted-access-dialog";
import { GrantCardHeader } from "@/features/grants/grant-card-header";
import { GrantEndDate } from "@/features/grants/grant-end-date";
import { GrantLevelCell } from "@/features/grants/grant-level-cell";
import { getTargetNoun } from "@/features/grants/grant-levels";
import { GrantResource } from "@/features/grants/grant-resource";
import { isGranteeType } from "@/features/grants/grant-types";
import { GrantUsageLimitCell } from "@/features/grants/grant-usage-limit-cell";
import { toPickedResource } from "@/features/grants/picked-resource";
import { RemoveGrantDialog } from "@/features/grants/remove-grant-dialog";
import {
	type GrantRow,
	useGrantChanges,
} from "@/features/grants/use-grant-changes";
import { useResourceGrants } from "@/features/grants/use-resource-grants";

/** Props for {@link ReceivedPermissionsTable}. */
export interface ReceivedPermissionsTableProps {
	/** PROJECT for a project's Access Control tab, ENGINE for an engine's */
	resourceType: "PROJECT" | "ENGINE";
	/** The project's or engine's id */
	id: string;
	/**
	 * A project's type, such as WORKSPACE, or an engine's, which names it in
	 * the table's words, such as "this agent"
	 */
	type: string;
	/**
	 * The project's or engine's name, which the dialogs and messages of admin
	 * mode use; its id stands in for it
	 */
	name?: string;
	/**
	 * Whether the list is read and changed in admin mode, where an admin can
	 * change any project's or engine's; outside it the list is read-only
	 */
	admin?: boolean;
}

/**
 * Lists the engines and projects an app, an agent or an engine can use because
 * each one gives it a permission: the other direction from the tables that
 * list who can use an engine or a project. An app's custom reactors, an
 * agent's runs, or an engine's own code, use each one at its level even for
 * people with no access to it, and each row says what that level allows. Each
 * permission is kept on the engine or project that gives it, and each name
 * opens its catalog page in a new tab, whose Access Control tab is where its
 * owners change it. The editors and owners see the list, read-only.
 *
 * In admin mode an admin changes the list in place, as an admin can change
 * what any engine or project gives: Add gives an app, an agent or an engine
 * access to more engines, or for an app or agent to more projects, and a row
 * changes its level, its usage limit on a model, the day it ends, or takes the
 * access away. A project of another type, such as a skill, uses nothing itself,
 * so it has no Add. Every change is saved at once, and the list is read again
 * after it.
 */
export const ReceivedPermissionsTable = ({
	resourceType,
	id,
	type,
	name,
	admin = false,
}: ReceivedPermissionsTableProps) => {
	const headingId = useId();
	const { receivedPermissions, isLoading, error, refresh } =
		useResourceGrants({ resourceType, id }, admin);
	const [isAddOpen, setIsAddOpen] = useState(false);
	const [addDialogKey, setAddDialogKey] = useState(0);
	const addButtonRef = useRef<HTMLButtonElement>(null);
	const didRemoveRef = useRef(false);
	const changes = useGrantChanges({
		rows: receivedPermissions,
		admin,
		onSaved: refresh,
		onRemoved: () => {
			didRemoveRef.current = true;
		},
	});
	// the one this table is for, as the side given each permission, when its
	// permissions can be changed here
	const grantee = admin
		? toPickedResource(resourceType, id, type, name || id)
		: null;
	const canChange = grantee !== null;
	const canAdd = canChange && isGranteeType(resourceType, type);
	const isBusy = changes.isChanging || isLoading;
	const { limitRow, removeRow } = changes;
	const isProject = resourceType === "PROJECT";
	const noun = getTargetNoun(resourceType, type);
	const limitSource = isProject ? "APP" : "ENGINE";
	const whoUsesIt = !isProject
		? "Its own code uses each one at that level, even for people with no access to it, such as a model running a guardrail."
		: type === "WORKSPACE"
			? "Its runs use each one at that level, even for people with no access to it, such as a skill its users cannot open."
			: "Its custom reactors use each one at that level, even for people with no access to it.";
	const hasLimits =
		receivedPermissions?.some((entry) => entry.target.type === "MODEL") ??
		false;
	const columns = getAccessTableColumns(hasLimits);
	const shouldShowEndDates =
		canChange ||
		(receivedPermissions?.some((entry) => entry.access.endDate) ?? false);
	const hasTargets =
		receivedPermissions !== null && receivedPermissions.length > 0;

	return (
		<div className="flex flex-col gap-4">
			{error ? (
				<Alert variant="destructive">
					<AlertDescription className="flex flex-wrap items-center justify-between gap-2">
						<span>
							Could not read what this {noun} can use. {error}
						</span>
						<Button
							type="button"
							variant="outline"
							size="sm"
							disabled={isLoading}
							onClick={refresh}
						>
							Try Again
						</Button>
					</AlertDescription>
				</Alert>
			) : null}
			{changes.levelError ? (
				<Alert variant="destructive">
					<AlertDescription>{changes.levelError}</AlertDescription>
				</Alert>
			) : null}
			<div className="bg-card border-edge overflow-hidden rounded-3xl border shadow-xs">
				<GrantCardHeader
					titleId={headingId}
					title={`What This ${capitalize(noun)} Can Use`}
					info={[
						`Engines and projects that give this ${noun} a permission. ${whoUsesIt}`,
						canChange
							? "Each one's owners can also change it on its Access Control tab."
							: "Each one's owners change it on its Access Control tab.",
						...(hasLimits
							? [
									`A model's usage limit caps the calls this ${noun} makes to it for people with no other way to that model.`,
								]
							: []),
					]}
					status={
						hasTargets ? null : isLoading ? (
							<>
								<Spinner />
								Loading...
							</>
						) : error ? null : (
							`No engine or project gives this ${noun} a permission yet`
						)
					}
					action={
						canAdd ? (
							<Button
								ref={addButtonRef}
								type="button"
								size="sm"
								className="shrink-0"
								aria-describedby={headingId}
								onClick={() => {
									setAddDialogKey((key) => key + 1);
									setIsAddOpen(true);
								}}
							>
								<Plus className="size-4" aria-hidden />
								{isProject
									? "Add Engine or Project"
									: "Add Engine"}
							</Button>
						) : null
					}
				/>
				{hasTargets ? (
					// the shared widths line this table up with the others on the access control page; below min-w-5xl the grid scrolls instead of squashing
					<Table
						aria-labelledby={headingId}
						className="min-w-5xl table-fixed [&_tr>*:first-child]:ps-6 [&_tr>*:last-child]:pe-6"
					>
						<TableHeader>
							<TableRow>
								<TableHead className={columns.item}>
									Engine or Project
								</TableHead>
								<TableHead
									className={
										hasLimits ||
										shouldShowEndDates ||
										canChange
											? columns.permission
											: undefined
									}
								>
									Permission
								</TableHead>
								{hasLimits ? (
									<TableHead
										className={
											shouldShowEndDates || canChange
												? columns.usageLimit
												: undefined
										}
									>
										Usage Limit
									</TableHead>
								) : null}
								{shouldShowEndDates ? (
									<TableHead
										className={
											canChange ? columns.date : undefined
										}
									>
										End Date
									</TableHead>
								) : null}
								{canChange ? (
									<TableHead className="text-end">
										{/* the column has no visible label; screen readers still name it */}
										<span className="sr-only">Actions</span>
									</TableHead>
								) : null}
							</TableRow>
						</TableHeader>
						<TableBody>
							{receivedPermissions.map(({ target, access }) => {
								const row: GrantRow | null = grantee
									? {
											target,
											grantee: {
												subject: {
													category: "GRANTEE",
													id: grantee.id,
													type: grantee.type,
													name: grantee.name,
													subtype: grantee.subtype,
												},
												access,
											},
										}
									: null;
								return (
									<TableRow
										key={`${target.resourceType}:${target.type}:${target.id}`}
									>
										<TableCell>
											<GrantResource
												type={target.type}
												id={target.id}
												name={target.name}
												subtype={target.subtype}
											/>
										</TableCell>
										<TableCell>
											<GrantLevelCell
												resourceType={
													target.resourceType
												}
												level={
													row
														? changes.levelOf(row)
														: access.level
												}
												disabled={isBusy}
												label={`Permission on ${target.name}`}
												onChange={
													row
														? (value) =>
																changes.changeLevel(
																	row,
																	value,
																)
														: undefined
												}
											/>
										</TableCell>
										{hasLimits ? (
											<TableCell>
												<GrantUsageLimitCell
													limit={access.usageLimit}
													source={limitSource}
													isModel={
														target.type === "MODEL"
													}
													disabled={isBusy}
													context={`Usage limit on ${target.name}`}
													readOnlyNote="Set by the model's owners"
													onEdit={
														row
															? () =>
																	changes.openLimit(
																		row,
																	)
															: undefined
													}
												/>
											</TableCell>
										) : null}
										{shouldShowEndDates ? (
											<TableCell>
												<GrantEndDate
													name={target.name}
													endDate={access.endDate}
													disabled={isBusy}
													onSave={
														row
															? (endDate) =>
																	changes.saveEndDate(
																		row,
																		endDate,
																	)
															: undefined
													}
												/>
											</TableCell>
										) : null}
										{row ? (
											<TableCell className="text-end">
												<Tooltip>
													<TooltipTrigger
														render={
															<Button
																type="button"
																variant="ghost"
																size="icon-sm"
																disabled={
																	isBusy
																}
																aria-label={`Remove access to ${target.name}`}
																onClick={() =>
																	changes.openRemove(
																		row,
																	)
																}
															/>
														}
													>
														<Trash2
															className="size-4"
															aria-hidden
														/>
													</TooltipTrigger>
													<TooltipContent>
														Remove Access
													</TooltipContent>
												</Tooltip>
											</TableCell>
										) : null}
									</TableRow>
								);
							})}
						</TableBody>
					</Table>
				) : null}
			</div>

			{grantee && canAdd ? (
				<AddGrantedAccessDialog
					key={addDialogKey}
					open={isAddOpen}
					grantee={grantee}
					granted={
						receivedPermissions?.map(({ target }) => target) ?? []
					}
					admin={admin}
					onClose={(didSave) => {
						setIsAddOpen(false);
						if (didSave) {
							refresh();
						}
					}}
				/>
			) : null}

			{limitRow ? (
				<UsageLimitDialog
					key={`limit-${changes.limitDialogKey}`}
					open
					title={`Usage Limit on ${limitRow.target.name}`}
					description={`Covers the calls ${limitRow.grantee.subject.name} makes to ${limitRow.target.name} for people whose only way to the model is this permission. Set an overall amount, an amount for each user, or both.`}
					source={limitSource}
					defaultValue={limitRow.grantee.access.usageLimit ?? null}
					isCostAvailable
					saveLabel="Save Limit"
					onSave={changes.saveLimit}
					onClose={changes.closeLimit}
				/>
			) : null}

			{removeRow ? (
				<RemoveGrantDialog
					description={
						<>
							<span className="text-foreground font-medium">
								{removeRow.grantee.subject.name}
							</span>{" "}
							stops using{" "}
							<span className="text-foreground font-medium">
								{removeRow.target.name}
							</span>{" "}
							for people who have no access to it themselves.
							People with their own access keep it.
						</>
					}
					error={changes.removeError}
					isRemoving={changes.isChanging}
					onConfirm={changes.remove}
					onCancel={changes.closeRemove}
					finalFocus={() => {
						if (didRemoveRef.current) {
							didRemoveRef.current = false;
							return addButtonRef.current;
						}
						return true;
					}}
				/>
			) : null}
		</div>
	);
};
