import { PlusIcon, XIcon } from "lucide-react";
import { useId } from "react";
import { useTranslation } from "@semoss/i18n";
import type { MCPConfig } from "@semoss/shared";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { H4, Muted } from "@semoss/ui/typography";
import { isRemovableToolbox } from "@/utility/mcp-utils";

interface RoomSelectedResourcesProps {
	/** The selected knowledge, never the entire catalog. */
	items: MCPConfig[];
	disabled: boolean;
	onAdd: () => void;
	onRemove: (item: MCPConfig) => void;
}

/** The room's selected knowledge, with conversation-scoped removal and explicit ownership. */
export function RoomSelectedResources({
	items,
	disabled,
	onAdd,
	onRemove,
}: RoomSelectedResourcesProps) {
	const { t } = useTranslation(["room", "common"]);
	const id = useId();
	return (
		<section aria-labelledby={id} className="flex min-w-0 flex-col gap-3">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<H4 id={id} className="flex items-center gap-2 text-base">
					{t("room:form.knowledgeLabel")}
					<Badge variant="secondary">{items.length}</Badge>
				</H4>
				<Button
					type="button"
					variant="outline"
					size="sm"
					disabled={disabled}
					onClick={onAdd}
				>
					<PlusIcon aria-hidden="true" />
					{t("room:menuKnowledge.addKnowledge")}
				</Button>
			</div>
			{items.length === 0 ? (
				<Muted>{t("room:settings.noKnowledge")}</Muted>
			) : (
				<ul className="divide-border divide-y">
					{items.map((item) => {
						const inherited = !isRemovableToolbox(item);
						return (
							<li
								key={item.id}
								className="flex items-center gap-3 py-2"
							>
								<div className="min-w-0 flex-1 space-y-1">
									<span className="block text-sm break-words">
										{item.name || item.id}
									</span>
									{inherited && (
										<>
											<Badge variant="outline">
												{t(
													item.fromWorkspace
														? "common:badges.fromAgent"
														: "room:settings.fromRoom",
												)}
											</Badge>
											<Muted className="text-xs">
												{t(
													"room:settings.inheritedSelection",
												)}
											</Muted>
										</>
									)}
								</div>
								{!inherited && (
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
												{ name: item.name || item.id },
											)}
										</TooltipContent>
									</Tooltip>
								)}
							</li>
						);
					})}
				</ul>
			)}
		</section>
	);
}
