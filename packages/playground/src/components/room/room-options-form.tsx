import { PlusIcon } from "lucide-react";
import { observer } from "mobx-react-lite";
import { type ReactNode, useId, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import {
	EngineSelect,
	EngineSubtypeIcon,
	ImportSection,
	ProjectSelect,
} from "@semoss/shared";
import { Button } from "@semoss/ui/button";
import { Field, FieldDescription, FieldLabel } from "@semoss/ui/field";
import { Form, FormField, useForm, z, zodResolver } from "@semoss/ui/form";
import { Slider } from "@semoss/ui/slider";
import { Textarea } from "@semoss/ui/textarea";
import { H2 } from "@semoss/ui/typography";
import { MCPOverlay } from "@/components/mcp/mcp-overlay";
import { RoomToolsDefaultSection } from "@/features/chat-tools/components/room-tools-default-section";
import { RoomToolsToolboxesSection } from "@/features/chat-tools/components/room-tools-toolboxes-section";
import { offersDefaultAgent } from "@/features/conversation/agent-mode-choice";
import { RoomSelectedResources } from "@/features/conversation/room-selected-resources";
import { useRoot } from "@/hooks/use-root";
import type { RoomStore } from "@/stores/room/room.store";
import { isRemovableToolbox, splitMcpByType } from "@/utility/mcp-utils";
import { useRoomAgentChoice } from "./use-room-agent-choice";

const instructionsSchema = z.object({ instructions: z.string() });

type InstructionsValues = z.infer<typeof instructionsSchema>;

/** Props for {@link RoomOptionsForm}. */
interface RoomOptionsFormProps {
	/** The model the room answers with. */
	model: RoomStore["model"];
	/** Told when the user picks another model. */
	onModelChange: (model: RoomStore["model"]) => void;
	/** The room's options: instructions, knowledge, toolboxes, and tools. */
	options: RoomStore["options"];
	/** Told of each change to the options, with only the changed ones. */
	onOptionsChange: (options: Partial<RoomStore["options"]>) => void;
	/** Whether the user can pick the room's agent. */
	agentEditable?: boolean;
	/** Lock every edit while the current turn is in progress. */
	disabled?: boolean;
	/** Agent runs supply their own tools instead of the chat's default tools. */
	isAgentMode?: boolean;
	/**
	 * Settings' Connectors section, the room's own toolbox, listed under
	 * Tools; left out for a new room, whose toolbox is not settled yet.
	 */
	connectorsSection?: ReactNode;
	/**
	 * Offers Default Agent beside No Agent in the agent picker, and is called
	 * with whether Default Agent is picked.
	 */
	onDefaultAgentChange?: (isDefaultAgent: boolean) => void;
}

/**
 * A room's settings: its agent, model, instructions, knowledge, every tool the
 * assistant has. Changes apply as they are made.
 */
export const RoomOptionsForm = observer(
	({
		model,
		onModelChange,
		options,
		onOptionsChange,
		agentEditable = false,
		disabled = false,
		isAgentMode = false,
		connectorsSection,
		onDefaultAgentChange,
	}: RoomOptionsFormProps) => {
		const { t } = useTranslation(["room", "common", "chatTools", "agent"]);
		const { root } = useRoot();
		const id = useId();
		const form = useForm<InstructionsValues>({
			values: { instructions: options.instructions },
			resolver: zodResolver(instructionsSchema),
		});
		const [overlay, setOverlay] = useState<{
			type: "KNOWLEDGE" | "TOOLBOX";
			isOpen: boolean;
		}>({ type: "KNOWLEDGE", isOpen: false });
		const { knowledge, toolbox: toolboxes } = splitMcpByType(options.mcp);
		// the room's own toolbox shows under Connectors, so only the agent's
		// toolboxes and the ones the user added are listed here
		const agentToolboxes = toolboxes.filter((item) => item.fromWorkspace);
		const addedToolboxes = toolboxes.filter(isRemovableToolbox);
		const handleRemove = (item: (typeof options.mcp)[number]): void => {
			if (!disabled) {
				onOptionsChange({
					mcp: options.mcp.filter(
						(selected) => selected.id !== item.id,
					),
				});
			}
		};
		const { choose: chooseAgent } = useRoomAgentChoice({
			options,
			onOptionsChange,
			onDefaultAgentChange,
		});
		// Default Agent stands beside No Agent where the room can run without a
		// saved agent
		const offersDefault =
			onDefaultAgentChange !== undefined &&
			offersDefaultAgent(root.theme.chat.agentMode);
		const isDefaultAgent = isAgentMode && !options.workspace;
		// an external agent has its own model, instructions, knowledge and tools
		const isExternalAgent = options.workspace?.external_agent === true;
		// an agent run with none picked uses the default agent
		const agentName = options.workspace
			? options.workspace.name || options.workspace.workspace_id
			: isDefaultAgent
				? t("room:modes.defaultAgent")
				: "";
		const handleSubmit = (values: InstructionsValues): void => {
			if (!disabled) onOptionsChange(values);
		};
		return (
			<Form
				form={form}
				onSubmit={handleSubmit}
				className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 sm:p-6"
			>
				<div className="space-y-2">
					<H2>{t("room:workspacePlaces.settings")}</H2>
					<FieldDescription>
						{t("room:settings.description")}
					</FieldDescription>
				</div>
				<fieldset
					disabled={disabled}
					className="flex min-w-0 flex-col gap-6"
				>
					{(agentEditable || options.workspace || isAgentMode) && (
						<Field>
							<FieldLabel htmlFor={`${id}-agent`}>
								{t("room:form.agentLabel")}
							</FieldLabel>
							<ProjectSelect
								id={`${id}-agent`}
								name={agentName}
								value={options.workspace?.workspace_id ?? ""}
								projectTypes={["WORKSPACE"]}
								showProjectImage
								disabled={disabled || !agentEditable}
								popoverContentProps={{ align: "start" }}
								noneOption={{
									label: t("room:modes.noAgent"),
									selected:
										!options.workspace && !isDefaultAgent,
									onSelect: () => chooseAgent(null),
								}}
								extraOptions={
									offersDefault
										? [
												{
													label: t(
														"room:modes.defaultAgent",
													),
													selected: isDefaultAgent,
													onSelect: () =>
														chooseAgent(null, true),
												},
											]
										: undefined
								}
								onChange={(project) =>
									chooseAgent({
										workspace_id: project.project_id,
										name:
											project.project_display_name ||
											project.project_name,
										external_agent:
											project.external_agent === "true" ||
											undefined,
									})
								}
							/>
							{isExternalAgent && (
								<FieldDescription>
									{t("agent:external.ownTools")}
								</FieldDescription>
							)}
						</Field>
					)}
					{root.theme.featureFlags.enableModelSelect &&
						!isExternalAgent && (
							<Field>
								<FieldLabel htmlFor={`${id}-model`}>
									{t("room:form.modelLabel")}
								</FieldLabel>
								<EngineSelect
									name={
										model?.engine_display_name ||
										model?.engine_name ||
										""
									}
									value={model?.engine_id || ""}
									engineTypes={["MODEL"]}
									metaFilters={[{ tag: "text-generation" }]}
									onChange={onModelChange}
									popoverContentProps={{ align: "start" }}
									id={`${id}-model`}
									disabled={disabled}
									triggerIcon={
										model ? (
											<EngineSubtypeIcon
												engineType={model.engine_type}
												engineSubtype={
													model.engine_subtype
												}
												alt=""
												className="size-5 shrink-0 object-contain"
											/>
										) : undefined
									}
								/>
							</Field>
						)}
					{!isExternalAgent && (
						<>
							<FormField
								control={form.control}
								name="instructions"
								render={({ field }) => (
									<Field>
										<FieldLabel
											htmlFor={`${id}-instructions`}
										>
											{t("room:form.instructionsLabel")}
										</FieldLabel>
										<Textarea
											{...field}
											id={`${id}-instructions`}
											placeholder={t(
												"common:placeholders.updateInstructions",
											)}
											rows={3}
											className="field-sizing-fixed min-h-24 resize-y"
											onChange={(event) => {
												field.onChange(event);
												if (!disabled)
													onOptionsChange({
														instructions:
															event.target.value,
													});
											}}
										/>
									</Field>
								)}
							/>
							<RoomSelectedResources
								items={knowledge}
								disabled={disabled}
								onAdd={() =>
									setOverlay({
										type: "KNOWLEDGE",
										isOpen: true,
									})
								}
								onRemove={handleRemove}
							/>
							{root.theme.featureFlags.enableTemperature && (
								<Field>
									<FieldLabel htmlFor={`${id}-temperature`}>
										{t("room:form.temperatureLabel")} (
										{(options.temperature ?? 0).toFixed(2)})
									</FieldLabel>
									<Slider
										id={`${id}-temperature`}
										aria-label={t(
											"room:form.temperatureLabel",
										)}
										min={0}
										max={1}
										step={0.01}
										value={[options.temperature ?? 0]}
										disabled={disabled}
										onValueChange={(value) => {
											if (!disabled)
												onOptionsChange({
													temperature: value[0],
												});
										}}
									/>
								</Field>
							)}
						</>
					)}
				</fieldset>
				{/* outside the fieldset, so its sections still open and explain
				    themselves while a response runs; its edits lock on their own */}
				{!isExternalAgent && (
					<ImportSection
						title={t("room:settings.toolsTitle")}
						description={t(
							disabled
								? "room:studio.toolsLocked"
								: "room:settings.toolsDescription",
						)}
						action={
							<Button
								type="button"
								variant="secondary"
								size="sm"
								disabled={disabled}
								onClick={() =>
									setOverlay({
										type: "TOOLBOX",
										isOpen: true,
									})
								}
							>
								<PlusIcon aria-hidden="true" />
								{t("room:menuToolbox.addToolbox")}
							</Button>
						}
					>
						<RoomToolsDefaultSection
							defaultTools={options.defaultTools}
							disabled={disabled}
							isAgentMode={isAgentMode}
							onChange={(defaultTools) =>
								onOptionsChange({ defaultTools })
							}
						/>
						{connectorsSection}
						<RoomToolsToolboxesSection
							variant="agent"
							toolboxes={agentToolboxes}
						/>
						<RoomToolsToolboxesSection
							variant="added"
							toolboxes={addedToolboxes}
							disabled={disabled}
							onRemove={handleRemove}
						/>
					</ImportSection>
				)}
				<MCPOverlay
					open={overlay.isOpen}
					disabled={disabled}
					defaultTab={overlay.type}
					values={options.mcp}
					workspace={options.workspace ?? null}
					onClose={(next) => {
						if (next && !disabled)
							onOptionsChange({ mcp: next.mcp });
						setOverlay((current) => ({
							...current,
							isOpen: false,
						}));
					}}
				/>
			</Form>
		);
	},
);
