import { RefreshCw, Search } from "lucide-react";
import { useDeferredValue, useId, useMemo, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@semoss/ui/alert";
import { Button } from "@semoss/ui/button";
import { Checkbox } from "@semoss/ui/checkbox";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import { FieldError } from "@semoss/ui/field";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupInput,
} from "@semoss/ui/input-group";
import { Label } from "@semoss/ui/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@semoss/ui/select";
import { Spinner } from "@semoss/ui/spinner";
import { List } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import { getErrorMessage } from "@semoss/utility/error";
import {
	type DependencySyncResult,
	syncAutomaticDependencies,
} from "@/api/dependency-map";
import { getDependencyTypeConfig } from "@/features/catalog/dependencies/catalog-dependency";
import {
	DEPENDENCY_FAMILIES,
	type DependencyFamily,
	type DependencyGraphIndex,
	FAMILY_ORDER,
	getDependencyFamily,
} from "./dependency-graph";
import {
	countSyncChoices,
	filterSyncChoices,
	getSyncChoices,
} from "./dependency-sync-choices";

type SyncState =
	| { readonly status: "choose" }
	| { readonly status: "running" }
	| { readonly status: "done"; readonly result: DependencySyncResult }
	| { readonly status: "failed"; readonly error: string };

/** The type filter's value that keeps every type. */
const ALL_TYPES = "ALL";

/** Props for {@link DependencySyncDialog}. */
export interface DependencySyncDialogProps {
	/** Whether the dialog is open */
	open: boolean;
	/** Opens or closes it */
	onOpenChange: (open: boolean) => void;
	/** The network: the items to choose from, and the names of those that failed */
	index: DependencyGraphIndex | null;
	/** Reads the map again after a sync */
	onSynced: () => void;
	/** Shows an item that failed on the map */
	onJump: (id: string) => void;
}

/**
 * Sync Automatic Dependencies: the admin chooses engines, agents,
 * automations, blocks apps and code apps, by search and type or all at once,
 * and the backend works out each one's automatic dependencies again from its
 * saved configuration. It then says how many of each kind were read and which
 * failed. Only the chosen items are read, so a cluster node pulls no more than
 * it was asked to. It cannot be closed while it runs.
 */
export const DependencySyncDialog = ({
	open,
	onOpenChange,
	index,
	onSynced,
	onJump,
}: DependencySyncDialogProps) => {
	const listId = useId();
	const errorId = useId();
	const [state, setState] = useState<SyncState>({ status: "choose" });
	const [checkedIds, setCheckedIds] = useState<ReadonlySet<string>>(
		() => new Set(),
	);
	const [query, setQuery] = useState("");
	const [family, setFamily] = useState<DependencyFamily | typeof ALL_TYPES>(
		ALL_TYPES,
	);
	const [isSubmitted, setIsSubmitted] = useState(false);
	const deferredQuery = useDeferredValue(query);
	const isRunning = state.status === "running";

	const choices = useMemo(
		() => (index ? getSyncChoices(index) : []),
		[index],
	);
	const familyCounts = useMemo(() => countSyncChoices(choices), [choices]);
	const shown = useMemo(
		() =>
			filterSyncChoices(
				choices,
				deferredQuery,
				family === ALL_TYPES ? null : family,
			),
		[choices, deferredQuery, family],
	);
	const chosenIds = choices
		.filter((choice) => checkedIds.has(choice.id))
		.map((choice) => choice.id);
	const shownCheckedCount = shown.filter((choice) =>
		checkedIds.has(choice.id),
	).length;
	const isMissingChoice = isSubmitted && chosenIds.length === 0;

	// the Select reads a type's label, with its count, from its value
	const typeItems = [
		{ value: ALL_TYPES, label: "All Types" },
		...FAMILY_ORDER.filter((option) => familyCounts.has(option)).map(
			(option) => ({
				value: option,
				label: `${DEPENDENCY_FAMILIES[option].label} (${(familyCounts.get(option) ?? 0).toLocaleString()})`,
			}),
		),
	];

	const handleOpenChange = (next: boolean): void => {
		if (isRunning) {
			return;
		}
		onOpenChange(next);
		if (!next) {
			setState({ status: "choose" });
			setCheckedIds(new Set());
			setQuery("");
			setFamily(ALL_TYPES);
			setIsSubmitted(false);
		}
	};

	const handleCheck = (id: string, isChecked: boolean): void => {
		setCheckedIds((current) => {
			const next = new Set(current);
			if (isChecked) {
				next.add(id);
			} else {
				next.delete(id);
			}
			return next;
		});
	};

	const handleCheckShown = (isChecked: boolean): void => {
		setCheckedIds((current) => {
			const next = new Set(current);
			for (const choice of shown) {
				if (isChecked) {
					next.add(choice.id);
				} else {
					next.delete(choice.id);
				}
			}
			return next;
		});
	};

	const handleSync = async (): Promise<void> => {
		setIsSubmitted(true);
		if (chosenIds.length === 0) {
			return;
		}
		setState({ status: "running" });
		try {
			const result = await syncAutomaticDependencies(chosenIds);
			setState({ status: "done", result });
			onSynced();
		} catch (error: unknown) {
			setState({
				status: "failed",
				error: getErrorMessage(
					error,
					"The automatic dependencies could not be synced.",
				),
			});
		}
	};

	const nameOf = (id: string): string => index?.nodes.get(id)?.name || id;

	return (
		<Dialog open={open} onOpenChange={handleOpenChange}>
			<DialogContent className="sm:max-w-xl" showCloseButton={!isRunning}>
				<DialogHeader>
					<DialogTitle>Sync Automatic Dependencies</DialogTitle>
					<DialogDescription>
						Works out the automatic dependencies of the chosen
						engines, agents, automations, blocks apps and code apps
						again from what each has saved. Dependencies people
						picked are kept. An item that is not open is read from
						its files without being opened. On a cluster, an item
						whose files are not on the server is pulled from cloud
						storage for the read and removed again after it. It is
						safe to run again.
					</DialogDescription>
				</DialogHeader>
				{state.status === "done" ? (
					<output className="flex flex-col gap-3">
						<p className="text-sm">
							Synced. The map shows the new links.
						</p>
						<dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-3">
							{(
								[
									["Engines", state.result.engines],
									["Agents", state.result.agents],
									["Automations", state.result.automations],
									["Blocks apps", state.result.blocks],
									["Code apps", state.result.code],
								] as const
							).map(([label, value]) => (
								<div key={label} className="flex flex-col">
									<dt className="text-muted-foreground text-xs">
										{label}
									</dt>
									<dd className="font-medium">
										{value.toLocaleString()}
									</dd>
								</div>
							))}
						</dl>
						{state.result.failed.length > 0 ? (
							<Alert variant="destructive">
								<AlertTitle>
									{state.result.failed.length.toLocaleString()}{" "}
									could not be read
								</AlertTitle>
								<AlertDescription>
									<List className="my-1 ml-4">
										{state.result.failed.map((id) => {
											const node = index?.nodes.get(id);
											return (
												<li key={id}>
													{node ? (
														<Button
															type="button"
															variant="link"
															size="sm"
															className="h-auto p-0"
															onClick={() => {
																handleOpenChange(
																	false,
																);
																onJump(id);
															}}
														>
															{node.name}
														</Button>
													) : (
														id
													)}
												</li>
											);
										})}
									</List>
									Their links stay as they were. The server
									log says why.
								</AlertDescription>
							</Alert>
						) : null}
						{state.result.skipped.length > 0 ? (
							<p className="text-muted-foreground text-sm">
								Nothing to work out for{" "}
								{state.result.skipped.map(nameOf).join(", ")}.
							</p>
						) : null}
					</output>
				) : (
					<div className="flex min-w-0 flex-col gap-2">
						<div className="flex flex-col gap-2 sm:flex-row">
							<InputGroup className="flex-1">
								<InputGroupAddon>
									<Search aria-hidden="true" />
								</InputGroupAddon>
								<InputGroupInput
									aria-label="Search the items to sync by name or id"
									placeholder="Search by name or id"
									value={query}
									disabled={isRunning}
									onChange={(event) =>
										setQuery(event.target.value)
									}
								/>
							</InputGroup>
							<Select
								value={family}
								disabled={isRunning}
								items={typeItems}
								onValueChange={(value) =>
									value &&
									setFamily(
										value === ALL_TYPES
											? ALL_TYPES
											: getDependencyFamily(value),
									)
								}
							>
								<SelectTrigger
									aria-label="Type"
									className="w-full sm:w-48"
								>
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									<SelectItem value={ALL_TYPES}>
										All Types
									</SelectItem>
									{FAMILY_ORDER.filter((option) =>
										familyCounts.has(option),
									).map((option) => (
										<SelectItem key={option} value={option}>
											{`${DEPENDENCY_FAMILIES[option].label} (${(familyCounts.get(option) ?? 0).toLocaleString()})`}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						</div>
						<div className="flex items-center justify-between gap-2">
							<span className="text-muted-foreground text-xs">
								{chosenIds.length.toLocaleString()} of{" "}
								{choices.length.toLocaleString()} selected
							</span>
							<div className="flex items-center gap-3">
								<Button
									type="button"
									size="sm"
									variant="link"
									className="h-auto p-0"
									disabled={
										isRunning ||
										shownCheckedCount === shown.length
									}
									onClick={() => handleCheckShown(true)}
								>
									Select All
								</Button>
								<Button
									type="button"
									size="sm"
									variant="link"
									className="h-auto p-0"
									disabled={
										isRunning || shownCheckedCount === 0
									}
									onClick={() => handleCheckShown(false)}
								>
									Deselect All
								</Button>
							</div>
						</div>
						<div className="border-border/60 max-h-72 overflow-y-auto rounded-md border">
							{shown.length === 0 ? (
								<p className="text-muted-foreground p-3 text-center text-sm">
									{choices.length === 0
										? "There is nothing to sync yet."
										: "Nothing matches the search."}
								</p>
							) : (
								<ul aria-label="Items to sync">
									{shown.map((choice) => {
										const checkboxId = `${listId}-${choice.id}`;
										const typeConfig =
											getDependencyTypeConfig(
												choice.type,
											);
										const TypeIcon = typeConfig.icon;
										return (
											<li
												key={choice.id}
												className="border-border/40 hover:bg-accent flex items-center gap-2.5 border-b px-3 py-2 last:border-b-0"
											>
												<Checkbox
													id={checkboxId}
													checked={checkedIds.has(
														choice.id,
													)}
													disabled={isRunning}
													aria-invalid={
														isMissingChoice ||
														undefined
													}
													aria-describedby={
														isMissingChoice
															? errorId
															: undefined
													}
													onCheckedChange={(
														checked,
													) =>
														handleCheck(
															choice.id,
															checked === true,
														)
													}
												/>
												<TypeIcon
													aria-hidden="true"
													className={cn(
														"size-4 shrink-0",
														DEPENDENCY_FAMILIES[
															choice.family
														].textClass,
													)}
												/>
												<Label
													htmlFor={checkboxId}
													className="flex min-w-0 flex-1 flex-col items-start gap-0 font-normal"
												>
													<span className="max-w-full truncate text-sm">
														{choice.name}
													</span>
													<span className="text-muted-foreground max-w-full truncate text-xs">
														{typeConfig.label} - id:{" "}
														{choice.id}
													</span>
												</Label>
											</li>
										);
									})}
								</ul>
							)}
						</div>
						{isMissingChoice ? (
							<FieldError id={errorId}>
								Choose at least one item to sync.
							</FieldError>
						) : null}
					</div>
				)}
				{state.status === "failed" ? (
					<Alert variant="destructive">
						<AlertDescription>{state.error}</AlertDescription>
					</Alert>
				) : null}
				<DialogFooter>
					{state.status === "done" ? (
						<Button
							type="button"
							onClick={() => handleOpenChange(false)}
						>
							Done
						</Button>
					) : (
						<>
							<Button
								type="button"
								variant="outline"
								disabled={isRunning}
								onClick={() => handleOpenChange(false)}
							>
								Cancel
							</Button>
							<Button
								type="button"
								disabled={isRunning}
								onClick={() => void handleSync()}
							>
								{isRunning ? (
									<Spinner className="size-4" />
								) : (
									<RefreshCw aria-hidden="true" />
								)}
								{isRunning
									? "Syncing..."
									: state.status === "failed"
										? "Try Again"
										: chosenIds.length > 0
											? `Sync ${chosenIds.length.toLocaleString()}`
											: "Sync"}
							</Button>
						</>
					)}
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
};
