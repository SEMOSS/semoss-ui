import { SearchIcon, XIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { useIteratorPixel } from "@semoss/sdk/react";
import { Button } from "@semoss/ui/button";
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
import { Muted } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import type { App, SkillConfig } from "../../types";
import { MCPCard } from "../mcp/mcp-card";
import { engineProjectToMCP } from "../mcp/mcp-utils";
import { useScrollAreaViewport } from "../use-scroll-area-viewport";

interface SkillSelectorProps {
	/** Selected skills */
	values: SkillConfig[];

	/** Track if disabled */
	disabled?: boolean;

	/** Callback fired when the selected skills change */
	onChange: (values: SkillConfig[]) => void;

	/** Extra classes appended to the outer wrapper (e.g. for sizing) */
	className?: string;

	/** When false, hides skills tagged SYSTEM. Defaults to true (show all). */
	showSystemSkills?: boolean;
}

/**
 * Renders the SkillSelector component for attaching skills to an agent.
 */
export const SkillSelector: React.FC<SkillSelectorProps> = ({
	values,
	disabled,
	onChange,
	className,
	showSystemSkills = true,
}) => {
	const { t } = useTranslation("mcp");
	const [search, setSearch] = useState<string>("");

	const debouncedSearch = useDebouncedValue(search, 500);

	// track the selected ones by id
	const selected = values.reduce(
		(acc, curr) => {
			acc[curr.id] = curr;
			return acc;
		},
		{} as Record<string, SkillConfig>,
	);

	/**
	 * Get all of the skills with lazy loading
	 */
	const hasSystemTag = (tag: string | string[] | undefined): boolean => {
		if (!tag) return false;
		return Array.isArray(tag) ? tag.includes("SYSTEM") : tag === "SYSTEM";
	};

	const getSkills = useIteratorPixel<
		(App & { tag?: string | string[] })[],
		App
	>(
		(limit, offset) =>
			`META | MyProjects(${debouncedSearch ? `filterWord=${JSON.stringify(debouncedSearch)}, ` : ""}metaKeys=["tag"], projectType=["SKILL"], limit=[${limit}], offset=[${offset}])`,
		(response) => (response.length < 25 ? -1 : Infinity),
		(response) =>
			response.filter(
				(item) => showSystemSkills || !hasSystemTag(item.tag),
			),
		{ limit: 25 },
		[debouncedSearch, showSystemSkills],
	);

	/**
	 * Setup infinite scroll for the skill list
	 */
	const { setScroll } = useInfiniteScroll({
		disabled: getSkills.isLoading || !getSkills.hasMore,
		onNext: () => {
			getSkills.next();
		},
	});
	const scrollRef = useScrollAreaViewport(setScroll);

	/**
	 * Toggle a skill selection
	 */
	const onSelect = (skill: SkillConfig) => {
		if (Object.hasOwn(selected, skill.id)) {
			onChange(values.filter((s) => s.id !== skill.id));
		} else {
			onChange([...values, skill]);
		}
	};

	const isEmpty =
		!getSkills.isLoading &&
		getSkills.data.length === 0 &&
		values.length === 0;

	return (
		<div
			className={cn(
				surfaceVariants({ material: "card" }),
				"flex w-full flex-col overflow-hidden rounded-2xl",
				isEmpty ? "h-auto" : cn("h-full min-h-0", className),
			)}
		>
			<div className="border-border bg-muted flex w-full shrink-0 flex-row gap-2 border-b p-4">
				<InputGroup>
					<InputGroupInput
						placeholder={t("selector.search")}
						value={search}
						disabled={disabled || getSkills.isLoading}
						onChange={(e) => setSearch(e.target.value)}
					/>
					<InputGroupAddon>
						<SearchIcon />
					</InputGroupAddon>
				</InputGroup>
			</div>

			<ScrollArea className="min-h-0 w-full flex-1" ref={scrollRef}>
				{getSkills.isLoading && (
					<div className="flex h-64 w-full items-center justify-center">
						<Spinner />
					</div>
				)}
				{!getSkills.isLoading && getSkills.data.length === 0 && (
					<div className="flex h-24 w-full items-center justify-center">
						<Muted>{t("selector.noSkillsFound")}</Muted>
					</div>
				)}
				{!getSkills.isLoading && getSkills.data.length !== 0 && (
					<div className="grid grid-cols-1 gap-4 p-4 md:grid-cols-2 lg:grid-cols-3">
						{getSkills.data.map((skill) => {
							const mcp = engineProjectToMCP(skill);
							return (
								<MCPCard
									key={mcp.id}
									m={mcp}
									typeLabel="Skill"
									selected={Object.hasOwn(selected, mcp.id)}
									effectivePermission={mcp.permission}
									onClick={() =>
										onSelect({ id: mcp.id, name: mcp.name })
									}
								/>
							);
						})}
					</div>
				)}
			</ScrollArea>
			{values.length > 0 && (
				<ScrollArea className="w-full shrink-0 whitespace-nowrap">
					<ScrollBar orientation="horizontal" />
					<div className="flex space-x-2 p-4">
						{values.map((skill) => (
							<div
								key={skill.id}
								className="border-border bg-card text-card-foreground inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-xs"
								title={skill.name}
							>
								<span className="max-w-40 truncate">
									{skill.name}
								</span>
								<Button
									className="-me-0.5"
									type="button"
									variant="ghost"
									size="icon-sm"
									disabled={disabled}
									onClick={() => onSelect(skill)}
								>
									<XIcon />
								</Button>
							</div>
						))}
					</div>
				</ScrollArea>
			)}
		</div>
	);
};
