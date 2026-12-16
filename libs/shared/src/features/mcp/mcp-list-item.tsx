import { useTranslation } from "@semoss/i18n";
import { Badge } from "@semoss/ui/badge";
import { Muted } from "@semoss/ui/typography";
import { AppCatalogAvatar } from "../../components/app-catalog-avatar";
import { CatalogPickerItem } from "../../components/catalog-picker-item";
import type { MCP, MCPConfig } from "../../types";
import { getMcpTypeIcon } from "./mcp-utils";

interface MCPListItemProps {
	/** Catalog entry or an already selected room entry. */
	item: MCPConfig & { description?: string };
	/** Current selection. */
	isSelected: boolean;
	/** Selection is temporarily locked. */
	disabled?: boolean;
	/** Preserve catalog access information and links in compact pickers. */
	permission?:
		| MCP["permission"]
		| "REQUESTED"
		| "DISCOVERABLE"
		| "FULLY_PRIVATE";
	missingSubDependencies?: boolean;
	platformUrl?: string;
	/** Changes selection without executing the tool. */
	onToggle: () => void;
}

/**
 * One MCP row of a catalog picker: the shared `CatalogPickerItem` (checkbox, avatar or type icon,
 * open link) plus the inherited badge and access labels an MCP can carry.
 */
export function MCPListItem({
	item,
	isSelected,
	disabled,
	permission,
	missingSubDependencies,
	platformUrl,
	onToggle,
}: MCPListItemProps) {
	const { t } = useTranslation(["mcp", "common"]);
	const Icon = getMcpTypeIcon(item.type);
	const isInherited =
		item.fromWorkspace || item.fromRoom || item.type === "ROOM";
	const permissionKey =
		permission === "OWNER"
			? "owner"
			: permission === "EDIT"
				? "editor"
				: permission === "READ_ONLY"
					? "readOnly"
					: permission === "REQUESTED"
						? "accessRequested"
						: permission === "DISCOVERABLE"
							? "requestAccess"
							: permission === "FULLY_PRIVATE"
								? "noAccess"
								: undefined;
	const accessMissing =
		permission === "REQUESTED" ||
		permission === "DISCOVERABLE" ||
		permission === "FULLY_PRIVATE";
	return (
		<CatalogPickerItem
			title={item.name}
			description={item.description}
			media={
				item.type === "PROJECT" ? (
					<AppCatalogAvatar
						projectId={item.id}
						name={item.name}
						aria-hidden="true"
						className="size-8 rounded-lg text-xs"
					/>
				) : (
					<span className="bg-muted text-muted-foreground flex size-8 items-center justify-center rounded-lg">
						<Icon aria-hidden="true" className="size-4" />
					</span>
				)
			}
			checked={isSelected}
			disabled={disabled || isInherited}
			onCheckedChange={onToggle}
			href={platformUrl}
			openLabel={t("permission.tooltipOpen", { type: item.name })}
		>
			{isInherited && (
				<Badge variant="outline">
					{item.fromWorkspace
						? t("common:badges.fromAgent")
						: t("selector.fromRoom")}
				</Badge>
			)}
			{permissionKey && (
				<Muted
					className={
						accessMissing ? "text-destructive text-xs" : "text-xs"
					}
				>
					{t(`permission.${permissionKey}`)}
				</Muted>
			)}
			{missingSubDependencies && (
				<Muted className="text-xs">
					{t("permission.tooltipMissingDependencies", {
						type: item.name,
					})}
				</Muted>
			)}
		</CatalogPickerItem>
	);
}
