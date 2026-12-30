import { PlusIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "@semoss/i18n";
import { ImportEmpty, ImportSection } from "@semoss/shared";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import { RoomToolsSection } from "@/features/chat-tools/components/room-tools-section";
import {
	type RoomSelectedResource,
	RoomSelectedResourceList,
} from "./room-selected-resource-list";

/** Props for {@link RoomSelectedResources}. */
export interface RoomSelectedResourcesProps {
	/** Section heading, shown with the number of resources. */
	title: string;
	/** Icon of each resource and of the empty state. */
	icon: ReactNode;
	/** Label for the add button. */
	addLabel: string;
	/** Title of the empty state. */
	emptyTitle: string;
	/** The ones the room's agent brings, which cannot be removed here. */
	agentItems: readonly RoomSelectedResource[];
	/** What the Agent group holds, shown in its info tooltip. */
	agentInfo: string;
	/**
	 * Stands in for the agent's ones while they load, or once they could not be
	 * read. The count and the empty state are left out with it, since neither is
	 * known.
	 */
	agentNotice?: ReactNode;
	/** The ones the user added, never the entire catalog. */
	addedItems: readonly RoomSelectedResource[];
	/** What the Added group holds, shown in its info tooltip. */
	addedInfo: string;
	/** Lock adding and removing while the current turn is in progress. */
	disabled: boolean;
	/** Opens the picker. */
	onAdd: () => void;
	/** Removes one the user added, by its id. */
	onRemove: (id: string) => void;
}

/**
 * The room's selected knowledge or skills, on the same section and Empty state as the agent form's
 * attachments. Once the agent brings any, they split into an Agent and an Added group, as Tools
 * does; until then the user's own are one plain list.
 */
export function RoomSelectedResources({
	title,
	icon,
	addLabel,
	emptyTitle,
	agentItems,
	agentInfo,
	agentNotice,
	addedItems,
	addedInfo,
	disabled,
	onAdd,
	onRemove,
}: RoomSelectedResourcesProps) {
	const { t } = useTranslation(["room", "chatTools"]);
	const count = agentItems.length + addedItems.length;
	const agentTitle = t("chatTools:sections.agent.title");
	const addedTitle = t("room:settings.addedTitle");
	const addButton = (
		<Button
			type="button"
			variant="secondary"
			size="sm"
			disabled={disabled}
			onClick={onAdd}
		>
			<PlusIcon aria-hidden="true" />
			{addLabel}
		</Button>
	);
	const addedList = (
		<RoomSelectedResourceList
			icon={icon}
			items={addedItems}
			disabled={disabled}
			onRemove={onRemove}
		/>
	);
	return (
		<ImportSection
			title={
				<span className="flex items-center gap-2">
					{title}
					{!agentNotice && <Badge variant="secondary">{count}</Badge>}
				</span>
			}
			action={count > 0 || agentNotice ? addButton : undefined}
		>
			{agentNotice}
			{count === 0 ? (
				!agentNotice && (
					<ImportEmpty
						icon={icon}
						title={emptyTitle}
						action={addButton}
					/>
				)
			) : agentItems.length === 0 ? (
				addedList
			) : (
				<>
					<RoomToolsSection
						title={agentTitle}
						label={`${title}: ${agentTitle}`}
						tooltip={agentInfo}
						count={agentItems.length}
					>
						<RoomSelectedResourceList
							icon={icon}
							items={agentItems}
						/>
					</RoomToolsSection>
					{addedItems.length > 0 && (
						<RoomToolsSection
							title={addedTitle}
							label={`${title}: ${addedTitle}`}
							tooltip={addedInfo}
							count={addedItems.length}
						>
							{addedList}
						</RoomToolsSection>
					)}
				</>
			)}
		</ImportSection>
	);
}
