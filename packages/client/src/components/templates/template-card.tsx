import { Sparkles, Tag } from "lucide-react";
import { AppCatalogAvatar } from "@semoss/shared";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import { Card, CardContent } from "@semoss/ui/card";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { P } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import { formatLocalDateTime } from "@semoss/utility/date";
import { formatToDataTestId } from "@semoss/utility/text";
import { getTagBadgeStyle } from "@/utility";

interface TemplateCardProps extends React.ComponentProps<typeof Card> {
	/** Unique template / project ID */
	id?: string;
	/** Display name */
	name: string;
	/** Associated description */
	description: string;
	/** Image URL */
	image: string;
	/** Date last edited (UTC timestamp) */
	dateLastEdited: string;
	/** Tags for the item */
	tags: string[];
	/** Callback when "Use Template" action is clicked directly on card */
	onUseTemplate?: (id: string) => void;
}

export const TemplateCard = ({
	name,
	description,
	id = "",
	dateLastEdited,
	tags,
	image,
	className,
	onUseTemplate,
	...cardProps
}: TemplateCardProps) => {
	const localDate = formatLocalDateTime(dateLastEdited);

	return (
		<Card
			{...cardProps}
			className={cn(
				"flex h-full flex-col gap-0 overflow-hidden p-0 transition-all",
				className,
			)}
			data-testid={formatToDataTestId(`TemplateCard-${id}`)}
		>
			{/* Large visual header / cover banner */}
			<div className="bg-muted relative h-48 w-full overflow-hidden border-b">
				{image ? (
					<img
						src={image}
						alt={name}
						className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
					/>
				) : (
					<div className="from-primary/10 via-background to-secondary/30 relative flex h-full w-full items-center justify-center overflow-hidden bg-linear-to-br">
						<div className="absolute inset-0 bg-[radial-gradient(#e5e7eb_1px,transparent_1px)] bg-size-[16px_16px] opacity-40 dark:bg-[radial-gradient(#1f2937_1px,transparent_1px)]" />
						<AppCatalogAvatar
							projectId={id}
							name={name}
							className="size-16 rounded-xl text-xl shadow-sm transition-transform duration-300 group-hover:scale-110"
						/>
					</div>
				)}

				<div className="absolute top-2.5 right-2.5">
					<Badge
						variant="secondary"
						className="bg-background/90 text-xs font-medium"
					>
						Template
					</Badge>
				</div>
			</div>

			<CardContent className="flex flex-1 flex-col gap-2.5 p-4">
				<P
					className="line-clamp-1 text-base font-semibold"
					title={name}
				>
					{name}
				</P>

				<P className="text-muted-foreground line-clamp-2 min-h-[40px] text-sm">
					{description ||
						"No description provided for this template."}
				</P>

				{tags && tags.length > 0 && (
					<div className="mt-auto pt-1">
						<div className="flex min-w-0 flex-wrap items-center gap-1.5">
							{tags.slice(0, 2).map((tag) => (
								<Badge
									key={tag}
									variant="outline"
									title={tag}
									style={getTagBadgeStyle(tag)}
								>
									<span className="max-w-[18ch] truncate px-1.5 text-xs font-medium">
										{tag}
									</span>
								</Badge>
							))}
							{tags.length > 2 && (
								<Tooltip>
									<TooltipTrigger
										render={
											<Badge
												variant="outline"
												className="flex cursor-pointer items-center gap-1"
											/>
										}
									>
										<Tag className="size-3" />
										{tags.length - 2}
									</TooltipTrigger>
									<TooltipContent>
										<span className="max-w-[300px]">
											{tags.slice(2).join(", ")}
										</span>
									</TooltipContent>
								</Tooltip>
							)}
						</div>
					</div>
				)}
			</CardContent>

			<div className="flex items-center justify-between border-t px-4 py-2.5">
				<span className="text-muted-foreground text-xs">
					{localDate || "Recently updated"}
				</span>

				{onUseTemplate && (
					<Button
						size="sm"
						variant="default"
						className="h-8 gap-1.5 px-3 text-xs"
						onClick={(e) => {
							e.preventDefault();
							e.stopPropagation();
							onUseTemplate(id);
						}}
					>
						<Sparkles className="size-3.5" />
						Use Template
					</Button>
				)}
			</div>
		</Card>
	);
};
