import { XIcon } from "lucide-react";
import { useId } from "react";
import { useTranslation } from "@semoss/i18n";
import { usePixel } from "@semoss/sdk/react";
import { Button } from "@semoss/ui/button";
import { Field, FieldDescription, FieldLabel } from "@semoss/ui/field";
import { type Control, Controller } from "@semoss/ui/form";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { EngineSubtypeIcon } from "../../components/engine-subtype-icon";
import type { Engine } from "../../types";
import { EngineSelect } from "../engine/engine-select";
import type { AgentFormValues } from "./agent.types";
import { resolveModelLabel } from "./agent-form-model";

const MODEL_META_FILTERS = [{ tag: "text-generation" }];

interface AgentModelFieldProps {
	/** React Hook Form control for the shared agent form. */
	control: Control<AgentFormValues>;
	/** Locks the picker and closes its portal while saving. */
	disabled?: boolean;
}

/**
 * The agent's default model: a searchable model picker showing each model's
 * icon, name and id, with a reset back to the room's model.
 */
export const AgentModelField = ({
	control,
	disabled,
}: AgentModelFieldProps) => {
	const { t } = useTranslation("agent");
	const modelId = useId();
	// Resolves the saved model id to its name and icon. The picker loads its
	// own paginated list when opened.
	const models = usePixel<Engine[]>(
		`META | MyEngines(metaKeys=[], metaFilters=${JSON.stringify(MODEL_META_FILTERS)}, engineTypes=["MODEL"]);`,
	);

	return (
		<Controller
			name="modelId"
			control={control}
			render={({ field }) => {
				const selected = field.value
					? (models.data ?? []).find(
							(m) => m.engine_id === field.value,
						)
					: undefined;
				const selectedName = resolveModelLabel({
					modelId: field.value,
					model: selected,
					isLoading: models.status === "LOADING",
					loadingLabel: t("about.loading"),
				});
				const selectedIcon = selected ? (
					<EngineSubtypeIcon
						engineType={selected.engine_type}
						engineSubtype={selected.engine_subtype}
						alt=""
						className="size-5 shrink-0 object-contain"
					/>
				) : undefined;

				return (
					<Field>
						<FieldLabel htmlFor={modelId}>
							{t("about.defaultModel")}
						</FieldLabel>
						<div className="flex min-w-0 items-center gap-2">
							<EngineSelect
								id={modelId}
								disabled={disabled}
								className="flex-1"
								name={selectedName || t("form.useRoomModel")}
								value={field.value}
								engineTypes={["MODEL"]}
								metaFilters={MODEL_META_FILTERS}
								showEngineId
								triggerIcon={selectedIcon}
								onChange={(model) => {
									if (!disabled)
										field.onChange(model.engine_id);
								}}
								noneOption={{
									label: t("form.useRoomModel"),
									onSelect: () => field.onChange(""),
								}}
								popoverContentProps={{ align: "start" }}
							/>
							{field.value && (
								<Tooltip>
									<TooltipTrigger
										render={
											<Button
												type="button"
												variant="ghost"
												size="icon"
												disabled={disabled}
												aria-label={t(
													"form.useRoomModel",
												)}
												onClick={() =>
													field.onChange("")
												}
											/>
										}
									>
										<XIcon aria-hidden="true" />
									</TooltipTrigger>
									<TooltipContent>
										{t("form.useRoomModel")}
									</TooltipContent>
								</Tooltip>
							)}
						</div>
						<FieldDescription>
							{t("form.modelHelp")}
						</FieldDescription>
					</Field>
				);
			}}
		/>
	);
};
