import {
	Bot,
	Braces,
	Database,
	FolderOpen,
	FunctionSquare,
	ListTree,
	Network,
	Search,
	SlidersHorizontal,
	Sparkles,
	Variable,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { Input } from "@semoss/ui/input";
import { PopoverDescription, PopoverTitle } from "@semoss/ui/popover";
import { getAutomationNodeDefinitions } from "../../domain/automation-node-catalog";
import type {
	AutomationNodeCategory,
	AutomationWorkflowNodeType,
} from "../../domain/automation-workflow.types";
import { getWorkflowNodeDisplay } from "../../domain/automation-workflow-display";

interface AddNodeMenuProps {
	onSelect: (type: AutomationWorkflowNodeType) => void;
	/** Restricts the catalog for a nested surface such as a loop body. */
	nodeFilter?: (type: AutomationWorkflowNodeType) => boolean;
	/** The accessible name; defaults to "Add a Step". */
	title?: string;
	/** The accessible description; defaults to a prompt to choose a step. */
	description?: string;
}

const CATEGORY_ORDER: readonly AutomationNodeCategory[] = [
	"trigger",
	"database",
	"model",
	"agent",
	"storage",
	"data",
	"vector",
	"function",
	"app",
	"control",
	"developer",
];

/**
 * Extra search terms per node, for words a user reasonably types that the
 * server-owned label and description do not contain. The decision node is
 * labelled "Decision", so the keywords that describe what it actually does
 * would otherwise match nothing.
 */
const SEARCH_ALIASES: Partial<Record<AutomationWorkflowNodeType, string>> = {
	"control.if": "if elif else condition conditional branch",
	"control.jev": "jev typesafe ai decision route branch classify",
	"control.loop": "loop for each batch repeat iterate iterator",
};

/** English fallbacks for the group headings; `addStep.categories.*` carries the translations. */
const CATEGORY_LABELS: Record<AutomationNodeCategory, string> = {
	trigger: "Trigger",
	database: "Database",
	model: "AI Models",
	agent: "Agents",
	storage: "Storage",
	data: "Data",
	vector: "Vector",
	function: "Functions",
	app: "Apps",
	control: "Flow Control",
	developer: "Developer",
};

const CATEGORY_ICONS: Record<AutomationNodeCategory, typeof Database> = {
	trigger: Braces,
	database: Database,
	model: Sparkles,
	agent: Bot,
	storage: FolderOpen,
	data: ListTree,
	vector: Network,
	function: FunctionSquare,
	app: Variable,
	control: SlidersHorizontal,
	developer: Braces,
};

/**
 * The body of the add-step Popover (296x336): a search pill over the node groups. The host
 * supplies the `PopoverContent` frame and its padding, so this fills it with no padding of its own.
 */
export function AddNodeMenu({
	onSelect,
	nodeFilter,
	title,
	description,
}: AddNodeMenuProps) {
	const { t } = useTranslation("agent", { keyPrefix: "automation" });
	const [query, setQuery] = useState("");
	const normalizedQuery = query.trim().toLowerCase();
	const nodeDefinitions = getAutomationNodeDefinitions();
	const entriesByCategory = useMemo(
		() =>
			CATEGORY_ORDER.map((category) => ({
				category,
				entries: nodeDefinitions.filter((node) => {
					if (
						node.category !== category ||
						node.type === "trigger.start" ||
						(nodeFilter && !nodeFilter(node.type))
					) {
						return false;
					}
					if (!normalizedQuery) return true;
					const alias = SEARCH_ALIASES[node.type] ?? "";
					return `${node.label} ${node.description} ${alias}`
						.toLowerCase()
						.includes(normalizedQuery);
				}),
			})).filter(({ entries }) => entries.length > 0),
		[nodeDefinitions, nodeFilter, normalizedQuery],
	);

	return (
		<>
			<PopoverTitle className="sr-only">
				{title ?? t("addStep.title", { defaultValue: "Add a Step" })}
			</PopoverTitle>
			<PopoverDescription className="sr-only">
				{description ??
					t("addStep.description", {
						defaultValue: "Choose a step for this automation.",
					})}
			</PopoverDescription>
			<div className="relative shrink-0">
				<Search
					className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2"
					aria-hidden
				/>
				<Input
					autoFocus
					value={query}
					onChange={(event) => setQuery(event.target.value)}
					placeholder={t("addStep.search", {
						defaultValue: "Search steps",
					})}
					aria-label={t("addStep.search", {
						defaultValue: "Search steps",
					})}
					className="rounded-full pl-8"
				/>
			</div>
			<div className="-mx-1 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-1">
				{entriesByCategory.length === 0 ? (
					<p className="text-muted-foreground px-1 py-6 text-center text-xs">
						{t("addStep.empty", {
							defaultValue: "No steps match your search.",
						})}
					</p>
				) : null}
				{entriesByCategory.map(({ category, entries }) => {
					const CategoryIcon = CATEGORY_ICONS[category];
					return (
						<section key={category} className="flex flex-col">
							<p className="text-muted-foreground flex h-6 items-center gap-1.5 px-1 text-xs font-medium">
								<CategoryIcon
									className="size-3.5"
									aria-hidden
								/>
								{t(`addStep.categories.${category}`, {
									defaultValue: CATEGORY_LABELS[category],
								})}
							</p>
							{entries.map((node) => {
								const NodeIcon = getWorkflowNodeDisplay(
									node.type,
								).icon;
								return (
									<button
										key={node.type}
										type="button"
										title={node.description}
										onClick={() => onSelect(node.type)}
										className="hover:bg-accent focus-visible:ring-ring/50 flex h-8 w-full items-center gap-2 rounded-lg px-1 text-left text-sm font-medium outline-hidden focus-visible:ring-2"
									>
										<span className="bg-muted text-foreground flex size-6 shrink-0 items-center justify-center rounded-md">
											<NodeIcon
												className="size-3.5"
												aria-hidden
											/>
										</span>
										<span className="min-w-0 truncate">
											{node.label}
										</span>
									</button>
								);
							})}
						</section>
					);
				})}
			</div>
		</>
	);
}
