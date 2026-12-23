import { Bot, SearchIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { usePixel } from "@semoss/sdk/react";
import { type Control, Controller } from "@semoss/ui/form";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupInput,
} from "@semoss/ui/input-group";
import { ScrollArea } from "@semoss/ui/scroll-area";
import { Spinner } from "@semoss/ui/spinner";
import { AppCatalogAvatar } from "../../components/app-catalog-avatar";
import { CatalogPickerEmpty } from "../../components/catalog-picker-empty";
import { CatalogPickerItem } from "../../components/catalog-picker-item";
import type { Project } from "../../types";
import type { AgentFormValues, AgentLinks } from "./agent.types";
import { AgentAttachmentSection } from "./agent-attachment-section";
import { filterSubagentOptions, toggleSubagent } from "./agent-form-model";

const getAgentName = (agent: Project) =>
	agent.project_display_name || agent.project_name;

type Subagents = AgentFormValues["subagents"];

interface AgentSubagentsFieldProps {
	/** React Hook Form control for the shared agent form. */
	control: Control<AgentFormValues>;
	/** Locks the picker while its owning form is saving. */
	disabled?: boolean;
	/** Workspace id to exclude from the target-agent picker - the agent's own id, if it already exists (a new, unsaved agent has none to exclude). */
	excludeWorkspaceId?: string;
	/** Link for each subagent. */
	getAgentUrl?: AgentLinks["getAgentUrl"];
}

/** Lists the agents this agent can delegate to, with the same picker dialog as every attachment. */
export const AgentSubagentsField = ({
	control,
	disabled,
	excludeWorkspaceId,
	getAgentUrl,
}: AgentSubagentsFieldProps) => {
	const { t } = useTranslation("agent");
	const [search, setSearch] = useState("");

	const agentWorkspaces = usePixel<Project[]>(
		`META | MyProjects(metaKeys=["description"], projectType=["WORKSPACE"]);`,
	);
	const isLoading = agentWorkspaces.status === "LOADING";
	const agentsById = useMemo(
		() =>
			new Map((agentWorkspaces.data ?? []).map((p) => [p.project_id, p])),
		[agentWorkspaces.data],
	);
	const options = (agentWorkspaces.data ?? []).filter(
		(p) => p.project_id !== excludeWorkspaceId,
	);
	const rows = options.map((agent) => ({
		agent,
		name: getAgentName(agent),
		description: agent.description,
	}));

	return (
		<Controller
			name="subagents"
			control={control}
			render={({ field }) => {
				const values: Subagents = (field.value ?? []).filter(
					(s) => s.workspaceId,
				);

				return (
					<AgentAttachmentSection
						title={t("sections.subagents.title")}
						description={t("sections.subagents.description")}
						emptyLabel={t("empty.subagents")}
						emptyDescription={t("emptyHint.subagents")}
						emptyIcon={<Bot />}
						addLabel={t("form.subagents.add")}
						disabled={disabled}
						items={values.map(({ workspaceId }) => {
							const agent = agentsById.get(workspaceId);
							return {
								id: workspaceId,
								projectId: agent ? workspaceId : undefined,
								title: agent
									? getAgentName(agent)
									: isLoading
										? t("about.loading")
										: t("resource.unavailableAgent"),
								description: agent
									? agent.description
									: workspaceId,
								href: agent
									? getAgentUrl?.(workspaceId)
									: undefined,
							};
						})}
						onRemove={(id) =>
							field.onChange(
								values.filter((s) => s.workspaceId !== id),
							)
						}
						pickerDescription={t("form.subagents.description")}
						value={values}
						onApply={(next) => {
							setSearch("");
							field.onChange(next);
						}}
					>
						{(draft, setDraft) => {
							const draftIds = new Set(
								draft.map((x) => x.workspaceId),
							);
							const visible = filterSubagentOptions(rows, search);
							return (
								<div className="flex min-h-0 flex-1 flex-col gap-2">
									<InputGroup>
										<InputGroupInput
											autoFocus
											aria-label={t(
												"form.subagents.searchPlaceholder",
											)}
											placeholder={t(
												"form.subagents.searchPlaceholder",
											)}
											value={search}
											onChange={(e) =>
												setSearch(e.target.value)
											}
										/>
										<InputGroupAddon>
											<SearchIcon aria-hidden="true" />
										</InputGroupAddon>
									</InputGroup>
									<ScrollArea className="-mx-1 min-h-0 flex-1">
										<div className="flex flex-col gap-2 p-1">
											{isLoading ? (
												<div className="flex justify-center py-6">
													<Spinner />
												</div>
											) : visible.length === 0 ? (
												<CatalogPickerEmpty
													title={
														options.length === 0
															? t(
																	"form.subagents.noneToAdd",
																)
															: t(
																	"form.subagents.noMatch",
																)
													}
													search={search}
													onClearSearch={() =>
														setSearch("")
													}
												/>
											) : (
												visible.map(
													({ agent, name }) => (
														<CatalogPickerItem
															key={
																agent.project_id
															}
															title={name}
															description={
																agent.description
															}
															media={
																<AppCatalogAvatar
																	projectId={
																		agent.project_id
																	}
																	name={name}
																	aria-hidden="true"
																	className="size-8 rounded-lg text-xs"
																/>
															}
															checked={draftIds.has(
																agent.project_id,
															)}
															onCheckedChange={(
																next,
															) =>
																setDraft(
																	toggleSubagent(
																		draft,
																		agent.project_id,
																		next,
																	),
																)
															}
															href={getAgentUrl?.(
																agent.project_id,
															)}
															openLabel={t(
																"resource.open",
																{ name },
															)}
														/>
													),
												)
											)}
										</div>
									</ScrollArea>
								</div>
							);
						}}
					</AgentAttachmentSection>
				);
			}}
		/>
	);
};
