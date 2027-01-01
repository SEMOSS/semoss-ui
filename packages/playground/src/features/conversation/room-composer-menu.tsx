import { BotIcon, MessageCircleIcon } from "lucide-react";
import { useTranslation } from "@semoss/i18n";
import {
	DropdownMenuItem,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuSeparator,
} from "@semoss/ui/dropdown-menu";
import type { MCPOverlayTab } from "@/components/mcp/mcp-overlay";
import { RoomInputMenuMCP } from "@/components/room/room-input-menu-mcp";
import { RoomInputMenuUpload } from "@/components/room/room-input-menu-upload";
import { RoomSkillsMenuItem } from "@/features/room-skills/room-skills-menu-item";
import type { RoomStore } from "@/stores/room/room.store";

export interface RoomComposerMenuProps {
	/** Opens or closes the menu. */
	onOpenChange: (isOpen: boolean) => void;
	/** Opens the picker on the given tab. */
	onOpenMcpOverlay: (tab: MCPOverlayTab) => void;
	/** The room's options, for the selected agent and the resource counts. */
	options: RoomStore["options"];
	/** Only mutations are locked while a turn is running. */
	disabled: boolean;
	/** Present only while creating a chat. */
	onSelectChat?: () => void;
	/** Changes execution mode while keeping the selected saved agent. */
	onSelectAgent?: () => void;
	/** The room's mode, checked in the Chat and Agent choice. */
	mode?: "chat" | "agent" | "workspace";
	/** Shows the agent picker; true only while creating a chat. */
	agentEditable?: boolean;
	/** Shows the Chat and Agent choice. */
	canChooseMode?: boolean;
	/** Default Agent is picked, so the agent item names it. */
	isDefaultAgent?: boolean;
}

/** Stable composer actions shared by draft and existing conversations. */
export function RoomComposerMenu({
	onOpenChange,
	onOpenMcpOverlay,
	options,
	disabled,
	onSelectChat,
	onSelectAgent,
	mode,
	agentEditable,
	canChooseMode,
	isDefaultAgent,
}: RoomComposerMenuProps) {
	const { t } = useTranslation("room");
	// an external agent has its own knowledge and tools and takes only text
	const isExternalAgent = options.workspace?.external_agent === true;
	const close = () => onOpenChange(false);
	const openPicker = (tab: MCPOverlayTab) => {
		onOpenMcpOverlay(tab);
		close();
	};
	const agentLabel = options.workspace
		? t("modes.selectedAgent", {
				name: options.workspace.name || options.workspace.workspace_id,
			})
		: isDefaultAgent
			? t("modes.selectedAgent", { name: t("modes.defaultAgent") })
			: t("menuWorkspace.selectAgent");
	return (
		<>
			{!isExternalAgent && (
				<>
					<RoomInputMenuUpload disabled={disabled} onSelect={close} />
					<RoomInputMenuMCP
						type="KNOWLEDGE"
						options={options}
						disabled={disabled}
						onSelect={() => openPicker("KNOWLEDGE")}
					/>
					<RoomInputMenuMCP
						type="TOOLBOX"
						options={options}
						disabled={disabled}
						onSelect={() => openPicker("TOOLBOX")}
					/>
					<RoomSkillsMenuItem
						options={options}
						disabled={disabled}
						onSelect={() => openPicker("SKILLS")}
					/>
				</>
			)}
			{agentEditable && (
				<>
					{!isExternalAgent && <DropdownMenuSeparator />}
					{canChooseMode && !isExternalAgent && (
						<DropdownMenuRadioGroup
							aria-label={`${t("modes.ask")} / ${t("modes.agent")}`}
							value={mode === "agent" ? "agent" : "chat"}
						>
							<DropdownMenuRadioItem
								value="chat"
								disabled={disabled}
								onClick={() => {
									onSelectChat?.();
									close();
								}}
							>
								<MessageCircleIcon aria-hidden="true" />
								{t("modes.ask")}
							</DropdownMenuRadioItem>
							<DropdownMenuRadioItem
								value="agent"
								disabled={disabled}
								onClick={() => {
									onSelectAgent?.();
									close();
								}}
							>
								<BotIcon aria-hidden="true" />
								{t("modes.agent")}
							</DropdownMenuRadioItem>
						</DropdownMenuRadioGroup>
					)}
					{canChooseMode && !isExternalAgent && (
						<DropdownMenuSeparator />
					)}
					<DropdownMenuItem
						disabled={disabled}
						onClick={() => openPicker("AGENT")}
					>
						<BotIcon aria-hidden="true" />
						<span className="min-w-0 break-words whitespace-normal">
							{agentLabel}
						</span>
					</DropdownMenuItem>
				</>
			)}
		</>
	);
}
