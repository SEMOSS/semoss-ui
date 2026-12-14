import { MessageSquareText } from "lucide-react";
import { Fragment, useMemo } from "react";
import { useTranslation } from "@semoss/i18n";
import { usePixel } from "@semoss/sdk/react";
import { Badge } from "@semoss/ui/badge";
import { FieldDescription, FieldLegend, FieldSet } from "@semoss/ui/field";
import { Separator } from "@semoss/ui/separator";
import { Muted } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import { EngineSubtypeIcon } from "../../components/engine-subtype-icon";
import type { Engine, Project } from "../../types";
import { ImportFormSection } from "../import";
import { getMcpTypeIcon } from "../mcp/mcp-utils";
import {
	type AgentLinks,
	type AgentWorkspace,
	getAgentMcpName,
	PIXEL_HOOK_KIND,
} from "./agent.types";
import { AgentBuiltinToolsView } from "./agent-builtin-tools-view";
import { AGENT_LIMIT_TILE_CLASS_NAME } from "./agent-execution-limits-fields";
import {
	AGENT_DELEGATION_LIMITS,
	AGENT_RUN_BUDGET_LIMITS,
	type AgentLimitConfig,
	getAgentLimitValues,
} from "./agent-form-model";
import { AgentHookHeader } from "./agent-hook-header";
import { AgentReadOnlyValue } from "./agent-read-only-value";
import { AgentResourceList } from "./agent-resource-list";
import { useAgentLimitFormat } from "./use-agent-labels";

/** Props for the `AgentDefinition` component. */
export interface AgentDefinitionProps extends AgentLinks {
	/** The agent's `GetWorkspace` response. */
	workspace: AgentWorkspace;
	/** Extra classes for the root. */
	className?: string;
}

/**
 * Read-only view of an agent's full definition: about, model, built-in
 * tools, attached resources, subagents, execution limits and hooks. Hosts
 * pass the `GetWorkspace` response and their own link builders.
 */
export const AgentDefinition = ({
	workspace,
	getMcpUrl,
	getSkillUrl,
	getPromptUrl,
	getAgentUrl,
	className,
}: AgentDefinitionProps) => {
	const { t } = useTranslation("agent");
	const { formatValue } = useAgentLimitFormat();
	const config = workspace.config_json ?? {};
	const modelId = config.model_id ?? "";
	const subagentIds = (config.subagents ?? [])
		.map((s) => s.workspaceId)
		.filter(Boolean);

	// Names for the ids GetWorkspace only returns as ids. Skipped when there
	// is nothing to resolve.
	const models = usePixel<Engine[]>(
		modelId ? `META | MyEngines(metaKeys=[], engineTypes=["MODEL"]);` : "",
	);
	const agents = usePixel<Project[]>(
		subagentIds.length
			? `META | MyProjects(metaKeys=["description"], projectType=["WORKSPACE"]);`
			: "",
	);
	const agentsById = useMemo(
		() => new Map((agents.data ?? []).map((p) => [p.project_id, p])),
		[agents.data],
	);
	const model = (models.data ?? []).find((m) => m.engine_id === modelId);

	const mcps = workspace.mcp ?? [];
	const knowledge = mcps.filter((m) => m.type === "VECTOR");
	const toolboxes = mcps.filter((m) => m.type !== "VECTOR");
	const limitValues = getAgentLimitValues(workspace);
	const hooks = config.hooks ?? [];

	const renderLimit = (limit: AgentLimitConfig) => (
		<div key={limit.name} className={AGENT_LIMIT_TILE_CLASS_NAME}>
			<AgentReadOnlyValue
				label={t(`limits.${limit.name}.label`)}
				description={t(`limits.${limit.name}.description`)}
			>
				<span className="text-base font-semibold">
					{formatValue(limitValues[limit.name], limit)}
				</span>
			</AgentReadOnlyValue>
		</div>
	);

	const sections = [
		<ImportFormSection
			key="about"
			title={t("sections.about.title")}
			description={t("sections.about.description")}
		>
			<AgentReadOnlyValue
				label={t("about.description")}
				emptyLabel={t("about.noDescription")}
			>
				{workspace.description}
			</AgentReadOnlyValue>
			<AgentReadOnlyValue
				label={t("about.instructions")}
				emptyLabel={t("about.noInstructions")}
				multiline
			>
				{workspace.system_prompt}
			</AgentReadOnlyValue>
			<AgentReadOnlyValue
				label={t("about.greeting")}
				emptyLabel={t("about.greetingOff")}
				multiline
				description={
					config.greeting_enabled && config.greeting
						? t("about.greetingHelp")
						: undefined
				}
			>
				{config.greeting_enabled ? config.greeting : null}
			</AgentReadOnlyValue>
			<AgentReadOnlyValue label={t("about.defaultModel")}>
				{modelId ? (
					<div className="flex min-w-0 items-center gap-2">
						{model && (
							<EngineSubtypeIcon
								engineType={model.engine_type}
								engineSubtype={model.engine_subtype}
								alt=""
								className="size-5 shrink-0 object-contain"
							/>
						)}
						<span className="truncate">
							{model
								? model.engine_display_name || model.engine_name
								: models.status === "LOADING"
									? t("about.loading")
									: modelId}
						</span>
						<Muted
							className="truncate text-xs font-normal"
							title={modelId}
						>
							{modelId}
						</Muted>
					</div>
				) : (
					t("about.roomModel")
				)}
			</AgentReadOnlyValue>
		</ImportFormSection>,
		<ImportFormSection
			key="builtInTools"
			title={t("sections.builtInTools.title")}
			description={t("sections.builtInTools.description")}
		>
			<AgentBuiltinToolsView
				tools={workspace.default_tools ?? []}
				enabled={config.use_default_agent_tools ?? true}
				disabledToolNames={
					config.tool_policy?.default_tools?.disabled ?? []
				}
			/>
		</ImportFormSection>,
		<ImportFormSection
			key="knowledge"
			title={t("sections.knowledge.title")}
			description={t("sections.knowledge.description")}
		>
			<AgentResourceList
				emptyLabel={t("empty.knowledge")}
				items={knowledge.map((m) => ({
					id: m.id,
					projectId: m.type === "PROJECT" ? m.id : undefined,
					title: getAgentMcpName(m),
					description: m.description,
					icon: getMcpTypeIcon(m.type),
					href: getMcpUrl?.(m),
				}))}
			/>
		</ImportFormSection>,
		<ImportFormSection
			key="toolboxes"
			title={t("sections.toolboxes.title")}
			description={t("sections.toolboxes.description")}
		>
			<AgentResourceList
				emptyLabel={t("empty.toolboxes")}
				items={toolboxes.map((m) => ({
					id: m.id,
					projectId: m.type === "PROJECT" ? m.id : undefined,
					title: getAgentMcpName(m),
					description: m.description || t(`mcpType.${m.type}`),
					icon:
						m.type === "PROJECT"
							? undefined
							: getMcpTypeIcon(m.type),
					href: getMcpUrl?.(m),
				}))}
			/>
		</ImportFormSection>,
		<ImportFormSection
			key="skills"
			title={t("sections.skills.title")}
			description={t("sections.skills.description")}
		>
			<AgentResourceList
				emptyLabel={t("empty.skills")}
				items={(workspace.skills ?? []).map((s) => ({
					id: s.id,
					projectId: s.id,
					title: s.name,
					description: s.description,
					href: getSkillUrl?.(s.id),
				}))}
			/>
		</ImportFormSection>,
		<ImportFormSection
			key="prompts"
			title={t("sections.prompts.title")}
			description={t("sections.prompts.description")}
		>
			<AgentResourceList
				emptyLabel={t("empty.prompts")}
				items={(workspace.prompts ?? []).map((p) => ({
					id: p.id,
					title: p.name || p.id,
					icon: MessageSquareText,
					href: getPromptUrl?.(p.id),
				}))}
			/>
		</ImportFormSection>,
		<ImportFormSection
			key="subagents"
			title={t("sections.subagents.title")}
			description={t("sections.subagents.description")}
		>
			<AgentResourceList
				emptyLabel={t("empty.subagents")}
				items={subagentIds.map((id) => {
					const agent = agentsById.get(id);
					return {
						id,
						projectId: agent ? id : undefined,
						title: agent
							? agent.project_display_name || agent.project_name
							: agents.status === "LOADING"
								? t("about.loading")
								: t("resource.unavailableAgent"),
						description: agent ? agent.description : id,
						href: agent ? getAgentUrl?.(id) : undefined,
					};
				})}
			/>
		</ImportFormSection>,
		<ImportFormSection
			key="executionLimits"
			title={t("sections.executionLimits.title")}
			description={t("sections.executionLimits.description")}
		>
			<div className="flex flex-col gap-6">
				<FieldSet className="gap-4">
					<div>
						<FieldLegend variant="label" className="mb-1">
							{t("limits.runBudget.title")}
						</FieldLegend>
						<FieldDescription>
							{t("limits.runBudget.description")}
						</FieldDescription>
					</div>
					<div className="grid gap-4 md:grid-cols-3">
						{AGENT_RUN_BUDGET_LIMITS.map(renderLimit)}
					</div>
				</FieldSet>
				<FieldSet className="gap-4">
					<div>
						<FieldLegend variant="label" className="mb-1">
							{t("limits.delegation.title")}
						</FieldLegend>
						<FieldDescription>
							{t("limits.delegation.description")}
						</FieldDescription>
					</div>
					<div className="grid gap-4 md:grid-cols-3">
						{AGENT_DELEGATION_LIMITS.map(renderLimit)}
					</div>
				</FieldSet>
			</div>
		</ImportFormSection>,
		<ImportFormSection
			key="hooks"
			title={t("sections.hooks.title")}
			description={t("sections.hooks.description")}
		>
			{hooks.length === 0 ? (
				<Muted className="font-normal">{t("empty.hooks")}</Muted>
			) : (
				<ul className="flex flex-col gap-2">
					{hooks.map((hook, index) => (
						<li
							// Hooks have no id; order is stable for a read-only view
							// biome-ignore lint/suspicious/noArrayIndexKey: see above
							key={index}
							className="border-border bg-card flex flex-col gap-3 rounded-md border p-4"
						>
							<AgentHookHeader kind={hook.kind} />
							{hook.kind === PIXEL_HOOK_KIND && (
								<>
									<pre className="bg-muted max-h-40 overflow-auto rounded-md px-3 py-2 font-mono text-xs break-all whitespace-pre-wrap">
										{hook.pixel || t("hooks.noPixel")}
									</pre>
									<div className="flex flex-wrap items-center gap-1.5">
										<Muted className="text-xs font-normal">
											{t("hooks.runsOn")}
										</Muted>
										{hook.events?.length ? (
											hook.events.map((event) => (
												<Badge
													key={event}
													variant="outline"
													className="font-mono"
												>
													{event}
												</Badge>
											))
										) : (
											<Badge variant="outline">
												{t("hooks.everyEvent")}
											</Badge>
										)}
									</div>
								</>
							)}
						</li>
					))}
				</ul>
			)}
		</ImportFormSection>,
	];

	return (
		<div className={cn("flex w-full min-w-0 flex-col gap-6", className)}>
			{sections.map((section, index) => (
				<Fragment key={section.key}>
					{index > 0 && <Separator />}
					{section}
				</Fragment>
			))}
		</div>
	);
};
