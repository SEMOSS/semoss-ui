import { BookOpenIcon, PlusIcon, XIcon } from "lucide-react";
import { useTranslation } from "@semoss/i18n";
import { ImportEmpty, ImportSection, type MCPConfig } from "@semoss/shared";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import {
	Item,
	ItemActions,
	ItemContent,
	ItemDescription,
	ItemGroup,
	ItemMedia,
	ItemTitle,
} from "@semoss/ui/item";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { isRemovableToolbox } from "@/utility/mcp-utils";

interface RoomSelectedResourcesProps {
	/** The selected knowledge, never the entire catalog. */
	items: MCPConfig[];
	disabled: boolean;
	onAdd: () => void;
	onRemove: (item: MCPConfig) => void;
}

/**
 * The room's selected knowledge on the same glass section and Empty state as the agent form's
 * attachments, with conversation-scoped removal and explicit ownership: a selection the room
 * inherits from its agent or itself is labelled and cannot be removed here.
 */
export function RoomSelectedResources({
	items,
	disabled,
	onAdd,
	onRemove,
}: RoomSelectedResourcesProps) {
	const { t } = useTranslation(["room", "common"]);
	const addButton = (
		<Button
			type="button"
			variant="secondary"
			size="sm"
			disabled={disabled}
			onClick={onAdd}
		>
			<PlusIcon aria-hidden="true" />
			{t("room:menuKnowledge.addKnowledge")}
		</Button>
	);
	return (
		<ImportSection
			title={
				<span className="flex items-center gap-2">
					{t("room:form.knowledgeLabel")}
					<Badge variant="secondary">{items.length}</Badge>
				</span>
			}
			action={items.length > 0 ? addButton : undefined}
		>
			{items.length === 0 ? (
				<ImportEmpty
					icon={<BookOpenIcon aria-hidden="true" />}
					title={t("room:settings.noKnowledge")}
					action={addButton}
				/>
			) : (
				<ItemGroup>
					{items.map((item) => {
						const inherited = !isRemovableToolbox(item);
						return (
							<Item
								key={item.id}
								variant="outline"
								size="sm"
								className="min-w-0 flex-nowrap"
							>
								<ItemMedia variant="icon">
									<BookOpenIcon aria-hidden="true" />
								</ItemMedia>
								<ItemContent className="min-w-0 gap-0.5">
									<ItemTitle className="w-full min-w-0 break-words">
										{item.name || item.id}
									</ItemTitle>
									{inherited && (
										<ItemDescription className="text-xs">
											<Badge
												variant="outline"
												className="me-2"
											>
												{t(
													item.fromWorkspace
														? "common:badges.fromAgent"
														: "room:settings.fromRoom",
												)}
											</Badge>
											{t(
												"room:settings.inheritedSelection",
											)}
										</ItemDescription>
									)}
								</ItemContent>
								{!inherited && (
									<ItemActions>
										<Tooltip>
											<TooltipTrigger
												render={
													<Button
														type="button"
														variant="ghost"
														size="icon-sm"
														disabled={disabled}
														aria-label={t(
															"room:settings.removeSelection",
															{
																name:
																	item.name ||
																	item.id,
															},
														)}
														onClick={() =>
															onRemove(item)
														}
													/>
												}
											>
												<XIcon aria-hidden="true" />
											</TooltipTrigger>
											<TooltipContent>
												{t(
													"room:settings.removeSelection",
													{
														name:
															item.name ||
															item.id,
													},
												)}
											</TooltipContent>
										</Tooltip>
									</ItemActions>
								)}
							</Item>
						);
					})}
				</ItemGroup>
			)}
		</ImportSection>
	);
}
