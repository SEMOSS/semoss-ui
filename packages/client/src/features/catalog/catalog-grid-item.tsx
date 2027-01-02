import { Calendar, Clock, Copy, MoreVertical, Tag } from "lucide-react";
import type { ReactNode } from "react";
import { useMemo, useState } from "react";
import { Link } from "react-router";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import { Card, CardContent, CardHeader } from "@semoss/ui/card";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@semoss/ui/dropdown-menu";
import {
	HoverCard,
	HoverCardContent,
	HoverCardTrigger,
} from "@semoss/ui/hover-card";
import { toast } from "@semoss/ui/toast";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { P } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import { copyTextToClipboard } from "@semoss/utility/clipboard";
import {
	formatDateToRelative,
	formatLocalDateTime,
} from "@semoss/utility/date";
import { formatToDataTestId, hashString } from "@semoss/utility/text";
import { getTagLabel, getTagTone, getTagVariant } from "@/utility/tags";

interface CatalogGridItemProps extends React.ComponentProps<typeof Card> {
	/** Display style - list row or grid card */
	variant: "LIST" | "CARD";
	/** Variant specific options */
	options?: {
		LIST?: Record<string, unknown>;
		CARD?: {
			background?: string;
		};
	};
	/** Path to go to */
	path: string;
	/** Display name */
	name: string;
	/** Shown right after the name, such as a type badge */
	badge?: ReactNode;
	/** Associated description */
	description: string;
	/** Unique identifier */
	id: string;
	/** Custom icon to display in header */
	icon: ReactNode;
	/** Tags for the item */
	tags: string[];
	/** Date created (UTC timestamp) */
	dateCreated: string;
	/** Date last edited (UTC timestamp) */
	dateLastEdited: string;
	/** Custom actions to render in card action area */
	actions: ReactNode;
	/** Dropdown menu items - if empty, dropdown is hidden */
	menuItems: {
		icon: React.ReactNode;
		label: string;
		onClick: () => void;
		className?: string;
	}[];
}

const generateGradient = (name: string): string => {
	const base = hashString(name) % 360;
	return `hsl(${base}, 22%, 72%)`;
};

/**
 * One catalog entry, as a list row or a grid card. The list row is the board's card row
 * (`rounded-3xl`, `px-3.5 py-3`): a 40px icon tile, the name over a mono ID with a copy button,
 * up to three tags, the relative date in a fixed 96px (`w-24`) column, then the row's actions
 * and menu as `icon-sm` ghost buttons.
 */
export const CatalogGridItem = ({
	variant,
	options,
	path,
	name,
	badge,
	description,
	id,
	icon,
	tags,
	dateCreated,
	dateLastEdited,
	actions,
	menuItems = [],
	className,
	...cardProps
}: CatalogGridItemProps) => {
	const [menuOpen, setMenuOpen] = useState(false);
	const relativeDate = formatDateToRelative(dateLastEdited || dateCreated);

	const gradient = useMemo(() => generateGradient(name || "Item"), [name]);
	const cardClassName = `${className ?? ""}`.trim();

	if (variant === "LIST") {
		const formattedDateCreated = formatLocalDateTime(dateCreated);
		const formattedDateLastEdited = formatLocalDateTime(dateLastEdited);
		const showHoverCard = Boolean(
			description || formattedDateCreated || formattedDateLastEdited,
		);

		return (
			<HoverCard>
				<HoverCardTrigger
					delay={300}
					render={
						<Link
							to={path}
							className="group block w-full outline-none"
							data-testid={formatToDataTestId(
								`catalogGridItem-${id}`,
							)}
						/>
					}
				>
					<Card
						{...cardProps}
						className={cn(
							"group-hover:bg-accent group-focus-visible:ring-ring/25 cursor-pointer flex-row items-center px-3.5 py-3 transition-colors group-focus-visible:ring-3",
							className,
						)}
					>
						<div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg">
							{icon}
						</div>

						<div className="flex min-w-0 flex-1 flex-col gap-0.5">
							<div className="flex min-w-0 items-center gap-2">
								<P
									className="truncate font-medium"
									title={name}
								>
									{name}
								</P>
								{badge}
							</div>
							<div className="text-muted-foreground flex min-w-0 items-center gap-1.5 text-xs">
								<span className="truncate font-mono">
									ID: {id}
								</span>
								<Tooltip>
									<TooltipTrigger
										render={
											<Button
												aria-label={"Copy ID"}
												variant="ghost"
												size="icon-xs"
												onClick={(event) => {
													event.preventDefault();
													event.stopPropagation();
													void copyTextToClipboard(
														id,
														{
															onSuccess: () =>
																toast.add({
																	type: "success",
																	title: "Copied to clipboard",
																}),
															onError: () =>
																toast.add({
																	type: "error",
																	title: "Failed to copy",
																}),
														},
													);
												}}
											/>
										}
									>
										<Copy />
									</TooltipTrigger>
									<TooltipContent>Copy ID</TooltipContent>
								</Tooltip>
							</div>
						</div>

						{/* tags and the date drop below `sm`, so the name keeps the room */}
						{tags && tags.length > 0 && (
							<div className="scroll-fade-x hidden min-w-0 flex-1 overflow-hidden hover:overflow-x-auto sm:block">
								<div className="ml-auto flex w-max flex-nowrap items-center gap-1.5">
									{tags.slice(0, 3).map((tag) => (
										<Badge
											key={tag}
											variant={getTagVariant(tag)}
											className="shrink-0"
											title={tag}
											tone={getTagTone(tag)}
										>
											<span className="max-w-30 truncate">
												{getTagLabel(tag)}
											</span>
										</Badge>
									))}
									{tags.length > 3 && (
										<Tooltip>
											<TooltipTrigger
												render={
													<Badge
														variant="tag"
														aria-label={`${tags.length - 3} more tags: ${tags.slice(3).join(", ")}`}
														className="flex shrink-0 cursor-pointer items-center gap-1"
													/>
												}
											>
												<Tag className="size-3" />
												{tags.length - 3}
											</TooltipTrigger>
											<TooltipContent>
												<span className="max-w-xs">
													{tags.slice(3).join(", ")}
												</span>
											</TooltipContent>
										</Tooltip>
									)}
								</div>
							</div>
						)}

						<span className="text-muted-foreground hidden w-24 shrink-0 text-end text-xs whitespace-nowrap sm:inline">
							{relativeDate || ""}
						</span>

						<div className="flex items-center gap-0.5">
							{actions}
							{menuItems.length > 0 && (
								<DropdownMenu
									open={menuOpen}
									onOpenChange={setMenuOpen}
								>
									<Tooltip>
										<TooltipTrigger
											render={
												<DropdownMenuTrigger
													render={
														<Button
															aria-label={`Actions for ${name}`}
															variant="ghost"
															size="icon-sm"
															onClick={(
																event,
															) => {
																event.preventDefault();
																event.stopPropagation();
															}}
														/>
													}
												/>
											}
										>
											<MoreVertical className="size-4" />
										</TooltipTrigger>
										<TooltipContent
											sideOffset={4}
											className="max-w-xs break-words"
										>{`Actions for ${name}`}</TooltipContent>
									</Tooltip>
									<DropdownMenuContent align="end">
										{menuItems.map((item) => {
											return (
												<DropdownMenuItem
													key={item.label}
													className={item.className}
													onClick={(event) => {
														event.preventDefault();
														event.stopPropagation();
														setMenuOpen(false);
														item.onClick();
													}}
												>
													{item.icon}
													{item.label}
												</DropdownMenuItem>
											);
										})}
									</DropdownMenuContent>
								</DropdownMenu>
							)}
						</div>
					</Card>
				</HoverCardTrigger>
				{showHoverCard && (
					<HoverCardContent
						className="w-80"
						align="start"
						sideOffset={8}
					>
						<div className="flex flex-col gap-2">
							<P className="font-semibold">{name}</P>

							{description && (
								<P className="text-muted-foreground text-sm leading-relaxed">
									{description}
								</P>
							)}

							{(formattedDateCreated ||
								formattedDateLastEdited) && (
								<div className="flex flex-col gap-1 border-t pt-3">
									{formattedDateCreated && (
										<div className="text-muted-foreground flex items-center gap-1 text-xs">
											<Calendar className="size-3.5" />
											<span>Created:</span>
											<span className="text-foreground">
												{formattedDateCreated}
											</span>
										</div>
									)}
									{formattedDateLastEdited && (
										<div className="text-muted-foreground flex items-center gap-1 text-xs">
											<Clock className="size-3.5" />
											<span>Updated:</span>
											<span className="text-foreground">
												{formattedDateLastEdited}
											</span>
										</div>
									)}
								</div>
							)}
						</div>
					</HoverCardContent>
				)}
			</HoverCard>
		);
	}

	return (
		<Link
			to={path}
			className="group block w-full outline-none"
			data-testid={formatToDataTestId(`catalogGridItem-${id}`)}
		>
			<Card
				{...cardProps}
				className={`flex h-full cursor-pointer flex-col gap-0 overflow-hidden p-0 hover:shadow-md group-focus:ring group-focus:ring-ring/50 group-focus:ring-inset ${cardClassName}`.trim()}
			>
				<CardHeader
					className="relative flex h-18 w-full items-center justify-center pt-4"
					style={{
						backgroundColor: options?.CARD?.background || gradient,
					}}
				>
					{icon ? (
						<div className="flex h-full w-full items-center justify-center">
							{icon}
						</div>
					) : null}
				</CardHeader>

				<CardContent className="flex flex-1 flex-col gap-2 p-4">
					<div className="flex min-w-0 items-center gap-2">
						<P className="truncate font-medium" title={name}>
							{name}
						</P>
						{badge}
					</div>

					{description ? (
						<P className="text-muted-foreground line-clamp-2 min-h-[40px] text-sm">
							{description}
						</P>
					) : null}

					{tags && tags.length > 0 && (
						<div className="mt-auto">
							<div className="flex min-w-0 flex-wrap items-center gap-1.5">
								{tags.slice(0, 2).map((tag) => (
									<Badge
										key={tag}
										variant={getTagVariant(tag)}
										tone={getTagTone(tag)}
										title={tag}
									>
										<span className="max-w-30 truncate">
											{getTagLabel(tag)}
										</span>
									</Badge>
								))}
								{tags.length > 2 && (
									<Tooltip>
										<TooltipTrigger
											render={
												<Badge
													variant="tag"
													aria-label={`${tags.length - 2} more tags: ${tags.slice(2).join(", ")}`}
													className="flex cursor-pointer items-center gap-1"
												/>
											}
										>
											<Tag className="size-3" />
											{tags.length - 2}
										</TooltipTrigger>
										<TooltipContent>
											<span className="max-w-xs">
												{tags.slice(2).join(", ")}
											</span>
										</TooltipContent>
									</Tooltip>
								)}
							</div>
						</div>
					)}
				</CardContent>

				<div className="flex items-center justify-between border-t px-4 py-2">
					<span className="text-muted-foreground text-xs">
						{relativeDate || ""}
					</span>

					<div className="flex items-center gap-1">
						{actions}
						{menuItems.length > 0 && (
							<DropdownMenu
								open={menuOpen}
								onOpenChange={setMenuOpen}
							>
								<Tooltip>
									<TooltipTrigger
										render={
											<DropdownMenuTrigger
												render={
													<Button
														aria-label={`Actions for ${name}`}
														variant="ghost"
														size="icon-sm"
														onClick={(event) => {
															event.preventDefault();
															event.stopPropagation();
														}}
													/>
												}
											/>
										}
									>
										<MoreVertical className="size-4" />
									</TooltipTrigger>
									<TooltipContent
										sideOffset={4}
										className="max-w-xs break-words"
									>{`Actions for ${name}`}</TooltipContent>
								</Tooltip>
								<DropdownMenuContent align="end">
									{menuItems.map((item) => {
										return (
											<DropdownMenuItem
												key={item.label}
												className={item.className}
												onClick={(event) => {
													event.preventDefault();
													event.stopPropagation();
													setMenuOpen(false);
													item.onClick();
												}}
											>
												{item.icon}
												{item.label}
											</DropdownMenuItem>
										);
									})}
								</DropdownMenuContent>
							</DropdownMenu>
						)}
					</div>
				</div>
			</Card>
		</Link>
	);
};
