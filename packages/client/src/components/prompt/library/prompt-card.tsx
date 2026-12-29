import { Copy, ExternalLink, Info, MoreVertical } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import { Card, CardContent, CardFooter } from "@semoss/ui/card";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@semoss/ui/dropdown-menu";
import { toast } from "@semoss/ui/toast";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { P } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import { buildInitials, hashString } from "@semoss/utility/text";
import { PromptModal } from "../../../pages/prompt/prompt-modal";
import type { Prompt } from "../prompt.types";
import { PromptDeleteModal } from "../prompt-delete-modal";

/** Chart-token tints a prompt's tile cycles through, picked by a hash of its title. */
const TILE_TINTS = [
	"bg-chart-1/20",
	"bg-chart-2/20",
	"bg-chart-3/20",
	"bg-chart-4/20",
	"bg-chart-5/20",
	"bg-chart-6/20",
	"bg-chart-7/20",
	"bg-chart-8/20",
];

/**
 * Format a UTC timestamp as "Updated X days/months/years ago"
 */
const formatUpdatedAgo = (dateString?: string | null): string | null => {
	if (!dateString) return null;
	const normalized = /[zZ]$|[+-]\d{2}:\d{2}$/.test(dateString)
		? dateString
		: `${dateString}Z`;
	const parsed = new Date(normalized);
	if (Number.isNaN(parsed.getTime())) return null;
	const now = Date.now();
	const diffMs = Math.max(0, now - parsed.getTime());
	const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

	if (diffDays <= 0) {
		return "Updated today";
	}

	if (diffDays < 30) {
		return `Updated ${diffDays} day${diffDays === 1 ? "" : "s"} ago`;
	}

	if (diffDays < 365) {
		const months = Math.floor(diffDays / 30);
		return `Updated ${months} month${months === 1 ? "" : "s"} ago`;
	}

	const years = Math.floor(diffDays / 365);
	return `Updated ${years} year${years === 1 ? "" : "s"} ago`;
};

interface PromptCardProps {
	/** The prompt to show */
	prompt: Prompt;

	/** Called when the card is clicked */
	onClick: (p: Prompt) => void;

	/** A catalog card, or a row of a list. Defaults to a card. */
	variant?: "catalog" | "row";

	/** Whether the user owns the prompt, which lets them edit and delete it */
	isOwner?: boolean;

	/** Called after the prompt is deleted */
	onDelete?: (p: Prompt) => void;
}

/**
 * A prompt in the prompt library, as a card or a list row, with its details and
 * actions to copy its ID, open, duplicate, edit and delete it.
 */
export const PromptCard = (props: PromptCardProps) => {
	const {
		prompt,
		onClick,
		variant = "catalog",
		isOwner = false,
		onDelete,
	} = props;

	const [isInfoOpen, setIsInfoOpen] = useState(false);
	const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
	const [promptModalMode, setPromptModalMode] = useState<
		"Edit" | "Add" | null
	>(null);

	const tint = useMemo(
		() =>
			TILE_TINTS[
				hashString(prompt.title || prompt.id || "Prompt") %
					TILE_TINTS.length
			],
		[prompt.id, prompt.title],
	);

	const initials = useMemo(
		() => buildInitials(prompt.title || "Prompt", 3),
		[prompt.title],
	);

	const displayTags = useMemo(
		() => (prompt.tags ? prompt.tags.slice().sort() : []),
		[prompt.tags],
	);

	const updatedLine = useMemo(
		() =>
			formatUpdatedAgo(prompt.date_created) || "Updated date unavailable",
		[prompt.date_created],
	);

	const handleCardClick = useCallback(() => {
		onClick(prompt);
	}, [onClick, prompt]);

	const handleInfoOpen = useCallback((e: React.MouseEvent) => {
		e.stopPropagation();
		setIsInfoOpen(true);
	}, []);

	const handleCopyId = useCallback(
		(e: React.MouseEvent) => {
			e.stopPropagation();
			try {
				navigator.clipboard.writeText(prompt.id);
				toast.add({
					type: "success",
					title: "Prompt ID copied to clipboard",
				});
			} catch {
				toast.add({ type: "error", title: "Failed to copy Prompt ID" });
			}
		},
		[prompt.id],
	);

	const handleEdit = useCallback((e: React.MouseEvent) => {
		e.stopPropagation();
		setPromptModalMode("Edit");
	}, []);

	const handleOpenNewTab = useCallback(
		(e: React.MouseEvent) => {
			e.stopPropagation();
			window.open(
				`#/prompt/${prompt.id}`,
				"_blank",
				"noopener,noreferrer",
			);
		},
		[prompt.id],
	);

	const handleDelete = useCallback((e: React.MouseEvent) => {
		e.stopPropagation();
		setIsDeleteModalOpen(true);
	}, []);

	const handleDuplicate = useCallback((e: React.MouseEvent) => {
		e.stopPropagation();
		setPromptModalMode("Add");
	}, []);

	const headerActionClass =
		"bg-background/40 text-foreground hover:bg-background/60";

	// Row variant
	if (variant === "row") {
		return (
			<>
				<div className="bg-card relative w-full rounded-lg border px-4 py-3 shadow-sm transition-shadow hover:shadow-md">
					<div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
						{/* The title is the row's button and its ::after stretches over the row, so the whole row opens the
						    prompt without nesting the copy button (a button inside a button is invalid HTML). */}
						<div className="flex min-w-0 flex-1 items-start gap-3">
							<div
								className={cn(
									"mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-lg",
									tint,
								)}
							>
								<div className="text-foreground text-xs font-semibold">
									{initials}
								</div>
							</div>
							<div className="min-w-0 flex-1">
								<h3 className="text-sm leading-tight font-medium">
									<button
										type="button"
										className="focus-visible:ring-ring block max-w-full cursor-pointer truncate text-left outline-none after:absolute after:inset-0 focus-visible:ring-2"
										onClick={handleCardClick}
									>
										{prompt.title}
									</button>
								</h3>
								<div className="text-muted-foreground mt-1 flex min-w-0 items-center gap-1 text-xs">
									<span className="truncate">
										{prompt.id}
									</span>
									<Tooltip>
										<TooltipTrigger
											render={
												<Button
													variant="ghost"
													size="icon-sm"
													className="relative z-10 h-6 w-6"
													onClick={handleCopyId}
													aria-label="Copy prompt ID"
												/>
											}
										>
											<Copy className="size-3.5" />
										</TooltipTrigger>
										<TooltipContent
											sideOffset={4}
											className="max-w-xs break-words"
										>
											{"Copy prompt ID"}
										</TooltipContent>
									</Tooltip>
								</div>
								{prompt.intent ? (
									<P className="text-muted-foreground mt-2 line-clamp-3 text-sm">
										{prompt.intent}
									</P>
								) : null}
							</div>
						</div>

						<div className="relative z-10 flex shrink-0 flex-col gap-2 md:flex-row md:items-center md:gap-3">
							{displayTags.length > 0 ? (
								<div className="flex flex-wrap items-center gap-1">
									{displayTags.slice(0, 2).map((tag) => (
										<Badge
											key={`${prompt.id}-${tag}`}
											variant="secondary"
											className="text-xs uppercase"
										>
											{tag}
										</Badge>
									))}
									{displayTags.length > 2 ? (
										<span className="text-muted-foreground text-xs">
											+{displayTags.length - 2}
										</span>
									) : null}
								</div>
							) : null}
							<div className="flex flex-col gap-2 md:items-end">
								<div className="text-muted-foreground text-xs">
									{updatedLine}
								</div>
								<div className="flex items-center gap-1">
									<Tooltip>
										<TooltipTrigger
											render={
												<Button
													variant="ghost"
													size="icon-sm"
													onClick={handleOpenNewTab}
													aria-label="Open prompt in new tab"
												/>
											}
										>
											<ExternalLink className="size-4" />
										</TooltipTrigger>
										<TooltipContent
											sideOffset={4}
											className="max-w-xs break-words"
										>{`Open ${prompt.title || "prompt"} in new tab`}</TooltipContent>
									</Tooltip>
									<Tooltip>
										<TooltipTrigger
											render={
												<Button
													variant="ghost"
													size="icon-sm"
													aria-label="View prompt info"
													onClick={handleInfoOpen}
												/>
											}
										>
											<Info className="size-4" />
										</TooltipTrigger>
										<TooltipContent
											sideOffset={4}
											className="max-w-xs break-words"
										>{`View info for ${prompt.title || "prompt"}`}</TooltipContent>
									</Tooltip>
									<DropdownMenu>
										<Tooltip>
											<TooltipTrigger
												render={
													<DropdownMenuTrigger
														render={
															<Button
																variant="ghost"
																size="icon-sm"
																onClick={(e) =>
																	e.stopPropagation()
																}
																aria-label={`Actions for ${prompt.title || "prompt"}`}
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
											>{`Actions for ${prompt.title || "prompt"}`}</TooltipContent>
										</Tooltip>
										<DropdownMenuContent align="end">
											<DropdownMenuItem
												onClick={handleCopyId}
											>
												Copy Prompt ID
											</DropdownMenuItem>
											{isOwner && (
												<DropdownMenuItem
													onClick={handleEdit}
												>
													Edit Prompt
												</DropdownMenuItem>
											)}
											<DropdownMenuItem
												onClick={handleDuplicate}
											>
												Duplicate Prompt
											</DropdownMenuItem>
											{isOwner && (
												<DropdownMenuItem
													onClick={handleDelete}
												>
													Delete Prompt
												</DropdownMenuItem>
											)}
										</DropdownMenuContent>
									</DropdownMenu>
								</div>
							</div>
						</div>
					</div>
				</div>

				{/* Info Modal */}
				<Dialog open={isInfoOpen} onOpenChange={setIsInfoOpen}>
					<DialogContent
						aria-describedby={undefined}
						className="sm:max-w-md"
						onClick={(e) => e.stopPropagation()}
					>
						<DialogHeader>
							<DialogTitle className="text-base leading-6 font-medium">
								{prompt.title}
							</DialogTitle>
						</DialogHeader>
						<div className="flex flex-col gap-3 text-sm">
							{prompt.created_by && (
								<div className="flex justify-between">
									<span className="text-muted-foreground">
										Created by
									</span>
									<span>{prompt.created_by}</span>
								</div>
							)}
							{prompt.date_created && (
								<div className="flex justify-between">
									<span className="text-muted-foreground">
										Date created
									</span>
									<span>{prompt.date_created}</span>
								</div>
							)}
							{prompt.id && (
								<div className="flex justify-between">
									<span className="text-muted-foreground">
										Prompt ID
									</span>
									<span className="max-w-[200px] truncate font-mono text-xs">
										{prompt.id}
									</span>
								</div>
							)}
							{prompt.tags?.length > 0 && (
								<div className="flex flex-col gap-1.5">
									<span className="text-muted-foreground">
										Tags
									</span>
									<div className="flex flex-wrap gap-1">
										{prompt.tags
											.slice()
											.sort()
											.map((tag) => (
												<Badge
													key={tag}
													variant="secondary"
													className="text-xs uppercase"
												>
													{tag}
												</Badge>
											))}
									</div>
								</div>
							)}
							{prompt.context && (
								<div className="flex flex-col gap-1.5">
									<span className="text-muted-foreground">
										Context
									</span>
									<P className="text-xs">{prompt.context}</P>
								</div>
							)}
						</div>
					</DialogContent>
				</Dialog>

				<PromptDeleteModal
					isOpen={isDeleteModalOpen}
					onClose={() => setIsDeleteModalOpen(false)}
					promptId={prompt.id}
					onDelete={() => onDelete?.(prompt)}
				/>

				<PromptModal
					isOpen={promptModalMode !== null}
					prompt={promptModalMode === "Edit" ? prompt.id : undefined}
					onClose={(reload) => {
						setPromptModalMode(null);
						if (reload) {
							window.location.reload();
						}
					}}
					mode={promptModalMode || "Add"}
					initialData={{
						title:
							promptModalMode === "Add"
								? prompt.title
									? `${prompt.title} (Copy)`
									: ""
								: prompt.title || "",
						context: prompt.context || "",
						intent: prompt.intent || "",
						tags: prompt.tags || [],
						global: prompt.global ?? true,
						...(promptModalMode === "Edit"
							? { version: prompt.version }
							: {}),
					}}
				/>
			</>
		);
	}

	// Catalog variant (grid)
	return (
		<div className="w-full min-w-50">
			<Card
				className="bg-card h-full cursor-pointer gap-2 overflow-hidden rounded-xl border p-0 shadow-sm transition-shadow hover:shadow-md"
				onClick={handleCardClick}
			>
				{/* Header with gradient */}
				<div className={cn("relative h-18 w-full", tint)}>
					<div className="text-foreground flex h-full items-center justify-center text-base font-semibold">
						{initials}
					</div>
					<div className="absolute top-1/2 right-3 flex -translate-y-1/2 items-center gap-2">
						<DropdownMenu>
							<Tooltip>
								<TooltipTrigger
									render={
										<DropdownMenuTrigger
											render={
												<Button
													variant="ghost"
													size="icon-sm"
													className={
														headerActionClass
													}
													onClick={(e) =>
														e.stopPropagation()
													}
													aria-label={`Actions for ${prompt.title || "prompt"}`}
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
								>{`Actions for ${prompt.title || "prompt"}`}</TooltipContent>
							</Tooltip>
							<DropdownMenuContent align="end">
								<DropdownMenuItem onClick={handleCopyId}>
									Copy Prompt ID
								</DropdownMenuItem>
								{isOwner && (
									<DropdownMenuItem onClick={handleEdit}>
										Edit Prompt
									</DropdownMenuItem>
								)}
								<DropdownMenuItem onClick={handleDuplicate}>
									Duplicate Prompt
								</DropdownMenuItem>
								{isOwner && (
									<DropdownMenuItem onClick={handleDelete}>
										Delete Prompt
									</DropdownMenuItem>
								)}
							</DropdownMenuContent>
						</DropdownMenu>
					</div>
				</div>

				{/* Content */}
				<div className="bg-card flex flex-1 flex-col">
					<CardContent className="flex flex-1 flex-col gap-1.5 px-3 pt-2.5 pb-3">
						<h3 className="line-clamp-2 text-sm leading-snug font-medium">
							{prompt.title}
						</h3>
						<div className="text-muted-foreground text-xs">
							{updatedLine}
						</div>
						{prompt.intent ? (
							<P className="text-muted-foreground line-clamp-3 text-xs">
								{prompt.intent}
							</P>
						) : null}
						{displayTags.length > 0 ? (
							<div className="mt-auto flex min-w-0 flex-wrap items-center gap-1 overflow-hidden">
								{displayTags.slice(0, 4).map((tag) => (
									<Badge
										key={`${prompt.id}-${tag}`}
										variant="secondary"
										className="text-xs uppercase"
									>
										{tag}
									</Badge>
								))}
								{displayTags.length > 4 ? (
									<span className="text-muted-foreground text-xs">
										+{displayTags.length - 4}
									</span>
								) : null}
							</div>
						) : null}
					</CardContent>

					{/* Footer */}
					<div className="border-t" />
					<CardFooter className="px-3 pt-0.5 pb-3">
						<div className="flex w-full items-center gap-2">
							<Tooltip>
								<TooltipTrigger
									render={
										<Button
											variant="outline"
											size="sm"
											className="h-auto w-1/2 px-0 py-1.5 text-xs"
											onClick={handleOpenNewTab}
										/>
									}
								>
									Open
									<ExternalLink className="size-4" />
								</TooltipTrigger>
								<TooltipContent
									sideOffset={4}
									className="max-w-xs break-words"
								>{`Open ${prompt.title || "prompt"} in new tab`}</TooltipContent>
							</Tooltip>
							<Tooltip>
								<TooltipTrigger
									render={
										<Button
											variant="outline"
											size="sm"
											className="h-auto w-1/2 px-0 py-1.5 text-xs"
											aria-label="View prompt info"
											onClick={handleInfoOpen}
										/>
									}
								>
									Info
									<Info className="size-4" />
								</TooltipTrigger>
								<TooltipContent
									sideOffset={4}
									className="max-w-xs break-words"
								>{`View info for ${prompt.title || "prompt"}`}</TooltipContent>
							</Tooltip>
						</div>
					</CardFooter>
				</div>
			</Card>

			{/* Info Modal */}
			<Dialog open={isInfoOpen} onOpenChange={setIsInfoOpen}>
				<DialogContent
					aria-describedby={undefined}
					className="sm:max-w-md"
					onClick={(e) => e.stopPropagation()}
				>
					<DialogHeader>
						<DialogTitle className="text-base leading-6 font-medium">
							{prompt.title}
						</DialogTitle>
					</DialogHeader>
					<div className="flex flex-col gap-3 text-sm">
						{prompt.created_by && (
							<div className="flex justify-between">
								<span className="text-muted-foreground">
									Created by
								</span>
								<span>{prompt.created_by}</span>
							</div>
						)}
						{prompt.date_created && (
							<div className="flex justify-between">
								<span className="text-muted-foreground">
									Date created
								</span>
								<span>{prompt.date_created}</span>
							</div>
						)}
						{prompt.id && (
							<div className="flex justify-between">
								<span className="text-muted-foreground">
									Prompt ID
								</span>
								<span className="max-w-[200px] truncate font-mono text-xs">
									{prompt.id}
								</span>
							</div>
						)}
						{prompt.tags?.length > 0 && (
							<div className="flex flex-col gap-1.5">
								<span className="text-muted-foreground">
									Tags
								</span>
								<div className="flex flex-wrap gap-1">
									{prompt.tags
										.slice()
										.sort()
										.map((tag) => (
											<Badge
												key={tag}
												variant="secondary"
												className="text-xs uppercase"
											>
												{tag}
											</Badge>
										))}
								</div>
							</div>
						)}
						{prompt.context && (
							<div className="flex flex-col gap-1.5">
								<span className="text-muted-foreground">
									Context
								</span>
								<P className="text-xs">{prompt.context}</P>
							</div>
						)}
					</div>
				</DialogContent>
			</Dialog>

			<PromptDeleteModal
				isOpen={isDeleteModalOpen}
				onClose={() => setIsDeleteModalOpen(false)}
				promptId={prompt.id}
				onDelete={() => onDelete?.(prompt)}
			/>

			<PromptModal
				isOpen={promptModalMode !== null}
				prompt={promptModalMode === "Edit" ? prompt.id : undefined}
				onClose={(reload) => {
					setPromptModalMode(null);
					if (reload) {
						window.location.reload();
					}
				}}
				mode={promptModalMode || "Add"}
				initialData={{
					title:
						promptModalMode === "Add"
							? prompt.title
								? `${prompt.title} (Copy)`
								: ""
							: prompt.title || "",
					context: prompt.context || "",
					intent: prompt.intent || "",
					tags: prompt.tags || [],
					global: prompt.global ?? true,
					...(promptModalMode === "Edit"
						? { version: prompt.version }
						: {}),
				}}
			/>
		</div>
	);
};
