import { Database, Wrench } from "lucide-react";
import { useTranslation } from "@semoss/i18n";
import { type Control, Controller } from "@semoss/ui/form";
import type { MCP, MCPConfig } from "../../types";
import { MCPSelector } from "../mcp/mcp-selector";
import { getMcpTypeIcon } from "../mcp/mcp-utils";
import type { AgentFormValues, AgentLinks } from "./agent.types";
import {
	AgentAttachmentSection,
	EMBEDDED_SELECTOR_CLASS_NAME,
} from "./agent-attachment-section";

/**
 * Attached MCPs carry a description at runtime: `GetWorkspace` returns one,
 * and the picker stores the full catalog entry.
 */
type AttachedMcp = MCPConfig & Partial<Pick<MCP, "description">>;

/**
 * What differs between the two MCP lists: the form key, the empty-state icon, and whether a row
 * without a description falls back to its type's label (toolboxes mix several types).
 */
const MCP_FIELD_CONFIG = {
	KNOWLEDGE: { key: "knowledge", icon: <Database />, typeFallback: false },
	TOOLBOX: { key: "toolboxes", icon: <Wrench />, typeFallback: true },
} as const;

/** Props for the `AgentMcpField` component. */
export interface AgentMcpFieldProps {
	/** React Hook Form control for the shared agent form. */
	control: Control<AgentFormValues>;
	/** Which MCP list this field edits. */
	type: "KNOWLEDGE" | "TOOLBOX";
	/** Workspace id, so the picker can surface attached MCPs the user cannot access. */
	workspaceId?: string;
	/** Link for each attached MCP. */
	getMcpUrl?: AgentLinks["getMcpUrl"];
	/** Applies the MCP tag filter to knowledge sources. */
	enableKnowledgeMCP?: boolean;
	/** Lists SYSTEM-tagged toolboxes in the picker. */
	showSystemTools?: boolean;
}

/** Lists an agent's knowledge sources or toolboxes, with a catalog picker dialog. */
export const AgentMcpField = ({
	control,
	type,
	workspaceId,
	getMcpUrl,
	enableKnowledgeMCP = true,
	showSystemTools = true,
}: AgentMcpFieldProps) => {
	const { t } = useTranslation("agent");
	const { key, icon, typeFallback } = MCP_FIELD_CONFIG[type];

	return (
		<Controller
			name={key}
			control={control}
			render={({ field }) => {
				const values: AttachedMcp[] = field.value ?? [];
				return (
					<AgentAttachmentSection
						title={t(`sections.${key}.title`)}
						description={t(`sections.${key}.description`)}
						emptyLabel={t(`empty.${key}`)}
						emptyDescription={t(`emptyHint.${key}`)}
						emptyIcon={icon}
						addLabel={t(`form.${key}.add`)}
						items={values.map((m) => ({
							id: m.id,
							projectId: m.type === "PROJECT" ? m.id : undefined,
							title: m.name,
							description:
								m.description ||
								(typeFallback
									? t(`mcpType.${m.type}`)
									: undefined),
							icon:
								m.type === "PROJECT"
									? undefined
									: getMcpTypeIcon(m.type),
							href: getMcpUrl?.(m),
						}))}
						onRemove={(id) =>
							field.onChange(values.filter((m) => m.id !== id))
						}
						pickerDescription={t(`form.${key}.description`)}
						value={values}
						onApply={field.onChange}
					>
						{(draft, setDraft) => (
							<MCPSelector
								type={type}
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
					</AgentAttachmentSection>
				);
			}}
		/>
	);
};
