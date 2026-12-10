import { Braces, Check } from "lucide-react";
import { useState } from "react";
import { Button } from "@semoss/ui/button";
import {
	Command,
	CommandEmpty,
	CommandGroup,
	CommandInput,
	CommandItem,
	CommandList,
} from "@semoss/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@semoss/ui/popover";
import type {
	AutomationScopeAccess,
	AutomationScopeEntry,
} from "../../domain/automation-inspector";

interface AutomationScopeExplorerProps {
	entries: AutomationScopeEntry[];
	onSelect?: (
		entry: AutomationScopeEntry,
		access: AutomationScopeAccess,
	) => void;
}

type InsertMode = "recommended" | AutomationScopeAccess;

const GROUPS: Array<{
	source: AutomationScopeEntry["source"];
	heading: string;
}> = [
	{ source: "node", heading: "Prior step outputs" },
	{ source: "global", heading: "Automation inputs" },
	{ source: "runtime", heading: "Run metadata" },
];

/** Searchable view of the values available to a custom Python node. */
export function AutomationScopeExplorer({
	entries,
	onSelect,
}: AutomationScopeExplorerProps) {
	const [open, setOpen] = useState(false);
	const [insertMode, setInsertMode] = useState<InsertMode>("recommended");

	const selectEntry = (entry: AutomationScopeEntry) => {
		const access =
			insertMode === "recommended"
				? entry.availability === "conditional"
					? "optional"
					: "required"
				: insertMode;
		onSelect?.(entry, access);
		setOpen(false);
	};

	return (
		<Popover open={open} onOpenChange={setOpen}>
			<PopoverTrigger
				render={
					<Button
						type="button"
						size="sm"
						variant="ghost"
						className="gap-1"
					/>
				}
			>
				<Braces className="size-3.5" />
				Scope
				<span className="text-muted-foreground">{entries.length}</span>
			</PopoverTrigger>
			<PopoverContent
				align="end"
				className="flex max-h-(--available-height) w-80 flex-col overflow-hidden p-0"
			>
				<div className="flex min-h-0 flex-1 flex-col">
					{onSelect && (
						<div className="space-y-2 border-b p-2">
							<p className="text-xs font-medium">Insert as</p>
							<div className="grid grid-cols-3 gap-1">
								{(
									[
										["recommended", "Recommended"],
										["required", "Required"],
										["optional", "Optional"],
									] as const
								).map(([mode, label]) => (
									<Button
										key={mode}
										type="button"
										size="sm"
										variant={
											insertMode === mode
												? "secondary"
												: "ghost"
										}
										aria-pressed={insertMode === mode}
										onClick={() => setInsertMode(mode)}
										className="px-1 text-xs"
									>
										{label}
									</Button>
								))}
							</div>
							<p className="text-muted-foreground text-xs">
								{insertMode === "recommended"
									? 'Uses scope["name"] unless a branch output may be missing.'
									: insertMode === "required"
										? 'Inserts scope["name"]; missing values raise an error.'
										: 'Inserts scope.get("name"); missing values return None.'}
							</p>
						</div>
					)}
					<Command className="min-h-0 flex-1">
						<CommandInput placeholder="Find a scope value…" />
						<CommandList className="max-h-none flex-1">
							<CommandEmpty>
								No scope values available.
							</CommandEmpty>
							{GROUPS.map((group) => {
								const groupEntries = entries.filter(
									(entry) => entry.source === group.source,
								);
								if (groupEntries.length === 0) return null;
								return (
									<CommandGroup
										key={group.source}
										heading={group.heading}
									>
										{groupEntries.map((entry) => (
											<CommandItem
												key={`${entry.source}:${entry.name}`}
												value={`${entry.name} ${entry.label} ${entry.description}`}
												onSelect={() =>
													selectEntry(entry)
												}
												className="items-start gap-2"
											>
												{onSelect ? (
													<Check className="text-primary mt-0.5 size-3.5" />
												) : (
													<Braces className="text-muted-foreground mt-0.5 size-3.5" />
												)}
												<div className="min-w-0 flex-1">
													<code className="text-xs">
														{entry.name}
													</code>
													{entry.source === "node" ? (
														// Step labels can run long and wrap; the
														// step number keeps this to one line.
														<p className="text-muted-foreground truncate text-xs">
															{entry.description}{" "}
															·{" "}
															{entry.availability}
														</p>
													) : (
														<>
															<p className="text-muted-foreground truncate text-xs">
																{entry.label} ·{" "}
																{entry.valueType
																	? `${entry.valueType} · `
																	: ""}
																{
																	entry.availability
																}
															</p>
															{entry.description && (
																<p className="text-muted-foreground mt-1 line-clamp-2 text-xs break-all">
																	{
																		entry.description
																	}
																</p>
															)}
														</>
													)}
												</div>
											</CommandItem>
										))}
									</CommandGroup>
								);
							})}
						</CommandList>
					</Command>
				</div>
			</PopoverContent>
		</Popover>
	);
}
