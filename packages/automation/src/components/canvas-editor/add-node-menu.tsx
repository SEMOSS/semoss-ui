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
import { Input } from "@semoss/ui/input";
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
	title?: string;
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

const CATEGORY_META: Record<
	AutomationNodeCategory,
	{ label: string; icon: typeof Database }
> = {
	trigger: { label: "Trigger", icon: Braces },
	database: { label: "Database", icon: Database },
	model: { label: "AI Models", icon: Sparkles },
	agent: { label: "Agents", icon: Bot },
	storage: { label: "Storage", icon: FolderOpen },
	data: { label: "Data", icon: ListTree },
	vector: { label: "Vector", icon: Network },
	function: { label: "Functions", icon: FunctionSquare },
	app: { label: "Apps", icon: Variable },
	control: { label: "Flow Control", icon: SlidersHorizontal },
	developer: { label: "Developer", icon: Braces },
};

export function AddNodeMenu({
	onSelect,
	nodeFilter,
	title = "Add a workflow node",
	description = "Choose a step for this automation.",
}: AddNodeMenuProps) {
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
			})),
		[nodeDefinitions, nodeFilter, normalizedQuery],
	);

	return (
		<div className="flex h-full min-h-0 flex-col p-5">
			<div className="mb-4">
				<div>
					<p className="text-sm font-medium">{title}</p>
					<p className="text-muted-foreground text-xs">
						{description}
					</p>
				</div>
				<div className="relative mt-4">
					<Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
					<Input
						autoFocus
						value={query}
						onChange={(event) => setQuery(event.target.value)}
						placeholder="Search nodes"
						className="pl-9"
					/>
				</div>
			</div>
			<div className="min-h-0 flex-1 space-y-5 overflow-y-auto pr-1">
				{entriesByCategory.map(({ category, entries }) => {
					if (entries.length === 0) return null;
					const Icon = CATEGORY_META[category].icon;
					return (
						<section key={category}>
							<div className="text-muted-foreground mb-2 flex items-center gap-2">
								<Icon className="size-3.5" aria-hidden />
								<p className="text-xs font-medium tracking-wide uppercase">
									{CATEGORY_META[category].label}
								</p>
							</div>
							<div className="space-y-2">
								{entries.map((node) => {
									const NodeIcon = getWorkflowNodeDisplay(
										node.type,
									).icon;
									return (
										<button
											key={node.type}
											type="button"
											onClick={() => onSelect(node.type)}
											className="hover:border-primary hover:bg-muted/40 flex w-full items-start gap-3 rounded-lg border p-3 text-left transition-colors"
										>
											<span className="bg-muted text-primary flex size-8 shrink-0 items-center justify-center rounded-md">
												<NodeIcon
													className="size-4"
													aria-hidden
												/>
											</span>
											<span className="min-w-0 space-y-1">
												<span className="block text-sm font-medium">
													{node.label}
												</span>
												<span className="text-muted-foreground block text-xs">
													{node.description}
												</span>
											</span>
										</button>
									);
								})}
							</div>
						</section>
					);
				})}
			</div>
		</div>
	);
}
