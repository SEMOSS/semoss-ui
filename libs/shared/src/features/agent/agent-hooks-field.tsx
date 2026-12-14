import { Plus, Webhook } from "lucide-react";
import { useId } from "react";
import { useTranslation } from "@semoss/i18n";
import { Button } from "@semoss/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@semoss/ui/dropdown-menu";
import { FieldDescription, FieldLabel } from "@semoss/ui/field";
import { type Control, Controller, useFieldArray } from "@semoss/ui/form";
import { Item, ItemContent, ItemDescription, ItemTitle } from "@semoss/ui/item";
import { Switch } from "@semoss/ui/switch";
import { Textarea } from "@semoss/ui/textarea";
import { Small } from "@semoss/ui/typography";
import { ImportFormEmpty, ImportFormSection } from "../import";
import type { AgentFormValues } from "./agent.types";
import { PIXEL_HOOK_EVENTS, PIXEL_HOOK_KIND } from "./agent.types";
import { createAgentHook, getAddableHookKinds } from "./agent-form-model";
import { AgentHookHeader } from "./agent-hook-header";
import { getAgentHookIcon, useAgentHookCopy } from "./use-agent-labels";

interface AgentHooksFieldProps {
	control: Control<AgentFormValues>;
	/** Locks hook additions while saving, including an open menu. */
	disabled?: boolean;
	/** Hook kinds the server recognizes (GetWorkspace's `known_hook_kinds`). */
	knownKinds: string[];
}

/**
 * Lists an agent's lifecycle hooks, with an add menu of the kinds the server knows. Each `pixel`
 * hook edits its expression and the events it runs on.
 */
export const AgentHooksField = ({
	control,
	disabled,
	knownKinds,
}: AgentHooksFieldProps) => {
	const idPrefix = useId();
	const { t } = useTranslation("agent");
	const { getLabel, getDescription } = useAgentHookCopy();
	const {
		fields: hookFields,
		append: appendHook,
		remove: removeHook,
	} = useFieldArray({ control, name: "hooks" });

	const addableKinds = getAddableHookKinds(knownKinds, hookFields);

	const addMenu = (
		<DropdownMenu>
			<DropdownMenuTrigger
				render={
					<Button
						type="button"
						variant="secondary"
						size="sm"
						disabled={disabled || addableKinds.length === 0}
					/>
				}
			>
				<Plus aria-hidden="true" />
				{t("form.hooks.add")}
			</DropdownMenuTrigger>
			<DropdownMenuContent align="start" className="w-72">
				{addableKinds.map((kind) => {
					const Icon = getAgentHookIcon(kind);
					const description = getDescription(kind);
					return (
						<DropdownMenuItem
							disabled={disabled}
							key={kind}
							className="items-start"
							onClick={() => appendHook(createAgentHook(kind))}
						>
							<Icon aria-hidden="true" className="mt-0.5" />
							<div className="flex min-w-0 flex-col">
								<span>{getLabel(kind)}</span>
								{description && (
									<span className="text-muted-foreground text-xs">
										{description}
									</span>
								)}
							</div>
						</DropdownMenuItem>
					);
				})}
			</DropdownMenuContent>
		</DropdownMenu>
	);

	return (
		<ImportFormSection
			title={t("sections.hooks.title")}
			description={t("sections.hooks.description")}
			action={hookFields.length > 0 ? addMenu : undefined}
		>
			{hookFields.length > 0 && (
				<ul className="flex flex-col gap-2">
					{hookFields.map((hookField, index) => {
						const pixelId = `${idPrefix}-pixel-${index}`;
						return (
							<Item
								key={hookField.id}
								variant="outline"
								className="flex-col items-stretch gap-3"
								render={<li />}
							>
								<AgentHookHeader
									kind={hookField.kind}
									onRemove={() => removeHook(index)}
								/>
								{hookField.kind === PIXEL_HOOK_KIND && (
									<>
										<div className="flex flex-col gap-1.5">
											<FieldLabel htmlFor={pixelId}>
												{t("form.hooks.pixelLabel")}
											</FieldLabel>
											<Controller
												name={`hooks.${index}.pixel`}
												control={control}
												render={({ field }) => (
													<Textarea
														id={pixelId}
														placeholder="MyReactor(arg='value');"
														rows={2}
														className="max-h-40 font-mono text-xs"
														{...field}
													/>
												)}
											/>
										</div>
										<Controller
											name={`hooks.${index}.events`}
											control={control}
											render={({ field }) => (
												<div className="flex flex-col gap-1.5">
													<Small>
														{t("hooks.runsOn")}
													</Small>
													<ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
														{PIXEL_HOOK_EVENTS.map(
															(event) => {
																const eventId = `${pixelId}-${event}`;
																const selected =
																	field.value ??
																	[];
																return (
																	<li
																		key={
																			event
																		}
																		className="min-w-0"
																	>
																		<Item
																			variant="outline"
																			size="sm"
																			className="h-full cursor-pointer flex-nowrap items-start"
																			render={
																				// biome-ignore lint/a11y/noLabelWithoutControl: the switch is this Item's child, which the rule cannot see through `render`
																				<label
																					htmlFor={
																						eventId
																					}
																				/>
																			}
																		>
																			<ItemContent className="min-w-0 gap-0.5">
																				<ItemTitle className="w-full min-w-0 font-mono text-xs">
																					<span className="truncate">
																						{
																							event
																						}
																					</span>
																				</ItemTitle>
																				<ItemDescription>
																					{t(
																						`hooks.events.${event}`,
																					)}
																				</ItemDescription>
																			</ItemContent>
																			<Switch
																				id={
																					eventId
																				}
																				size="sm"
																				checked={selected.includes(
																					event,
																				)}
																				onCheckedChange={(
																					on,
																				) =>
																					field.onChange(
																						on
																							? PIXEL_HOOK_EVENTS.filter(
																									(
																										e,
																									) =>
																										e ===
																											event ||
																										selected.includes(
																											e,
																										),
																								)
																							: selected.filter(
																									(
																										e,
																									) =>
																										e !==
																										event,
																								),
																					)
																				}
																			/>
																		</Item>
																	</li>
																);
															},
														)}
													</ul>
													<FieldDescription>
														{t(
															"form.hooks.eventsHelp",
														)}
													</FieldDescription>
												</div>
											)}
										/>
									</>
								)}
							</Item>
						);
					})}
				</ul>
			)}
			{hookFields.length === 0 && (
				<ImportFormEmpty
					icon={<Webhook />}
					title={t("empty.hooks")}
					description={t("emptyHint.hooks")}
					action={addMenu}
				/>
			)}
		</ImportFormSection>
	);
};
