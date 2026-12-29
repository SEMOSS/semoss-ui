import { Plus, Wrench } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { Button } from "@semoss/ui/button";
import { type Control, Controller } from "@semoss/ui/form";
import type { MCP, MCPConfig } from "../../types";
import { ImportEmpty, ImportSection } from "../import";
import { MCPSelector } from "../mcp/mcp-selector";
import { getMcpTypeIcon } from "../mcp/mcp-utils";
import type { AgentFormValues, AgentLinks } from "./agent.types";
import { EMBEDDED_SELECTOR_CLASS_NAME } from "./agent-attachment-section";
import { AgentDefaultToolsField } from "./agent-default-tools-field";
import { AgentPickerDialog } from "./agent-picker-dialog";
import { AgentResourceList } from "./agent-resource-list";
import { AgentToolsGroup } from "./agent-tools-group";

/** Attached toolboxes carry a description at runtime, as `GetWorkspace` and the picker return one. */
type AttachedMcp = MCPConfig & Partial<Pick<MCP, "description">>;

/** Props for the `AgentToolsField` component. */
export interface AgentToolsFieldProps {
	/** React Hook Form control for the shared agent form. */
	control: Control<AgentFormValues>;
	/** Backend-authoritative built-in tool catalog. */
	defaultTools: { name: string; title?: string; description?: string }[];
	/** Locks the switches and the add button while the form saves. */
	disabled?: boolean;
	/** Workspace id, so the picker can surface attached toolboxes the user cannot access. */
	workspaceId?: string;
	/** Link for each attached toolbox. */
	getMcpUrl?: AgentLinks["getMcpUrl"];
	/** Applies the MCP tag filter in the picker. */
	enableKnowledgeMCP?: boolean;
	/** Lists SYSTEM-tagged toolboxes in the picker. */
	showSystemTools?: boolean;
}

/**
 * The agent form's Tools section: every tool the agent can call in one card, as the room page's
 * Tools section shows them. The Built-in group holds the deployment's default tools behind their
 * master switch; the Toolboxes group lists only the attached APIs and MCP servers, or, while none
 * are attached, the same empty state as the attachment sections with its own "Add toolbox". The
 * card header keeps an "Add toolbox" too; both open the shared picker.
 */
export const AgentToolsField = ({
	control,
	defaultTools,
	disabled,
	workspaceId,
	getMcpUrl,
	enableKnowledgeMCP = true,
	showSystemTools = true,
}: AgentToolsFieldProps) => {
	const { t } = useTranslation("agent");
	const [isPickerOpen, setIsPickerOpen] = useState(false);

	return (
		<Controller
			name="toolboxes"
			control={control}
			render={({ field }) => {
				const toolboxes: AttachedMcp[] = field.value ?? [];
				const addButton = (
					<Button
						type="button"
						variant="secondary"
						size="sm"
						disabled={disabled}
						onClick={() => setIsPickerOpen(true)}
					>
						<Plus aria-hidden="true" />
						{t("form.toolboxes.add")}
					</Button>
				);
				return (
					<ImportSection
						title={t("sections.tools.title")}
						description={t("sections.tools.description")}
						action={addButton}
					>
						<AgentDefaultToolsField
							control={control}
							tools={defaultTools}
							disabled={disabled}
						/>
						<AgentToolsGroup
							title={t("sections.toolboxes.title")}
							count={toolboxes.length}
						>
							{toolboxes.length > 0 ? (
								<AgentResourceList
									emptyLabel={t("empty.toolboxes")}
									items={toolboxes.map((m) => ({
										id: m.id,
										projectId:
											m.type === "PROJECT"
												? m.id
												: undefined,
										title: m.name,
										description:
											m.description ||
											t(`mcpType.${m.type}`),
										icon:
											m.type === "PROJECT"
												? undefined
												: getMcpTypeIcon(m.type),
										href: getMcpUrl?.(m),
									}))}
									onRemove={(id) =>
										field.onChange(
											toolboxes.filter(
												(m) => m.id !== id,
											),
										)
									}
								/>
							) : (
								<ImportEmpty
									icon={<Wrench />}
									title={t("empty.toolboxes")}
									description={t("emptyHint.toolboxes")}
									action={addButton}
								/>
							)}
						</AgentToolsGroup>
						<AgentPickerDialog
							open={isPickerOpen && !disabled}
							onOpenChange={setIsPickerOpen}
							title={t("sections.toolboxes.title")}
							description={t("form.toolboxes.description")}
							value={toolboxes}
							onApply={field.onChange}
						>
							{(draft, setDraft) => (
								<MCPSelector
									type="TOOLBOX"
									presentation="list"
									groupSelected={false}
									values={draft}
									onChange={setDraft}
									className={EMBEDDED_SELECTOR_CLASS_NAME}
									enableKnowledgeMCP={enableKnowledgeMCP}
									showSystemTools={showSystemTools}
									getPlatformUrl={
										getMcpUrl
											? (m) => getMcpUrl(m) ?? ""
											: undefined
									}
									workspaceId={workspaceId}
									autoFocus
								/>
							)}
						</AgentPickerDialog>
					</ImportSection>
				);
			}}
		/>
	);
};
