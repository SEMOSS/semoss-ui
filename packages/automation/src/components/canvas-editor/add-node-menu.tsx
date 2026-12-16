import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupInput,
} from "@semoss/ui/input-group";
import { PopoverDescription, PopoverTitle } from "@semoss/ui/popover";
import { cn } from "@semoss/ui/utils";
import { getAutomationNodeDefinitions } from "../../domain/automation-node-catalog";
import type {
	AutomationNodeCategory,
	AutomationWorkflowNodeType,
} from "../../domain/automation-workflow.types";
import { getWorkflowNodeDisplay } from "../../domain/automation-workflow-display";
import { stepToneTile } from "./step-tone-tile";

interface AddNodeMenuProps {
	onSelect: (type: AutomationWorkflowNodeType) => void;
	/** Restricts the catalog for a nested surface such as a loop body. */
	nodeFilter?: (type: AutomationWorkflowNodeType) => boolean;
	/** The menu's visible title; defaults to "Add a step". */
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

/**
 * The body of the add-step Popover (296x336), as the board draws it: a title, a search pill, then
 * the node groups under uppercase overlines, each step a two-line row on its tinted icon tile. The host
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
			<PopoverTitle className="shrink-0 px-1.5 pt-0.5 text-sm">
				{title ?? t("addStep.title", { defaultValue: "Add a step" })}
			</PopoverTitle>
			<PopoverDescription className="sr-only">
				{description ??
					t("addStep.description", {
						defaultValue: "Choose a step for this automation.",
					})}
			</PopoverDescription>
			<InputGroup className="shrink-0">
				<InputGroupAddon>
					<Search aria-hidden />
				</InputGroupAddon>
				<InputGroupInput
					autoFocus
					value={query}
					onChange={(event) => setQuery(event.target.value)}
					placeholder={t("addStep.search", {
						defaultValue: "Search steps",
					})}
					aria-label={t("addStep.search", {
						defaultValue: "Search steps",
					})}
				/>
			</InputGroup>
			<div className="-mx-1 flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-1">
				{entriesByCategory.length === 0 ? (
					<p className="text-muted-foreground px-1 py-6 text-center text-xs">
						{t("addStep.empty", {
							defaultValue: "No steps match your search.",
						})}
					</p>
				) : null}
				{entriesByCategory.map(({ category, entries }) => (
					<section key={category} className="flex flex-col">
						<p className="text-muted-foreground px-1.5 pt-1 pb-0.5 text-xs font-medium tracking-wider uppercase">
							{t(`addStep.categories.${category}`, {
								defaultValue: CATEGORY_LABELS[category],
							})}
						</p>
						{entries.map((node) => {
							const display = getWorkflowNodeDisplay(node.type);
							const NodeIcon = display.icon;
							return (
								<button
									key={node.type}
									type="button"
									onClick={() => onSelect(node.type)}
									className="hover:bg-popover focus-visible:bg-popover flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left outline-hidden hover:shadow-sm focus-visible:shadow-sm"
								>
									<span
										aria-hidden
										className={cn(
											"flex size-7 shrink-0 items-center justify-center rounded-xl",
											stepToneTile(display.tone),
										)}
									>
										<NodeIcon className="size-3.5" />
									</span>
									<span className="min-w-0 flex-1">
										<span className="block truncate text-sm font-medium">
											{node.label}
										</span>
										{node.description ? (
											<span className="text-muted-foreground block truncate text-xs">
												{node.description}
											</span>
										) : null}
									</span>
								</button>
							);
						})}
					</section>
				))}
			</div>
		</>
	);
}
