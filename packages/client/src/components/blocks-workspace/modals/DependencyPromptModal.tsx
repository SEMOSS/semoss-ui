import { AlertTriangle, ChevronDown, ChevronUp } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { useBlocks } from "@semoss/renderer";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "@semoss/ui/collapsible";
import {
	Dialog,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import { Label } from "@semoss/ui/label";
import { RadioGroup, RadioGroupItem } from "@semoss/ui/radio-group";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@semoss/ui/select";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@semoss/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";

interface DependencyPromptModalProps {
	open: boolean;
	onClose: () => void;
	onDelete: () => void;
	onReplace?: (replacements: { [blockId: string]: string }) => void;
	dependents: string[];
	replacementOptions?: string[];
	showReplaceOptions?: boolean;
	cosmetics?: {
		title: string;
		desc: string;
	};
}

export const DependencyPromptModal = (props: DependencyPromptModalProps) => {
	const {
		open,
		onClose,
		onDelete,
		onReplace,
		dependents,
		replacementOptions = [],
		showReplaceOptions = true,
		cosmetics = {
			title: "Delete Cell?",
			desc: "This cell is linked to multiple components in your app. Deleting it may cause errors or broken connections.",
		},
	} = props;

	const { state } = useBlocks();
	const [replaceOption, setReplaceOption] = useState("replaceAll");
	const [selectedReplacement, setSelectedReplacement] = useState("");
	const [isUsageExpanded, setIsUsageExpanded] = useState(true);
	const [individualReplacements, setIndividualReplacements] = useState<{
		[blockId: string]: string;
	}>({});
	const type: string = cosmetics.title
		.split(" ")[1]
		.replace("?", "")
		.toUpperCase();

	// Unique IDs
	const radioGroupId = useId();
	const replaceAllId = `${radioGroupId}-replaceAll`;
	const replaceIndividualId = `${radioGroupId}-replaceIndividual`;
	const selectAllId = `${radioGroupId}-selectAll`;

	// Extract blocks for table use
	const dependentBlocks = useMemo(
		() =>
			dependents.map((blockId) => {
				const block = state.getBlock(blockId);
				return {
					blockType: block?.widget || "Unknown",
					blockId: block?.id || blockId,
				};
			}),
		[dependents, state],
	);

	const handleReplaceAndDelete = () => {
		if (!onReplace) return;
		if (replaceOption === "replaceAll" && selectedReplacement) {
			const replacements: { [blockId: string]: string } = {};
			dependentBlocks.forEach((block) => {
				replacements[block.blockId] = selectedReplacement;
			});
			onReplace(replacements);
			handleClose();
		} else if (replaceOption === "replaceIndividual") {
			onReplace(individualReplacements);
			handleClose();
		}
	};

	const handleDeleteAnyway = () => {
		onDelete();
		handleClose();
	};

	const updateIndividualReplacement = (blockId: string, value: string) => {
		setIndividualReplacements((prev) => ({
			...prev,
			[blockId]: value,
		}));
	};

	const isReplaceAndDeleteDisabled = () => {
		if (!showReplaceOptions) return false;
		if (replaceOption === "replaceAll") {
			return !selectedReplacement;
		}
		return dependentBlocks.some(
			(block) => !individualReplacements[block.blockId],
		);
	};

	const handleClose = () => {
		onClose();
		setReplaceOption("replaceAll");
		setSelectedReplacement("");
		setIndividualReplacements({});
	};

	return (
		<Dialog open={open} onOpenChange={handleClose}>
			<DialogContent
				aria-describedby={undefined}
				className={`gap-0 p-0 ${showReplaceOptions ? "sm:max-w-3xl" : "sm:max-w-2xl"}`}
				data-testid={`delete-${type.toLowerCase()}-modal`}
			>
				<DialogHeader className="space-y-0 border-b px-6 py-4">
					<div className="flex items-center justify-between">
						<DialogTitle className="text-base leading-6 font-medium">
							{cosmetics.title}
						</DialogTitle>
					</div>
				</DialogHeader>

				<div className="px-6 py-4">
					{/* Warning Alert */}
					<div className="border-warning/30 bg-warning/10 mb-4 flex items-start gap-2 rounded border p-3">
						<AlertTriangle className="text-warning mt-0.5 h-4 w-4 flex-shrink-0" />
						<p className="text-foreground text-sm leading-relaxed">
							{cosmetics.desc}
						</p>
					</div>

					{/* Cell Usage Collapsible Section with max 3 rows */}
					<Collapsible
						open={isUsageExpanded}
						onOpenChange={setIsUsageExpanded}
						className="mb-4"
					>
						<CollapsibleTrigger className="flex w-full items-center justify-between py-2 hover:no-underline">
							<p className="text-muted-foreground text-sm font-normal">
								{`This ${type.toLowerCase()} is used in :`}
							</p>
							{isUsageExpanded ? (
								<ChevronUp className="text-muted-foreground h-4 w-4" />
							) : (
								<ChevronDown className="text-muted-foreground h-4 w-4" />
							)}
						</CollapsibleTrigger>
						<CollapsibleContent>
							<div
								className="mt-2 flex max-h-[96px] flex-wrap gap-2 overflow-y-auto"
								data-testid={`delete-${type.toLowerCase()}-modal-usage-list`}
							>
								{dependents.map((usage) => (
									<Badge
										key={usage}
										variant="outline"
										className="border-border bg-card text-card-foreground hover:bg-card text-xs font-normal"
										data-testid={`delete-${type.toLowerCase()}-modal-usage-${usage}`}
									>
										{usage}
									</Badge>
								))}
							</div>
						</CollapsibleContent>
					</Collapsible>

					{/* Conditional Replace Options Section */}
					{showReplaceOptions && onReplace && (
						<div className="mb-4">
							<p className="text-muted-foreground mb-3 text-sm font-normal">
								You can replace the links below before
								continuing.
							</p>
							<RadioGroup
								value={replaceOption}
								onValueChange={setReplaceOption}
								className="flex items-center gap-6"
								id={radioGroupId}
							>
								<div className="flex items-center space-x-2">
									<RadioGroupItem
										value="replaceAll"
										id={replaceAllId}
										data-testid={`delete-${type.toLowerCase()}-modal-replace-all`}
									/>
									<Label
										htmlFor={replaceAllId}
										className="text-foreground cursor-pointer text-sm font-normal"
									>
										Replace all
									</Label>
								</div>
								<div className="flex items-center space-x-2">
									<RadioGroupItem
										value="replaceIndividual"
										id={replaceIndividualId}
										data-testid={`delete-${type.toLowerCase()}-modal-replace-individual`}
									/>
									<Label
										htmlFor={replaceIndividualId}
										className="text-foreground cursor-pointer text-sm font-normal"
									>
										Replace individual
									</Label>
								</div>
							</RadioGroup>
						</div>
					)}

					{/* Conditional Replace All */}
					{showReplaceOptions &&
						onReplace &&
						replaceOption === "replaceAll" && (
							<div className="mt-4 space-y-3">
								<Label
									htmlFor={selectAllId}
									className="text-muted-foreground block text-sm font-normal"
								>
									Replace With
								</Label>
								<div className="border-border bg-card w-full rounded-md border">
									<Select
										items={[
											{
												value: "none",
												label: "No options available",
											},
											...replacementOptions.map(
												(option) => ({
													value: option,
													label: option,
												}),
											),
										]}
										value={selectedReplacement}
										onValueChange={setSelectedReplacement}
									>
										<SelectTrigger
											id={selectAllId}
											className="w-full min-w-0 border-0 focus:ring-0"
											data-testid={`delete-${type.toLowerCase()}-modal-replacement-select`}
										>
											<SelectValue placeholder="Select" />
										</SelectTrigger>
										<SelectContent className="max-h-[300px]">
											{replacementOptions.length === 0 ? (
												<SelectItem
													value="none"
													disabled
												>
													No options available
												</SelectItem>
											) : (
												replacementOptions.map(
													(option) => (
														<SelectItem
															key={option}
															value={option}
															className="text-card-foreground text-sm"
														>
															{option}
														</SelectItem>
													),
												)
											)}
										</SelectContent>
									</Select>
								</div>
							</div>
						)}

					{/* Conditional Replace Individual Table */}
					{showReplaceOptions &&
						onReplace &&
						replaceOption === "replaceIndividual" && (
							<div className="mt-4 space-y-3">
								<div className="border-border max-h-[256px] overflow-hidden overflow-y-auto rounded-md border">
									<Table className="table-fixed">
										<colgroup>
											<col style={{ width: "30%" }} />
											<col style={{ width: "30%" }} />
											<col style={{ width: "40%" }} />
										</colgroup>
										<TableHeader className="bg-muted sticky top-0 z-10">
											<TableRow className="border-border border-b">
												<TableHead className="text-muted-foreground px-4 py-3 text-left text-sm font-medium">
													Block Type
												</TableHead>
												<TableHead className="text-muted-foreground px-4 py-3 text-left text-sm font-medium">
													Block ID
												</TableHead>
												<TableHead className="text-muted-foreground px-4 py-3 text-left text-sm font-medium">
													Replace With
												</TableHead>
											</TableRow>
										</TableHeader>
										<TableBody className="bg-card">
											{dependentBlocks.map((block) => {
												const selectId = `${radioGroupId}-select-${block.blockId}`;
												return (
													<TableRow
														key={block.blockId}
														className="border-border border-b"
													>
														<TableCell className="text-foreground px-4 py-3 text-sm">
															{block.blockType}
														</TableCell>
														<TableCell className="text-foreground px-4 py-3 text-sm">
															{block.blockId}
														</TableCell>
														<TableCell className="px-4 py-3">
															<div className="flex w-full">
																<Select
																	items={[
																		{
																			value: "none",
																			label: "No options available",
																		},
																		...replacementOptions.map(
																			(
																				option,
																			) => ({
																				value: option,
																				label: option,
																			}),
																		),
																	]}
																	value={
																		individualReplacements[
																			block
																				.blockId
																		] || ""
																	}
																	onValueChange={(
																		value,
																	) =>
																		updateIndividualReplacement(
																			block.blockId,
																			value,
																		)
																	}
																>
																	<SelectTrigger
																		id={
																			selectId
																		}
																		className="border-border w-full min-w-0"
																		data-testid={`delete-${type.toLowerCase()}-modal-replacement-${block.blockId}`}
																	>
																		<SelectValue placeholder="Select" />
																	</SelectTrigger>
																	<SelectContent className="max-h-[300px]">
																		{replacementOptions.length ===
																		0 ? (
																			<SelectItem
																				value="none"
																				disabled
																			>
																				No
																				options
																				available
																			</SelectItem>
																		) : (
																			replacementOptions.map(
																				(
																					option,
																				) => (
																					<SelectItem
																						key={
																							option
																						}
																						value={
																							option
																						}
																						className="text-card-foreground text-sm"
																					>
																						{
																							option
																						}
																					</SelectItem>
																				),
																			)
																		)}
																	</SelectContent>
																</Select>
															</div>
														</TableCell>
													</TableRow>
												);
											})}
										</TableBody>
									</Table>
								</div>
							</div>
						)}
				</div>

				{/* Footer with Replace and Delete button in BLUE */}
				<DialogFooter className="flex flex-row items-center justify-between border-t px-6 py-3 sm:justify-between">
					<Button
						variant="ghost"
						onClick={handleClose}
						className="text-muted-foreground hover:bg-accent hover:text-accent-foreground"
						data-testid={`delete-${type.toLocaleLowerCase()}-modal-cancel`}
					>
						Cancel
					</Button>
					<div className="flex gap-2">
						{showReplaceOptions && onReplace && (
							<Tooltip>
								<TooltipTrigger
									render={
										<span
											className="inline-flex"
											tabIndex={
												isReplaceAndDeleteDisabled()
													? 0
													: undefined
											}
										/>
									}
								>
									<Button
										onClick={handleReplaceAndDelete}
										disabled={isReplaceAndDeleteDisabled()}
										className="bg-primary text-primary-foreground hover:bg-primary/90"
										data-testid={`delete-${type.toLocaleLowerCase()}-modal-replace-and-delete`}
									>
										Replace and Delete
									</Button>
								</TooltipTrigger>
								<TooltipContent
									sideOffset={4}
									className="max-w-xs break-words"
								>
									{isReplaceAndDeleteDisabled()
										? "Choose a replacement for every affected instance"
										: `This will replace the selected instances and delete the ${type.toLocaleLowerCase()}`}
								</TooltipContent>
							</Tooltip>
						)}
						<Button
							variant="destructive"
							onClick={handleDeleteAnyway}
							className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
							data-testid={`delete-${type.toLocaleLowerCase()}-modal-delete-anyway`}
						>
							Delete Anyway
						</Button>
					</div>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
};
