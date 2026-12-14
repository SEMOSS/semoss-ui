import { ChevronDown, SearchIcon, Wrench } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "@semoss/ui/collapsible";
import { FieldDescription } from "@semoss/ui/field";
import { type Control, Controller } from "@semoss/ui/form";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupInput,
} from "@semoss/ui/input-group";
import {
	Item,
	ItemContent,
	ItemDescription,
	ItemMedia,
	ItemTitle,
} from "@semoss/ui/item";
import { Switch } from "@semoss/ui/switch";
import { InlineCode, Muted } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import { ImportFormSection } from "../import";
import type { AgentFormValues } from "./agent.types";
import {
	disableAllDefaultTools,
	filterDefaultTools,
	toggleDefaultTool,
} from "./agent-form-model";

/** Show the tool search once the catalog is long enough to need it. */
const SEARCH_THRESHOLD = 6;

interface AgentDefaultToolsFieldProps {
	/** React Hook Form control for the shared agent form. */
	control: Control<AgentFormValues>;
	/** Backend-authoritative tool catalog returned by GetWorkspace. */
	tools: {
		name: string;
		title?: string;
		description?: string;
	}[];
	/** Disables the switch and checkboxes and hides the bulk actions (e.g. mid-save). */
	disabled?: boolean;
}

/**
 * The built-in tools section: a master switch in the section header that gates the list, and a collapsible, searchable
 * set of per-tool switches. A tool is stored as disabled, so a new backend tool defaults to on.
 */
export const AgentDefaultToolsField = ({
	control,
	tools,
	disabled,
}: AgentDefaultToolsFieldProps) => {
	const { t } = useTranslation("agent");
	const idPrefix = useId();
	const [isOpen, setIsOpen] = useState(false);
	const [search, setSearch] = useState("");

	const visibleTools = filterDefaultTools(tools, search);

	return (
		<Controller
			name="useDefaultAgentTools"
			control={control}
			render={({ field }) => {
				// the master switch gates every tile below it, so they share this render
				const isMasterEnabled = field.value !== false;
				const togglesDisabled = disabled || !isMasterEnabled;
				return (
					<ImportFormSection
						title={t("sections.builtInTools.title")}
						description={t("sections.builtInTools.description")}
						action={
							<Switch
								aria-label={t("form.builtInTools.enable")}
								checked={field.value}
								disabled={disabled}
								onCheckedChange={field.onChange}
							/>
						}
					>
						<Controller
							name="disabledDefaultTools"
							control={control}
							render={({ field }) => {
								const disabledNames = new Set(
									field.value ?? [],
								);
								const enabledCount = tools.filter(
									(tool) => !disabledNames.has(tool.name),
								).length;

								const updateToolEnabled = (
									name: string,
									enabled: boolean,
								) =>
									field.onChange(
										toggleDefaultTool(
											field.value ?? [],
											name,
											enabled,
										),
									);

								const disableAll = () =>
									field.onChange(
										disableAllDefaultTools(
											field.value ?? [],
											tools,
										),
									);

								return (
									<Collapsible
										open={isOpen}
										onOpenChange={setIsOpen}
									>
										<div className="flex flex-wrap items-center gap-2">
											<CollapsibleTrigger
												render={
													<Button
														type="button"
														variant="ghost"
														size="sm"
														className="w-fit"
													/>
												}
											>
												{t("builtInTools.individual")}
												<ChevronDown
													aria-hidden="true"
													className={cn(
														"transition-transform",
														isOpen && "rotate-180",
													)}
												/>
											</CollapsibleTrigger>
											<Badge variant="secondary">
												{isMasterEnabled
													? t(
															"builtInTools.enabledCount",
															{
																enabled:
																	enabledCount,
																total: tools.length,
															},
														)
													: t("builtInTools.allOff")}
											</Badge>
											{isOpen && (
												<div className="flex flex-col gap-2 sm:ms-auto sm:flex-row sm:items-center">
													{tools.length >
														SEARCH_THRESHOLD && (
														<InputGroup className="sm:w-52">
															<InputGroupInput
																aria-label={t(
																	"builtInTools.searchLabel",
																)}
																placeholder={t(
																	"builtInTools.searchPlaceholder",
																)}
																value={search}
																onChange={(e) =>
																	setSearch(
																		e.target
																			.value,
																	)
																}
															/>
															<InputGroupAddon>
																<SearchIcon />
															</InputGroupAddon>
														</InputGroup>
													)}
													{!disabled && (
														<div className="flex gap-1">
															<Button
																type="button"
																variant="outline"
																size="sm"
																disabled={
																	!isMasterEnabled
																}
																onClick={() =>
																	field.onChange(
																		[],
																	)
																}
															>
																{t(
																	"form.builtInTools.enableAll",
																)}
															</Button>
															<Button
																type="button"
																variant="outline"
																size="sm"
																disabled={
																	!isMasterEnabled
																}
																onClick={
																	disableAll
																}
															>
																{t(
																	"form.builtInTools.disableAll",
																)}
															</Button>
														</div>
													)}
												</div>
											)}
										</div>
										<CollapsibleContent className="flex flex-col gap-3 pt-3">
											{!isMasterEnabled && (
												<FieldDescription>
													{t(
														"form.builtInTools.offNote",
													)}
												</FieldDescription>
											)}

											{tools.length === 0 ? (
												<Muted className="font-normal">
													{t(
														"builtInTools.noneAvailable",
													)}
												</Muted>
											) : visibleTools.length === 0 ? (
												<Muted className="font-normal">
													{t("builtInTools.noMatch", {
														query: search.trim(),
													})}
												</Muted>
											) : (
												<ul
													className={cn(
														"grid gap-2 sm:grid-cols-2 xl:grid-cols-3",
														!isMasterEnabled &&
															"opacity-60",
													)}
												>
													{visibleTools.map(
														(tool) => {
															const inputId = `${idPrefix}-tool-${tool.name}`;
															const title =
																tool.title ??
																tool.name;
															return (
																<li
																	key={
																		tool.name
																	}
																	className="min-w-0"
																>
																	<Item
																		variant="outline"
																		size="sm"
																		className={cn(
																			"h-full flex-nowrap items-start",
																			!togglesDisabled &&
																				"cursor-pointer",
																		)}
																		render={
																			// biome-ignore lint/a11y/noLabelWithoutControl: the switch is this Item's child, which the rule cannot see through `render`
																			<label
																				htmlFor={
																					inputId
																				}
																			/>
																		}
																	>
																		<ItemMedia variant="icon">
																			<Wrench aria-hidden="true" />
																		</ItemMedia>
																		<ItemContent className="min-w-0 gap-0.5">
																			<ItemTitle className="w-full min-w-0">
																				<span
																					className="truncate"
																					title={
																						title
																					}
																				>
																					{
																						title
																					}
																				</span>
																			</ItemTitle>
																			{title !==
																				tool.name && (
																				<InlineCode className="w-fit max-w-full truncate py-0 text-xs">
																					{
																						tool.name
																					}
																				</InlineCode>
																			)}
																			{tool.description && (
																				<ItemDescription
																					className="line-clamp-2 text-xs"
																					title={
																						tool.description
																					}
																				>
																					{
																						tool.description
																					}
																				</ItemDescription>
																			)}
																		</ItemContent>
																		<Switch
																			id={
																				inputId
																			}
																			size="sm"
																			aria-label={
																				title
																			}
																			checked={
																				!disabledNames.has(
																					tool.name,
																				)
																			}
																			disabled={
																				togglesDisabled
																			}
																			onCheckedChange={(
																				next,
																			) =>
																				updateToolEnabled(
																					tool.name,
																					next ===
																						true,
																				)
																			}
																		/>
																	</Item>
																</li>
															);
														},
													)}
												</ul>
											)}
										</CollapsibleContent>
									</Collapsible>
								);
							}}
						/>
					</ImportFormSection>
				);
			}}
		/>
	);
};
