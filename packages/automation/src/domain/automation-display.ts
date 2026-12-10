import {
	Archive,
	Bolt,
	Clock,
	Cpu,
	Database,
	GitBranch,
	LayoutGrid,
	ListTree,
	type LucideIcon,
	Play,
	Repeat2,
	Sigma,
} from "lucide-react";
import { CATALOG_TYPE_CHART, type CatalogChartType } from "@semoss/shared";
import type { FlowTone } from "@semoss/ui/flow";
import { formatDurationMs } from "@semoss/utility/date";
import type { AutomationNode, AutomationNodeType } from "./automation.types";

/**
 * The chart tone for a catalog type, from the shared chart-type map, so a step reads in the same
 * colour as the catalog entry it calls (a database step is the Database colour).
 */
function catalogTone(type: CatalogChartType): FlowTone {
	return `chart-${CATALOG_TYPE_CHART[type]}` as FlowTone;
}

const STEP_TYPES: {
	type: AutomationNodeType;
	label: string;
	description: string;
	icon: LucideIcon;
	/** Text class colouring the step's icon. */
	color: string;
	/** Chart slot for the step's icon tile. */
	tone: FlowTone;
}[] = [
	{
		type: "database-engine",
		label: "Query Database",
		description: "Run a query or write against a connected database",
		icon: Database,
		color: "text-chart-2",
		tone: catalogTone("DATABASE"),
	},
	{
		type: "model-engine",
		label: "Ask AI",
		description: "Send a prompt to an AI model and get a response",
		icon: Cpu,
		color: "text-chart-10",
		tone: catalogTone("MODEL"),
	},
	{
		type: "vector-engine",
		label: "Search Documents",
		description: "Find relevant documents using semantic search",
		icon: Bolt,
		color: "text-chart-3",
		tone: catalogTone("VECTOR"),
	},
	{
		type: "storage-engine",
		label: "File Storage",
		description: "Upload, download, or list files in cloud storage",
		icon: Archive,
		color: "text-chart-9",
		tone: catalogTone("STORAGE"),
	},
	{
		type: "function-engine",
		label: "Run Function",
		description: "Call a custom function or external API",
		icon: Sigma,
		color: "text-chart-4",
		tone: catalogTone("FUNCTION"),
	},
	{
		type: "data",
		label: "Extract Value",
		description: "Read one value from JSON, XML, or a downloaded file",
		icon: ListTree,
		color: "text-chart-1",
		tone: catalogTone("INSIGHT"),
	},
	{
		type: "app",
		label: "Run App",
		description: "Run a custom function from this app",
		icon: LayoutGrid,
		color: "text-chart-6",
		tone: catalogTone("CODE_APP"),
	},
	{
		type: "wait",
		label: "Delay",
		description: "Pause execution for a fixed number of seconds",
		icon: Clock,
		color: "text-chart-13",
		tone: catalogTone("AUTOMATION"),
	},
	{
		type: "export.template_pptx",
		label: "Template PPTX",
		description: "Generate a PPTX file from a template",
		icon: LayoutGrid,
		color: "text-chart-11",
		tone: catalogTone("BLOCK"),
	},
];

const TYPE_DISPLAY_META: Record<
	string,
	{
		label: string;
		description: string;
		icon: LucideIcon;
		color: string;
		tone?: FlowTone;
	}
> = {
	trigger: {
		label: "Trigger",
		description: "Start the automation manually",
		icon: Play,
		color: "text-success",
		tone: catalogTone("AUTOMATION"),
	},
	"database-engine": STEP_TYPES[0],
	"model-engine": STEP_TYPES[1],
	"vector-engine": STEP_TYPES[2],
	"storage-engine": STEP_TYPES[3],
	"function-engine": STEP_TYPES[4],
	data: STEP_TYPES[5],
	app: STEP_TYPES[6],
	wait: STEP_TYPES[7],
	"export.template_pptx": STEP_TYPES[8],
	loop: {
		label: "Loop over items",
		description: "Repeat a nested sequence for every item or batch",
		icon: Repeat2,
		color: "text-chart-13",
		tone: catalogTone("AUTOMATION"),
	},
	branch: {
		label: "Decision",
		description: "Evaluate a condition and route to the matching path",
		icon: GitBranch,
		color: "text-chart-5",
		tone: catalogTone("GUARDRAIL"),
	},
};

/**
 * DB timestamps come back as "YYYY-MM-DD HH:MM:SS.s" with no timezone marker but
 * are stored as UTC. Appending "Z" tells JS to interpret them as UTC, not local time.
 */
function parseUtcDate(iso: string): Date {
	if (!iso) return new Date(Number.NaN);
	const s = iso.trim();
	// Already has timezone info — trust it
	if (s.endsWith("Z") || /[+-]\d{2}:?\d{2}$/.test(s)) return new Date(s);
	// Bare datetime (space or T separator) — normalize to ISO 8601 UTC
	return new Date(`${s.replace(" ", "T").replace(/\.\d+$/, "")}Z`);
}

export function formatTimestamp(iso: string): string {
	try {
		return parseUtcDate(iso).toLocaleString();
	} catch {
		return iso;
	}
}

export function formatRelativeTime(iso: string): string {
	try {
		const ms = Date.now() - parseUtcDate(iso).getTime();
		if (ms < 60_000) return "just now";
		if (ms < 3_600_000) return `${Math.floor(ms / 60_000)}m ago`;
		if (ms < 86_400_000) return `${Math.floor(ms / 3_600_000)}h ago`;
		return parseUtcDate(iso).toLocaleDateString();
	} catch {
		return iso;
	}
}

export function getDisplayMeta(type: AutomationNodeType | string) {
	return TYPE_DISPLAY_META[type] ?? TYPE_DISPLAY_META["database-engine"];
}

export function formatRunDuration(
	startedAt: string,
	completedAt: string | null,
): string {
	if (!completedAt) return "—";
	const ms =
		parseUtcDate(completedAt).getTime() - parseUtcDate(startedAt).getTime();
	return formatDurationMs(ms);
}

export function getStepHeaderLabel(step: AutomationNode) {
	const meta = getDisplayMeta(step.type);
	return step.label || meta.label;
}
