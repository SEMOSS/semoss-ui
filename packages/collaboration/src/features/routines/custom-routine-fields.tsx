import { BookOpen, FileText, Globe, Sparkles, Wrench } from "lucide-react";
import { type ReactNode, useId } from "react";
import { useTranslation } from "@semoss/i18n";
import { type MCPConfig, splitMcpByType } from "@semoss/shared";
import {
	Field,
	FieldContent,
	FieldDescription,
	FieldError,
	FieldGroup,
	FieldLabel,
	FieldLegend,
	FieldSet,
	FieldTitle,
} from "@semoss/ui/field";
import {
	FormField,
	FormInput,
	FormTextarea,
	useFormContext,
} from "@semoss/ui/form";
import { Label } from "@semoss/ui/label";
import { RadioGroup, RadioGroupItem } from "@semoss/ui/radio-group";
import { Switch } from "@semoss/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@semoss/ui/toggle-group";
import { H3, P } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import { CapabilityPicker } from "@/features/agents/components/capability-picker";
import { CapabilitySection } from "@/features/agents/components/capability-section";
import { useOptionalCollaborationSession } from "@/features/collaboration/state/collaboration-session.context";
import {
	type CatalogSkill,
	CUSTOM_ROUTINE_DELIVERIES,
	type CustomRoutineSettings,
	DELIVERY_LABELS,
	IS_ROUTINE_KNOWLEDGE_ENABLED,
	MAX_ROUTINE_TOOLS,
} from "./custom-routine-schema";
import { ROUTINE_DAY_NAMES, ROUTINE_DAYS } from "./routine-schema";
import { RoutineTimeFields } from "./routine-time-fields";

const WEB_SEARCH_MCP = {
	id: "web-search",
	name: "Web Search MCP",
	type: "PROJECT",
} as const;

const CAPABILITY_ICON =
	"bg-muted text-muted-foreground flex size-9 shrink-0 items-center justify-center rounded-lg";

/** What each delivery means, under its choice. */
const DELIVERY_DETAILS = {
	email: "In your inbox, with any files it makes attached.",
	teams: "A message in your own Teams chat. Text only.",
	brief: "A section of your daily brief, under this routine's name. Text only.",
	none: "Only here, under Latest result.",
} as const;

// a chosen day must read as chosen at a glance; the outline toggle's pale accent fill barely shows on a card
const CHOSEN_DAY =
	"data-pressed:border-primary data-pressed:bg-primary data-pressed:text-primary-foreground data-pressed:hover:bg-primary/90 data-pressed:hover:text-primary-foreground";

interface CustomRoutineFieldsProps {
	/** The owner's skill catalog; the routine can load any of them. */
	skills: CatalogSkill[];
	/**
	 * The routine's reference documents, or null while they are not shown. Leave it out for a routine that is not saved
	 * yet, which has none.
	 */
	files?: ReactNode;
}

/** A routine's setup as four questions: what it does, when it runs, where the result goes, and what it can use. */
export function CustomRoutineFields({
	skills,
	files,
}: CustomRoutineFieldsProps) {
	const id = useId();
	const { t } = useTranslation("mcp");
	const isWebSearchAvailable =
		useOptionalCollaborationSession()?.state.settings.webSearchEnabled ===
		true;
	const form = useFormContext<CustomRoutineSettings>();
	// a section of the daily brief runs when the brief does; its saved days and time stay but are not used
	const isBriefSection = form.watch("delivery") === "brief";
	// The standalone switch and the tool pickers share one saved list and limit.
	const tools = form.watch("tools");
	const otherTools = tools.filter((tool) => tool.id !== WEB_SEARCH_MCP.id);
	const hasWebSearch =
		isWebSearchAvailable &&
		tools.some((tool) => tool.id === WEB_SEARCH_MCP.id);
	const isFull =
		otherTools.length + Number(hasWebSearch) >= MAX_ROUTINE_TOOLS;
	const skillNames = new Map(skills.map((skill) => [skill.id, skill.name]));
	const skillOptions = {
		options: skills.map((skill) => ({
			name: skill.name,
			value: skill.id,
			detail: skill.description,
		})),
		isLoading: false,
		error: null,
	};
	return (
		<div className="flex max-w-3xl min-w-0 flex-col gap-10">
			<FieldSet className="min-w-0">
				<FieldLegend>What should it do?</FieldLegend>
				<FieldGroup className="min-w-0">
					<FormInput name="name" label="Name (required)" required />
					<FormTextarea
						name="prompt"
						label="Task (required)"
						description="Write it the way you would ask your Digital Twin, such as: summarize what my clients asked for since yesterday, grouped by client."
						rows={5}
					/>
				</FieldGroup>
			</FieldSet>
			<FieldSet className="min-w-0">
				<FieldLegend>When should it run?</FieldLegend>
				{isBriefSection ? (
					<FieldDescription>
						With your daily brief. The brief starts this routine on
						every run and prints its result as a section, so it has
						no schedule of its own.
					</FieldDescription>
				) : (
					<FieldGroup className="min-w-0">
						<FormField
							control={form.control}
							name="days"
							render={({ field, fieldState }) => (
								<Field data-invalid={Boolean(fieldState.error)}>
									<FieldLabel id={`${id}-days-label`}>
										Days (required)
									</FieldLabel>
									<ToggleGroup
										multiple
										variant="outline"
										spacing={1}
										className="flex-wrap"
										value={field.value}
										onValueChange={(days) =>
											field.onChange(days)
										}
										onBlur={field.onBlur}
										aria-labelledby={`${id}-days-label`}
										aria-invalid={Boolean(fieldState.error)}
									>
										{ROUTINE_DAYS.map((day) => (
											<ToggleGroupItem
												key={day}
												value={day}
												aria-label={
													ROUTINE_DAY_NAMES[day]
												}
												className={cn(
													"min-h-11 min-w-11",
													CHOSEN_DAY,
												)}
											>
												{ROUTINE_DAY_NAMES[day].slice(
													0,
													3,
												)}
											</ToggleGroupItem>
										))}
									</ToggleGroup>
									{fieldState.error && (
										<FieldError>
											{fieldState.error.message}
										</FieldError>
									)}
								</Field>
							)}
						/>
						<RoutineTimeFields />
					</FieldGroup>
				)}
			</FieldSet>
			<FieldSet className="min-w-0">
				<FieldLegend id={`${id}-delivery`}>
					Where should the result go?
				</FieldLegend>
				<FormField
					control={form.control}
					name="delivery"
					render={({ field }) => (
						<RadioGroup
							aria-labelledby={`${id}-delivery`}
							name={field.name}
							value={field.value}
							onValueChange={(days) => field.onChange(days)}
							className="grid gap-3 md:grid-cols-2"
						>
							{CUSTOM_ROUTINE_DELIVERIES.map((delivery) => (
								<FieldLabel
									key={delivery}
									htmlFor={`${id}-delivery-${delivery}`}
								>
									<Field orientation="horizontal">
										<RadioGroupItem
											value={delivery}
											id={`${id}-delivery-${delivery}`}
										/>
										<FieldContent>
											<FieldTitle>
												{DELIVERY_LABELS[delivery]}
											</FieldTitle>
											<FieldDescription>
												{DELIVERY_DETAILS[delivery]}
											</FieldDescription>
										</FieldContent>
									</Field>
								</FieldLabel>
							))}
						</RadioGroup>
					)}
				/>
			</FieldSet>
			{isWebSearchAvailable && (
				<Label
					htmlFor={`${id}-web-search`}
					className="min-h-11 w-fit max-w-full gap-3 text-base leading-snug"
				>
					<span className={CAPABILITY_ICON}>
						<Globe className="size-4" aria-hidden="true" />
					</span>
					{t("selector.enableWebSearch")}
					<Switch
						id={`${id}-web-search`}
						checked={hasWebSearch}
						disabled={isFull && !hasWebSearch}
						onCheckedChange={(checked) =>
							form.setValue(
								"tools",
								checked
									? [...otherTools, WEB_SEARCH_MCP]
									: otherTools,
								{ shouldDirty: true, shouldTouch: true },
							)
						}
					/>
				</Label>
			)}
			<FieldSet className="min-w-0">
				<FieldLegend>What can it use?</FieldLegend>
				<FieldDescription>
					Skills shape how it works, tools reach your other systems,
					and files give it reference material. All are optional.
				</FieldDescription>
				<div className="flex min-w-0 flex-col gap-6">
					<FormField
						control={form.control}
						name="skills"
						render={({ field }) => {
							// a skill the owner lost access to keeps a row, so they can remove it
							const attached = field.value.map((skillId) => ({
								id: skillId,
								name:
									skillNames.get(skillId) ??
									"A skill you can no longer use",
								type: "PROJECT" as const,
							}));
							return (
								<CapabilitySection
									title="Skills"
									description="Instructions from your skill catalog that the routine follows, such as the layout of its result."
									emptyText="No skills added."
									icon={Sparkles}
									items={attached}
									onRemove={(skillId) =>
										field.onChange(
											field.value.filter(
												(value) => value !== skillId,
											),
										)
									}
								>
									<CapabilityPicker
										kind="SKILL"
										values={attached}
										onChange={(values) =>
											field.onChange(
												values.map((value) => value.id),
											)
										}
										skills={skillOptions}
									/>
								</CapabilitySection>
							);
						}}
					/>
					<FormField
						control={form.control}
						name="tools"
						render={({ field }) => {
							const { knowledge, toolbox } =
								splitMcpByType(otherTools);
							// only these fields are saved; a catalog row carries more
							const save = (values: MCPConfig[]) => {
								const selected = values.map(
									({ id, name, type }) => ({
										id,
										name,
										type,
									}),
								);
								if (hasWebSearch) selected.push(WEB_SEARCH_MCP);
								field.onChange(selected);
							};
							const remove = (toolId: string) =>
								save(
									otherTools.filter(
										(tool) => tool.id !== toolId,
									),
								);
							const limit = isFull
								? `A routine can use up to ${MAX_ROUTINE_TOOLS} tools and knowledge bases. Remove one to add another.`
								: null;
							return (
								<>
									{IS_ROUTINE_KNOWLEDGE_ENABLED && (
										<CapabilitySection
											title="Knowledge"
											description={
												limit ??
												"Knowledge bases the routine can search, such as your team's policy documents."
											}
											emptyText="No knowledge added."
											icon={BookOpen}
											items={knowledge}
											onRemove={remove}
										>
											<CapabilityPicker
												kind="KNOWLEDGE"
												values={knowledge}
												disabled={isFull}
												onChange={(values) =>
													save([
														...toolbox,
														...values,
													])
												}
											/>
										</CapabilitySection>
									)}
									<CapabilitySection
										title="Tools"
										description={
											limit ??
											"Toolboxes the routine can use, such as a database. A tool that asks for your approval does not run in a routine."
										}
										emptyText={
											hasWebSearch
												? t("selector.noOtherTools")
												: "No tools added."
										}
										icon={Wrench}
										items={toolbox}
										onRemove={remove}
									>
										<CapabilityPicker
											kind="TOOLBOX"
											excludedIds={[WEB_SEARCH_MCP.id]}
											values={toolbox}
											disabled={isFull}
											onChange={(values) =>
												save([...values, ...knowledge])
											}
										/>
									</CapabilitySection>
								</>
							);
						}}
					/>
					<section
						aria-labelledby={`${id}-files`}
						className="flex min-w-0 flex-col gap-3"
					>
						<div className="flex items-start gap-3">
							<div className={CAPABILITY_ICON}>
								<FileText
									className="size-4"
									aria-hidden="true"
								/>
							</div>
							<div className="min-w-0 flex-1">
								<H3
									id={`${id}-files`}
									className="text-base font-medium"
								>
									Files
								</H3>
								<P className="text-muted-foreground mt-1 text-sm">
									Reference files the routine reads on every
									run, such as a template or a policy. Only
									you see them.
									{files === undefined &&
										" You can add them once the routine is created."}
								</P>
							</div>
						</div>
						{files}
					</section>
				</div>
			</FieldSet>
		</div>
	);
}
