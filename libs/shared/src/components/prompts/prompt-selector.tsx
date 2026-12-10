import { SearchIcon, SquareArrowOutUpRightIcon, XIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { useIteratorPixel } from "@semoss/sdk/react";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import { Checkbox } from "@semoss/ui/checkbox";
import {
	Field,
	FieldContent,
	FieldDescription,
	FieldLabel,
	FieldTitle,
} from "@semoss/ui/field";
import { useDebouncedValue } from "@semoss/ui/hooks/use-debounced-value";
import { useInfiniteScroll } from "@semoss/ui/hooks/use-infinite-scroll";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupInput,
} from "@semoss/ui/input-group";
import { ScrollArea, ScrollBar } from "@semoss/ui/scroll-area";
import { Spinner } from "@semoss/ui/spinner";
import { surfaceVariants } from "@semoss/ui/surface";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { Muted } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import type { Prompt } from "../../types";
import { useScrollAreaViewport } from "../use-scroll-area-viewport";

interface PromptSelectorProps {
	/** Selected prompt IDs */
	values: string[];

	/** Track if disabled */
	disabled?: boolean;

	/**
	 * Callback fired when the selected prompt IDs change. `titles` maps each
	 * selected id to its title when the prompt has been loaded, so callers
	 * that only store ids can still render names.
	 */
	onChange: (values: string[], titles: Record<string, string>) => void;

	/** Extra classes appended to the outer wrapper (e.g. for sizing) */
	className?: string;

	/**
	 * Optional callback to generate an external platform URL for each Prompt.
	 * When provided, an external link icon is shown next to each prompt.
	 */
	getPlatformUrl?: (prompt: Prompt) => string;
}

/**
 * Renders the PromptSelector component for selecting prompts
 */
export const PromptSelector: React.FC<PromptSelectorProps> = ({
	values,
	disabled,
	onChange,
	className,
	getPlatformUrl,
}) => {
	const { t } = useTranslation("prompts");
	const [search, setSearch] = useState<string>("");

	const debouncedSearch = useDebouncedValue(search, 500);

	// track selected by id
	const selected = new Set(values);

	/**
	 * Get all of the prompts with lazy loading
	 */
	const getPrompts = useIteratorPixel<Prompt[], Prompt>(
		(limit, offset) =>
			`META | ListPrompt(${debouncedSearch ? `filters=[Filter( (PROMPT__TITLE ?like "${debouncedSearch}") )], ` : ""}limit=[${limit}], offset=[${offset}])`,
		(response) => {
			if (response.length < 25) {
				return -1;
			}

			return Infinity;
		},
		(response) => {
			return response.filter((p) => p.global);
		},
		{
			limit: 25,
		},
		[debouncedSearch],
	);

	/**
	 * Setup infinite scroll for the prompt list
	 */
	const { setScroll } = useInfiniteScroll({
		disabled: getPrompts.isLoading || !getPrompts.hasMore,
		onNext: () => {
			getPrompts.next();
		},
	});
	const scrollRef = useScrollAreaViewport(setScroll);

	/**
	 * Build a lookup of id -> title from loaded data for badge display
	 */
	const titleMap = useMemo(() => {
		const map = new Map<string, string>();
		for (const p of getPrompts.data) {
			map.set(p.id, p.title);
		}
		return map;
	}, [getPrompts.data]);

	/**
	 * Emit the next selection along with the titles known for it
	 */
	const emitChange = (next: string[]) => {
		const titles: Record<string, string> = {};
		for (const id of next) {
			const title = titleMap.get(id);
			if (title) titles[id] = title;
		}
		onChange(next, titles);
	};

	/**
	 * Toggle a prompt selection
	 */
	const onSelect = (prompt: Prompt) => {
		if (selected.has(prompt.id)) {
			emitChange(values.filter((id) => id !== prompt.id));
		} else {
			emitChange([...values, prompt.id]);
		}
	};

	const isEmpty =
		!getPrompts.isLoading &&
		getPrompts.data.length === 0 &&
		values.length === 0;

	return (
		<div
			className={cn(
				surfaceVariants({ material: "card" }),
				"flex w-full flex-col overflow-hidden rounded-2xl",
				isEmpty ? "h-auto" : cn("h-full min-h-0", className),
			)}
		>
			<div className="border-border bg-muted flex w-full shrink-0 flex-row gap-2 p-4">
				<InputGroup>
					<InputGroupInput
						placeholder={t("selector.searchPlaceholder")}
						value={search}
						disabled={disabled || getPrompts.isLoading}
						onChange={(e) => setSearch(e.target.value)}
					/>
					<InputGroupAddon>
						<SearchIcon />
					</InputGroupAddon>
				</InputGroup>
			</div>

			<ScrollArea className="min-h-0 w-full flex-1" ref={scrollRef}>
				{getPrompts.isLoading && (
					<div className="flex h-64 w-full items-center justify-center">
						<Spinner />
					</div>
				)}
				{!getPrompts.isLoading && getPrompts.data.length === 0 && (
					<div className="flex h-24 w-full items-center justify-center">
						<Muted>{t("selector.noPrompts")}</Muted>
					</div>
				)}
				{!getPrompts.isLoading && getPrompts.data.length !== 0 && (
					<div className="grid grid-cols-1 gap-4 p-4 md:grid-cols-2">
						{getPrompts.data.map((prompt) => {
							const isSelected = selected.has(prompt.id);

							return (
								<FieldLabel
									key={prompt.id}
									className="col-span-1"
								>
									<Field
										orientation="horizontal"
										className="pb-2!"
									>
										<FieldContent>
											<FieldTitle
												className="line-clamp-1"
												title={prompt.title}
											>
												{prompt.title}
											</FieldTitle>
											{prompt.context && (
												<FieldDescription
													className="line-clamp-2"
													title={prompt.context}
												>
													{prompt.context}
												</FieldDescription>
											)}
										</FieldContent>

										<Checkbox
											disabled={disabled}
											checked={isSelected}
											onCheckedChange={() => {
												onSelect(prompt);
											}}
										/>
									</Field>
									{getPlatformUrl && (
										<div className="flex w-full flex-row justify-end px-4 pb-4">
											<Tooltip>
												<TooltipTrigger
													render={
														<a
															target="_blank"
															href={getPlatformUrl(
																prompt,
															)}
															rel="noopener"
														/>
													}
												>
													<SquareArrowOutUpRightIcon className="size-4" />
												</TooltipTrigger>
												<TooltipContent>
													{t("selector.viewDetails")}
												</TooltipContent>
											</Tooltip>
										</div>
									)}
								</FieldLabel>
							);
						})}
					</div>
				)}
			</ScrollArea>
			{values.length > 0 && (
				<ScrollArea className="w-full shrink-0 whitespace-nowrap">
					<ScrollBar orientation="horizontal" />
					<div className="flex space-x-2 p-4">
						{values.map((id) => {
							const title = titleMap.get(id) || id;
							return (
								<Badge
									key={id}
									variant="secondary"
									className="text-sm"
									title={title}
								>
									<div className="w-32 truncate">{title}</div>
									<Button
										className="ms-1"
										type="button"
										variant="ghost"
										size="icon-sm"
										disabled={disabled}
										onClick={() => {
											emitChange(
												values.filter((v) => v !== id),
											);
										}}
									>
										<XIcon />
									</Button>
								</Badge>
							);
						})}
					</div>
				</ScrollArea>
			)}
		</div>
	);
};
