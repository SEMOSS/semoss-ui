import { SearchIcon } from "lucide-react";
import React, { Suspense, useEffect, useState } from "react";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import {
	Command,
	CommandEmpty,
	CommandInput,
	CommandList,
	CommandSeparator,
} from "@semoss/ui/command";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import { useDebouncedValue } from "@semoss/ui/hooks/use-debounced-value";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { cn } from "@semoss/ui/utils";
import { PlatformSearchApp } from "./platform-search-app";
import { PlatformSearchEngine } from "./platform-search-engine";

type SearchCategoryType =
	| "PROJECT"
	| "DATABASE"
	| "FUNCTION"
	| "GUARDRAIL"
	| "MODEL"
	| "STORAGE"
	| "VECTOR";

// Categories we can search
const CATEGORIES = [
	{ name: "Apps", type: "PROJECT" },
	{ name: "Database", type: "DATABASE" },
	{ name: "Function", type: "FUNCTION" },
	{ name: "Guardrail", type: "GUARDRAIL" },
	{ name: "Model", type: "MODEL" },
	{ name: "Storage", type: "STORAGE" },
	{ name: "Vector", type: "VECTOR" },
] as const satisfies ReadonlyArray<{ name: string; type: SearchCategoryType }>;

export const PlatformSearch = () => {
	const [search, setSearch] = useState("");
	const [open, setOpen] = useState(false);

	const debouncedSearch = useDebouncedValue(search);

	const [isAll, setIsAll] = useState(true);
	const [selectedCategories, setSelectedCategories] = useState<
		Record<string, boolean>
	>({});

	const renderedCategories = CATEGORIES.filter(
		(c) => isAll || selectedCategories[c.type],
	);

	// Add keyboard shortcut: Cmd+K (Mac) or Ctrl+K (Windows/Linux)
	useEffect(() => {
		const handleKeyDown = (e: KeyboardEvent) => {
			// Check for Cmd+K (Mac) or Ctrl+K (Windows/Linux)
			if ((e.metaKey || e.ctrlKey) && e.key === "k") {
				// Don't trigger if user is typing in an input/textarea
				const target = e.target as HTMLElement;
				if (
					target.tagName === "INPUT" ||
					target.tagName === "TEXTAREA" ||
					target.isContentEditable
				) {
					return;
				}

				// Prevent default browser behavior
				e.preventDefault();

				// Toggle the search dialog
				setOpen((prev) => !prev);
			}
		};

		window.addEventListener("keydown", handleKeyDown);

		return () => {
			window.removeEventListener("keydown", handleKeyDown);
		};
	}, []);

	return (
		<>
			<Tooltip>
				<TooltipTrigger
					render={
						<Button
							variant="ghost"
							size="icon"
							aria-label="Search"
							className="text-muted-foreground"
							onClick={() => setOpen(true)}
						/>
					}
				>
					<SearchIcon />
				</TooltipTrigger>
				<TooltipContent side="bottom">Search</TooltipContent>
			</Tooltip>
			<Dialog open={open} onOpenChange={setOpen}>
				<DialogContent
					className="[&>[data-slot=dialog-close]]:bg-background/95 overflow-hidden p-0 sm:max-w-2xl [&>[data-slot=dialog-close]]:z-20 [&>[data-slot=dialog-close]]:rounded-md [&>[data-slot=dialog-close]]:p-1"
					showCloseButton={true}
				>
					<DialogHeader className="sr-only">
						<DialogTitle className="text-base leading-6 font-medium">
							Command
						</DialogTitle>
						<DialogDescription>
							Run a platform command
						</DialogDescription>
					</DialogHeader>
					<Command
						className="bg-background [&_[cmdk-group-heading]]:text-muted-foreground [&_[data-slot=command-input-wrapper]]:border-border [&_[data-slot=command-input-wrapper]]:bg-background **:data-[slot=command-input-wrapper]:h-12 [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group]]:px-2 [&_[cmdk-group]:not([hidden])_~[cmdk-group]]:pt-1 [&_[cmdk-input-wrapper]_svg]:h-5 [&_[cmdk-input-wrapper]_svg]:w-5 [&_[cmdk-input]]:h-12 [&_[cmdk-item]]:rounded-md [&_[cmdk-item]]:px-2.5 [&_[cmdk-item]]:py-2.5 [&_[cmdk-item]_svg]:h-4.5 [&_[cmdk-item]_svg]:w-4.5 [&_[data-slot=command-input-wrapper]]:mx-3 [&_[data-slot=command-input-wrapper]]:my-3 [&_[data-slot=command-input-wrapper]]:rounded-md [&_[data-slot=command-input-wrapper]]:border [&_[data-slot=command-input-wrapper]]:border-b [&_[data-slot=command-input-wrapper]]:shadow-sm"
						shouldFilter={false}
					>
						<div className="bg-muted/20 border-b p-3 pr-14">
							<div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-9">
								<Badge
									variant={isAll ? "default" : "outline"}
									className={cn(
										"border-border h-8 w-full cursor-pointer justify-center rounded-md text-xs transition-colors",
										!isAll &&
											"bg-background hover:bg-accent",
										isAll && "shadow-sm",
									)}
									render={
										<button
											type="button"
											onClick={() => {
												const updated = !isAll;

												// if selected, clear existing categories
												if (updated) {
													setSelectedCategories({});
												}

												setIsAll(updated);
											}}
										/>
									}
								>
									All
								</Badge>

								{CATEGORIES.map((c) => {
									const isSelected =
										selectedCategories[c.type];

									return (
										<Badge
											key={c.type}
											variant={
												isSelected
													? "default"
													: "outline"
											}
											className={cn(
												"border-border h-8 w-full cursor-pointer justify-center rounded-md text-xs transition-colors",
												!isSelected &&
													"bg-background hover:bg-accent",
												isSelected && "shadow-sm",
											)}
											render={
												<button
													type="button"
													onClick={() => {
														// if it is already selected, unselect it and check if all should be set
														if (isSelected) {
															setSelectedCategories(
																(prev) => {
																	const updated =
																		{
																			...prev,
																		};
																	delete updated[
																		c.type
																	];

																	// if there is nothing selected, select everything
																	if (
																		Object.keys(
																			updated,
																		)
																			.length ===
																		0
																	) {
																		setIsAll(
																			true,
																		);
																	}
																	return updated;
																},
															);
														} else {
															setSelectedCategories(
																(prev) => ({
																	...prev,
																	[c.type]: true,
																}),
															);
															setIsAll(false);
														}
													}}
												/>
											}
										>
											{c.name}
										</Badge>
									);
								})}
							</div>
						</div>

						<CommandInput
							placeholder="Search apps, engines, and tools"
							value={search}
							onValueChange={(s) => setSearch(s)}
							autoFocus={true}
						/>

						<CommandList className="max-h-[420px] p-2">
							<Suspense
								fallback={
									<CommandEmpty>Loading...</CommandEmpty>
								}
							>
								<CommandEmpty>No results found</CommandEmpty>
								{renderedCategories.map((c) => {
									if (c.type === "PROJECT") {
										return (
											<React.Fragment key={c.type}>
												<PlatformSearchApp
													name={c.name}
													search={debouncedSearch}
													onSelect={() => {
														setOpen(false);
													}}
												/>
												<CommandSeparator />
											</React.Fragment>
										);
									}

									return (
										<React.Fragment key={c.type}>
											<PlatformSearchEngine
												name={c.name}
												type={c.type}
												search={debouncedSearch}
												onSelect={() => {
													setOpen(false);
												}}
											/>
											<CommandSeparator />
										</React.Fragment>
									);
								})}
							</Suspense>
						</CommandList>
					</Command>
				</DialogContent>
			</Dialog>
		</>
	);
};
