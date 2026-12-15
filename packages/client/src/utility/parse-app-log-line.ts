export type AppLogLevel =
	| "INFO"
	| "WARN"
	| "ERROR"
	| "DEBUG"
	| "TRACE"
	| "OTHER";

export interface ParsedAppLogLine {
	/** The whole event: the header line plus any stack-trace lines, joined with newlines. */
	raw: string;
	level: AppLogLevel;
	/** Present when `raw` matched the AppLogManager pattern; absent otherwise (render raw as a fallback). */
	timestamp?: string;
	source?: string;
	/** The user the event was logged for (login id). */
	user?: string;
	message?: string;
	/** Lines after the header (stack trace, wrapped output); absent for single-line events. */
	detail?: string;
}

// Matches AppLogManager's per-project pattern:
// "[%-5level] %d{yyyy-MM-dd HH:mm:ss} %c{1.}:%L [user=%X{userId}] [insight=%X{insightId}] [session=%X{sessionId}] %maskMsg%n"
const LINE_REGEX =
	/^\[(\w+)\s*\]\s+(\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2})\s+(\S+)\s+\[user=([^\]]*)\]\s*(?:\[insight=[^\]]*\]\s*)?(?:\[session=[^\]]*\]\s*)?(.*)$/;

const HEADER_REGEX = /^\[[A-Za-z]+\s*\]/;

const VALID_LEVELS: ReadonlySet<string> = new Set([
	"INFO",
	"WARN",
	"ERROR",
	"DEBUG",
	"TRACE",
]);

function normalizeLevel(raw: string): AppLogLevel {
	const upper = raw.toUpperCase();
	return VALID_LEVELS.has(upper) ? (upper as AppLogLevel) : "OTHER";
}

/** Whether a line starts a new event; anything else continues the previous one (e.g. a stack frame). */
export function isAppLogHeader(line: string): boolean {
	return HEADER_REGEX.test(line);
}

export function parseAppLogLine(raw: string): ParsedAppLogLine {
	const newline = raw.indexOf("\n");
	const header = newline < 0 ? raw : raw.slice(0, newline);
	const detail = newline < 0 ? undefined : raw.slice(newline + 1);
	const match = header.match(LINE_REGEX);
	if (!match) {
		return { raw, level: "OTHER" };
	}
	const [, level, timestamp, source, user, message] = match;
	return {
		raw,
		level: normalizeLevel(level),
		timestamp,
		source: source.replace(/:$/, ""),
		user,
		message,
		...(detail ? { detail } : {}),
	};
}

/** Semantic text color classes for each parsed log level. */
export const APP_LOG_LEVEL_TEXT_CLASSES: Record<AppLogLevel, string> = {
	INFO: "text-foreground",
	WARN: "text-warning",
	ERROR: "text-destructive",
	DEBUG: "text-muted-foreground",
	TRACE: "text-muted-foreground",
	OTHER: "text-muted-foreground",
};

/** Badge/chip background+text classes per level, active ("on") state only. */
export const APP_LOG_LEVEL_CHIP_CLASSES: Record<
	"INFO" | "WARN" | "ERROR" | "DEBUG",
	string
> = {
	INFO: "data-[state=on]:bg-muted data-[state=on]:text-foreground",
	WARN: "data-[state=on]:bg-warning/10 data-[state=on]:text-warning",
	ERROR: "data-[state=on]:bg-destructive/10 data-[state=on]:text-destructive",
	DEBUG: "data-[state=on]:bg-muted data-[state=on]:text-muted-foreground",
};

/** Static (non-toggle) badge classes per level — for read-only display, e.g. a table cell. */
export const APP_LOG_LEVEL_BADGE_CLASSES: Record<AppLogLevel, string> = {
	INFO: "bg-muted text-foreground",
	WARN: "bg-warning/10 text-warning",
	ERROR: "bg-destructive/10 text-destructive",
	DEBUG: "bg-muted text-muted-foreground",
	TRACE: "bg-muted text-muted-foreground",
	OTHER: "bg-muted text-muted-foreground",
};
