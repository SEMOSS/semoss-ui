import {
	AlertCircle,
	ImageIcon,
	SquareArrowOutUpRightIcon,
	TriangleAlert,
} from "lucide-react";
import { useTranslation } from "@semoss/i18n";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import { Card, CardContent } from "@semoss/ui/card";
import { Checkbox } from "@semoss/ui/checkbox";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { cn } from "@semoss/ui/utils";
import { AppCatalogAvatar } from "../../components/app-catalog-avatar";
import { EngineSubtypeIcon } from "../../components/engine-subtype-icon";
import type { MCP } from "../../types";
import { getMcpTypeIcon } from "./mcp-utils";

/**
 * Converts a snake_case or space-separated string to Sentence case
 */
const toSentenceCase = (str: string | undefined): string | undefined => {
	if (!str) return undefined;
	const normalized = str.replace(/[_\s]+/g, " ").toLowerCase();
	return normalized.charAt(0).toUpperCase() + normalized.slice(1);
};

export interface MCPCardProps {
	m: MCP;
	/** What the card is, as its tooltips name it. */
	type?: "TOOLBOX" | "KNOWLEDGE" | "SKILL";
	effectivePermission?:
		| "READ_ONLY"
		| "EDIT"
		| "OWNER"
		| "REQUESTED"
		| "DISCOVERABLE"
		| "FULLY_PRIVATE";
	missingSubDependencies?: boolean;
	handleRequestAccess?: () => void;
	onClick?: () => void;
	selected?: boolean;
	/**
	 * If true, the MCP was inherited from the room's agent and can't be
	 * removed here — the card renders with a "From agent" badge and no
	 * click affordance.
	 */
	fromWorkspace?: boolean;
	/**
	 * Optional callback to generate an external platform URL for the MCP.
	 * When provided, an external link icon is shown in the card header.
	 */
	getPlatformUrl?: (mcp: MCP) => string | undefined;
	/**
	 * Optional override for the type label shown under the name. Defaults to
	 * the sentence-cased MCP type (e.g. "Project"). Lets the same card render
	 * for skills, which are projects but should read "Skill".
	 */
	typeLabel?: string;
}

export const MCPCard = ({
	m,
	type,
	effectivePermission,
	missingSubDependencies,
	handleRequestAccess,
	onClick,
	selected,
	fromWorkspace,
	getPlatformUrl,
	typeLabel,
}: MCPCardProps) => {
	const { t } = useTranslation(["mcp", "common", "workspace"]);
	const effectiveOnClick = fromWorkspace ? undefined : onClick;
	const TypeIcon = getMcpTypeIcon(m.type);

	const accessMissing =
		effectivePermission === "REQUESTED" ||
		effectivePermission === "DISCOVERABLE" ||
		effectivePermission === "FULLY_PRIVATE";

	const tooltipType =
		type === "TOOLBOX"
			? t("permission.typeToolbox")
			: type === "SKILL"
				? t("permission.typeSkill")
				: t("permission.typeKnowledge");
	const platformUrl = getPlatformUrl?.(m);
	const openLabel = t("permission.tooltipOpen", { type: tooltipType });

	const permissionLabel = ((): string => {
		switch (effectivePermission) {
			case "OWNER":
				return t("permission.owner");
			case "EDIT":
				return t("permission.editor");
			case "READ_ONLY":
				return t("permission.readOnly");
			case "REQUESTED":
				return t("permission.accessRequested");
			case "DISCOVERABLE":
				return t("permission.requestAccess");
			case "FULLY_PRIVATE":
				return t("permission.noAccess");
			default:
				return "";
		}
	})();

	return (
		<Card
			className={cn(
				"p-0 transition-colors",
				accessMissing && "border-destructive/50 border-dashed",
				effectiveOnClick && "hover:bg-muted/30 cursor-pointer",
				fromWorkspace && "cursor-not-allowed",
				selected && "border-ring",
			)}
			onClick={(event) => {
				// Radix's hidden form input emits clicks on controlled updates
				// too. Removing a chip must not toggle its card back on.
				if (event.target instanceof HTMLInputElement) return;
				effectiveOnClick?.();
			}}
		>
			<CardContent className="flex flex-col gap-2 p-3">
				{/* Row 1: external link + warning icons + permission name on
				    the left; the selection / lock indicator on the right. */}
				<div className="flex items-center gap-2">
					<div className="flex min-w-0 flex-1 items-center gap-1.5">
						{platformUrl ? (
							<Tooltip>
								<TooltipTrigger
									render={
										<a
											target="_blank"
											rel="noopener noreferrer"
											href={platformUrl}
											aria-label={openLabel}
											onClick={(event) =>
												event.stopPropagation()
											}
											className="text-muted-foreground hover:text-foreground"
										/>
									}
								>
									<SquareArrowOutUpRightIcon className="size-4" />
								</TooltipTrigger>
								<TooltipContent>{openLabel}</TooltipContent>
							</Tooltip>
						) : null}

						{effectivePermission === "FULLY_PRIVATE" ? (
							<Tooltip>
								<TooltipTrigger
									render={
										<AlertCircle className="text-destructive size-4 cursor-help" />
									}
								/>
								<TooltipContent>
									{t("permission.tooltipNoAccess", {
										type: tooltipType,
									})}
								</TooltipContent>
							</Tooltip>
						) : null}

						{(missingSubDependencies || accessMissing) &&
						effectivePermission !== "FULLY_PRIVATE" ? (
							<Tooltip>
								<TooltipTrigger
									render={
										<TriangleAlert
											className={cn(
												"size-4 cursor-help",
												accessMissing
													? "text-destructive"
													: "text-warning",
											)}
										/>
									}
								/>
								<TooltipContent>
									{accessMissing
										? t("permission.tooltipNoAccess", {
												type: tooltipType,
											})
										: t(
												"permission.tooltipMissingDependencies",
												{
													type: tooltipType,
												},
											)}
								</TooltipContent>
							</Tooltip>
						) : null}

						{permissionLabel ? (
							// Nudge text up 1px to optically align with the
							// icons. flex items-center centers boxes, but
							// text glyphs sit below their box's geometric
							// center (baseline metrics), so a small offset
							// is needed to match visual centerlines.
							<span className="text-muted-foreground -translate-y-px text-[10px] capitalize">
								{permissionLabel}
							</span>
						) : null}
					</div>
					<div className="flex shrink-0 items-center gap-1.5">
						{/* Right-most slot: a combined "lock + From agent" badge
						    when the MCP is inherited, a checkbox when the
						    caller passes a `selected` value (picker context),
						    or nothing at all when the card is just being
						    shown for reference (e.g. on a workspace details
						    page where there's no concept of selection). */}
						{fromWorkspace ? (
							<Badge
								variant="outline"
								className="border-info text-info h-5 px-1.5 text-[10px]"
							>
								{t("common:badges.fromAgent")}
							</Badge>
						) : selected !== undefined ? (
							<Checkbox
								aria-label={m.name}
								checked={selected}
								disabled={!effectiveOnClick}
								onCheckedChange={() => effectiveOnClick?.()}
								onClick={(event) => event.stopPropagation()}
							/>
						) : null}
					</div>
				</div>

				{/* Row 2: image + (name on top, type below) + request access.
				    The title sits next to the brand image where the visual
				    association is strongest; type tucks under as metadata. */}
				<div className="flex items-start gap-2">
					{effectivePermission === "FULLY_PRIVATE" ? (
						<div className="border-border bg-muted/50 flex size-10 shrink-0 items-center justify-center rounded-md border border-dashed">
							<ImageIcon className="text-muted-foreground size-4" />
						</div>
					) : m.type === "PROJECT" ? (
						<AppCatalogAvatar
							projectId={m.id}
							name={m.name}
							className="size-10 shrink-0 rounded-md text-sm"
						/>
					) : (
						<div className="flex size-10 shrink-0 items-center justify-center">
							<EngineSubtypeIcon
								engineType={m.type}
								engineSubtype={m.subtype}
								alt={`${m.name} icon`}
								className="size-8 object-contain"
							/>
						</div>
					)}

					<div className="flex min-w-0 flex-1 flex-col gap-0.5">
						<div className="line-clamp-2 text-sm leading-tight font-medium wrap-break-word">
							{m.name}
						</div>
						<div className="text-muted-foreground flex items-center gap-1.5 text-xs">
							<TypeIcon className="size-3.5 shrink-0" />
							<span>{typeLabel ?? toSentenceCase(m.type)}</span>
						</div>
					</div>

					{effectivePermission === "DISCOVERABLE" ? (
						<Button
							size="sm"
							className="h-7 shrink-0 px-2 text-xs"
							onClick={(event) => {
								event.stopPropagation();
								handleRequestAccess?.();
							}}
						>
							{t("permission.requestAccessButton")}
						</Button>
					) : null}
				</div>

				{/* Row 3: description, full card width. When absent, a small
				    spacer keeps the card from looking cramped at the bottom. */}
				{m.description ? (
					<div className="wrap-break-words text-muted-foreground line-clamp-4 text-xs">
						{m.description}
					</div>
				) : (
					<div className="h-1" aria-hidden />
				)}
			</CardContent>
		</Card>
	);
};
