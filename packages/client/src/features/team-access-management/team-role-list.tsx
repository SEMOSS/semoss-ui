import { Search, Trash2, Undo2 } from "lucide-react";
import { useState } from "react";
import type { TeamPerson, TeamRole } from "@semoss/sdk";
import { AccessEndDate } from "@semoss/shared";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@semoss/ui/card";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupInput,
} from "@semoss/ui/input-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { TablePagination } from "@/components/ui/table-pagination/table-pagination";
import { AccessIdentity } from "@/features/bulk-access-management/access-identity";
import {
	getPersonName,
	getTeamPersonKey,
	type TeamPeopleEdits,
} from "./team-changes";
import { TEAM_ROLE_COPY } from "./team-role-copy";

/** People shown per page; most teams fit on one */
const PAGE_SIZE = 1000;

/** Someone in the list, or someone the changes add, as the list shows them */
interface PersonRow {
	/** Their key */
	key: string;
	/** The person, as they are now or as the changes add them */
	person: TeamPerson;
	/** When their membership ends once the changes are saved, or null for never */
	endDate: string | null;
	/** Whether the changes add them, change when they leave, remove them, or leave them */
	status: "ADDED" | "CHANGED" | "REMOVED" | "UNCHANGED";
}

/** What the badge says about someone the changes touch, and the token that colors it */
const STATUS_BADGES: Record<
	Exclude<PersonRow["status"], "UNCHANGED">,
	{ label: string; className: string }
> = {
	ADDED: { label: "Added", className: "text-success" },
	CHANGED: { label: "Changed", className: "text-warning" },
	REMOVED: { label: "Removed", className: "text-destructive" },
};

/**
 * @param people - the people in the list now
 * @param edits - the staged changes to the list
 * @returns the people the changes add, then the people in the list, each with what the changes do to them
 */
const getPersonRows = (
	people: TeamPerson[],
	edits: TeamPeopleEdits,
): PersonRow[] => [
	...[...edits.adds].map(([key, person]) => ({
		key,
		person,
		endDate: person.endDate,
		status: "ADDED" as const,
	})),
	...people.map((person) => {
		const key = getTeamPersonKey(person);
		const stagedEndDate = edits.endDates.get(key);
		return {
			key,
			person,
			endDate:
				stagedEndDate === undefined ? person.endDate : stagedEndDate,
			status: edits.removals.has(key)
				? ("REMOVED" as const)
				: stagedEndDate === undefined
					? ("UNCHANGED" as const)
					: ("CHANGED" as const),
		};
	}),
];

interface TeamRoleListProps {
	/** Which of the team's lists this is: its members or its managers */
	role: TeamRole;
	/** The people in the list now */
	people: TeamPerson[];
	/** The staged changes to the list */
	edits: TeamPeopleEdits;
	/** Whether the signed in user can change the list */
	canChange: boolean;
	/** Called with someone to remove from the list */
	onRemove: (person: TeamPerson) => void;
	/** Called with a member and when their membership is to end, or null for never */
	onEndDateChange: (person: TeamPerson, endDate: string | null) => void;
	/** Called with the key of a staged change to undo */
	onUndo: (key: string) => void;
}

/**
 * One of a team's lists, its members or its managers, with what the staged
 * changes do to each person. The user removes people, sets when members leave
 * and undoes changes here; nothing is saved until the changes are reviewed.
 */
export const TeamRoleList = ({
	role,
	people,
	edits,
	canChange,
	onRemove,
	onEndDateChange,
	onUndo,
}: TeamRoleListProps) => {
	const copy = TEAM_ROLE_COPY[role];
	const [search, setSearch] = useState("");
	const [page, setPage] = useState(0);
	const normalizedSearch = search.trim().toLowerCase();
	const rows = getPersonRows(people, edits);
	const visible = rows.filter(
		(row) =>
			!normalizedSearch ||
			[row.person.id, row.person.name, row.person.email]
				.filter((value): value is string => typeof value === "string")
				.some((value) =>
					value.toLowerCase().includes(normalizedSearch),
				),
	);
	const totalPages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
	const currentPage = Math.min(page, totalPages - 1);
	const pageRows = visible.slice(
		currentPage * PAGE_SIZE,
		currentPage * PAGE_SIZE + PAGE_SIZE,
	);

	return (
		<Card className="w-full grow">
			<CardHeader>
				<CardTitle>{copy.title}</CardTitle>
				<CardDescription>{copy.description}</CardDescription>
			</CardHeader>
			<CardContent className="flex flex-col gap-3">
				<InputGroup className="w-full sm:max-w-sm">
					<InputGroupAddon>
						<Search className="size-4" aria-hidden />
					</InputGroupAddon>
					<InputGroupInput
						aria-label={copy.searchLabel}
						placeholder={copy.searchLabel}
						value={search}
						onChange={(e) => {
							setSearch(e.target.value);
							setPage(0);
						}}
					/>
				</InputGroup>
				{pageRows.length === 0 ? (
					<p className="text-muted-foreground py-6 text-center text-sm">
						{rows.length === 0 ? copy.emptyText : copy.noMatchText}
					</p>
				) : (
					<ul className="divide-border border-border flex flex-col divide-y rounded-md border">
						{pageRows.map((row) => {
							const name = getPersonName(row.person);
							const badge =
								row.status === "UNCHANGED"
									? null
									: STATUS_BADGES[row.status];
							return (
								// the end date and the buttons go under the person on a narrow screen
								<li
									key={row.key}
									className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2"
								>
									<div className="min-w-0 flex-1 basis-48">
										<AccessIdentity
											category="USER"
											type={row.person.type}
											name={name}
											id={row.person.id}
											email={row.person.email}
											nameClassName={
												row.status === "REMOVED"
													? "text-muted-foreground line-through"
													: undefined
											}
										/>
									</div>
									<div className="ms-auto flex flex-wrap items-center justify-end gap-1 sm:gap-2">
										{badge ? (
											<Badge
												variant="outline"
												className={badge.className}
											>
												{badge.label}
											</Badge>
										) : null}
										{role === "MEMBERS" ? (
											// one width on every row, so the end dates line up
											<div className="min-w-39 sm:min-w-44 sm:ps-2.5">
												<AccessEndDate
													name={name}
													endDate={row.endDate}
													isSavedLater
													onSave={
														canChange &&
														row.status !== "REMOVED"
															? async (
																	endDate,
																) => {
																	onEndDateChange(
																		row.person,
																		endDate,
																	);
																	return true;
																}
															: undefined
													}
												/>
											</div>
										) : null}
										{row.status === "UNCHANGED" ? (
											canChange ? (
												<Tooltip>
													<TooltipTrigger
														render={
															<Button
																variant="ghost"
																size="icon-sm"
																aria-label={copy.getRemoveName(
																	name,
																)}
																onClick={() =>
																	onRemove(
																		row.person,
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
														{copy.removeLabel}
													</TooltipContent>
												</Tooltip>
											) : null
										) : (
											<Tooltip>
												<TooltipTrigger
													render={
														<Button
															variant="ghost"
															size="icon-sm"
															aria-label={`Undo the change for ${name}`}
															onClick={() =>
																onUndo(row.key)
															}
														/>
													}
												>
													<Undo2
														className="size-4"
														aria-hidden
													/>
												</TooltipTrigger>
												<TooltipContent>
													Undo
												</TooltipContent>
											</Tooltip>
										)}
									</div>
								</li>
							);
						})}
					</ul>
				)}
				{visible.length > PAGE_SIZE ? (
					<TablePagination
						startRow={currentPage * PAGE_SIZE + 1}
						endRow={Math.min(
							(currentPage + 1) * PAGE_SIZE,
							visible.length,
						)}
						totalCount={visible.length}
						page={currentPage}
						totalPages={totalPages}
						rowsPerPage={PAGE_SIZE}
						onPageChange={setPage}
						onRowsPerPageChange={() => setPage(0)}
						rowsPerPageOptions={[PAGE_SIZE]}
					/>
				) : null}
			</CardContent>
		</Card>
	);
};
