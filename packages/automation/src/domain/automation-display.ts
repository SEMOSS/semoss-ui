import {
	Archive,
	Bolt,
	Clock,
	Cpu,
	Database,
	GitBranch,
	Globe,
	LayoutGrid,
	ListTree,
	type LucideIcon,
	Play,
	Repeat2,
	Sigma,
} from "lucide-react";
import { formatDurationMs } from "@semoss/utility/date";
import type { AutomationNode, AutomationNodeType } from "./automation.types";

const STEP_TYPES: {
	type: AutomationNodeType;
	label: string;
	description: string;
	icon: LucideIcon;
	color: string;
}[] = [
	{
		type: "database-engine",
		label: "Query Database",
		description: "Run a query or write against a connected database",
		icon: Database,
		color: "text-blue-600",
	},
	{
		type: "model-engine",
		label: "Ask AI",
		description: "Send a prompt to an AI model and get a response",
		icon: Cpu,
		color: "text-purple-600",
	},
	{
		type: "vector-engine",
		label: "Search Documents",
		description: "Find relevant documents using semantic search",
		icon: Bolt,
		color: "text-amber-600",
	},
	{
		type: "storage-engine",
		label: "File Storage",
		description: "Upload, download, or list files in cloud storage",
		icon: Archive,
		color: "text-emerald-600",
	},
	{
		type: "function-engine",
		label: "Run Function",
		description: "Call a custom function or external API",
		icon: Sigma,
		color: "text-cyan-600",
	},
	{
		type: "data",
		label: "Extract Value",
		description: "Read one value from JSON, XML, or a downloaded file",
		icon: ListTree,
		color: "text-teal-600",
	},
	{
		type: "app",
		label: "Run App",
		description: "Run a custom function from this app",
		icon: LayoutGrid,
		color: "text-slate-600",
	},
	{
		type: "wait",
		label: "Delay",
		description: "Pause execution for a fixed number of seconds",
		icon: Clock,
		color: "text-sky-600",
	},
	{
		type: "api-request",
		label: "API Request",
		description: "Send an HTTP request to an external service",
		icon: Globe,
		color: "text-rose-600",
	},
	{
		type: "export.template_pptx",
		label: "Template PPTX",
		description: "Generate a PPTX file from a template",
		icon: LayoutGrid,
		color: "text-indigo-600",
	},
];

// Two namespaces in one map: UPPERCASE keys match RunStatus/NodeStatus from the
// backend (PENDING, RUNNING, SUCCESS, FAILED, SKIPPED, INTERRUPTED, CANCELLED);
// lowercase keys match the FE-only StepRunStatus used during live poll (idle,
// running, waiting, success, error). getStatusClasses() handles both.
const STATUS_STYLES: Record<string, string> = {
	PENDING: "bg-muted text-muted-foreground",
	RUNNING: "bg-primary/10 text-primary",
	WAITING_FOR_INPUT: "bg-warning/10 text-warning",
	SUCCESS: "bg-emerald-500/10 text-emerald-700",
	FAILED: "bg-destructive/10 text-destructive",
	SKIPPED:
		"bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
	INTERRUPTED: "bg-amber-500/10 text-amber-700",
	CANCELLED:
		"bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
	error: "bg-destructive/10 text-destructive",
	success: "bg-emerald-500/10 text-emerald-700",
	running: "bg-primary/10 text-primary",
	waiting: "bg-warning/10 text-warning",
	idle: "bg-muted text-muted-foreground",
};

const TYPE_DISPLAY_META: Record<
	string,
	{
		label: string;
		description: string;
		icon: LucideIcon;
		color: string;
	}
> = {
	trigger: {
		label: "Trigger",
		description: "Start the automation manually",
		icon: Play,
		color: "text-emerald-600",
	},
	"database-engine": STEP_TYPES[0],
	"model-engine": STEP_TYPES[1],
	"vector-engine": STEP_TYPES[2],
	"storage-engine": STEP_TYPES[3],
	"function-engine": STEP_TYPES[4],
	"api-request": STEP_TYPES[8],
	data: STEP_TYPES[5],
	app: STEP_TYPES[6],
	wait: STEP_TYPES[7],
	"export.template_pptx": STEP_TYPES[9],
	loop: {
		label: "Loop over items",
		description: "Repeat a nested sequence for every item or batch",
		icon: Repeat2,
		color: "text-primary",
	},
	branch: {
		label: "Decision",
		description: "Evaluate a condition and route to the matching path",
		icon: GitBranch,
		color: "text-orange-600",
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

export function getStatusClasses(status: string) {
	return STATUS_STYLES[status] ?? STATUS_STYLES.PENDING;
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
