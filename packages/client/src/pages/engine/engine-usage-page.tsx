import { Info, Terminal } from "lucide-react";
import { useMemo } from "react";
import { usePixel } from "@semoss/sdk/react";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Button } from "@semoss/ui/button";
import { Markdown } from "@semoss/ui/markdown";
import { Spinner } from "@semoss/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@semoss/ui/tabs";
import { H4, P } from "@semoss/ui/typography";
import { getErrorMessage } from "@semoss/utility/error";
import { capitalize } from "@semoss/utility/text";
import { useEngine } from "@/hooks";

/** One usage channel returned by `GetEngineUsage`. */
interface UsageSection {
	/** Channel identifier, for example `introduction`, `pixel`, `javascript`. */
	type: string;
	/** Full heading supplied by the backend. */
	label: string;
	/** Markdown body of the channel. */
	code: string;
	/** Unique tab value, since the backend could repeat a type. */
	value: string;
}

/**
 * Short tab titles per channel. The backend `label` is a full sentence
 * ("How to use in JavaScript/TypeScript with the @semoss/sdk"), which is far
 * too long for a tab trigger, so it stays as the panel heading and these
 * drive the trigger text instead.
 */
const TAB_TITLES: Record<string, string> = {
	introduction: "Overview",
	pixel: "Pixel",
	javascript: "JavaScript",
	python: "Python",
	java: "Java",
	langchain: "LangChain",
	openai: "OpenAI",
	anthropic: "Anthropic",
	ollama: "Ollama",
};

/** Backend marker for a channel whose documentation has not been written yet. */
const PENDING_CODE = "documentation pending";

/**
 * `GetEngineUsage` returns one entry per channel. Older engine types can come
 * back as an index-keyed object rather than an array, so accept both and drop
 * anything without a body.
 */
const normalizeSections = (data: unknown): UsageSection[] => {
	if (!data || typeof data !== "object") {
		return [];
	}

	const entries = Array.isArray(data) ? data : Object.values(data);

	return entries.flatMap((entry, index) => {
		if (!entry || typeof entry !== "object") {
			return [];
		}

		const { code, label, type } = entry as Partial<UsageSection>;
		if (typeof code !== "string" || !code.trim()) {
			return [];
		}

		const resolvedType =
			typeof type === "string" && type ? type : `section-${index}`;

		return [
			{
				type: resolvedType,
				label:
					typeof label === "string" && label ? label : resolvedType,
				code,
				value: `${resolvedType}-${index}`,
			},
		];
	});
};

/** Title-case an unrecognized channel so new backend integrations still read well. */
const getTabTitle = ({ type }: UsageSection) => {
	const known = TAB_TITLES[type.toLowerCase()];
	if (known) {
		return known;
	}

	return capitalize(type);
};

/**
 * True for a placeholder channel. Engine types the backend has not documented
 * yet (guardrails, for example) come back with every channel set to this
 * marker rather than being omitted.
 */
const isPending = ({ code }: UsageSection) =>
	code.trim().toLowerCase() === PENDING_CODE;

/**
 * An engine's Usage tab: how to call it, one tab per channel. The headings show
 * at once and the examples fill in under them when their read arrives; a read
 * that takes a while shows a spinner, and one that fails says why.
 */
export const EngineUsagePage = () => {
	// get the database information
	const { engine } = useEngine();

	// get the engine info
	const GetEngineUsage = usePixel<UsageSection[]>(
		`GetEngineUsage(engine=["${engine.engine_id}"]);`,
	);

	const sections = useMemo(
		() => normalizeSections(GetEngineUsage.data),
		[GetEngineUsage.data],
	);

	// placeholder channels get their own message rather than an empty tab
	const documented = sections.filter((section) => !isPending(section));
	const hasPendingDocs =
		documented.length < sections.length &&
		documented.every(
			(section) => section.type.toLowerCase() === "introduction",
		);

	const isRead = GetEngineUsage.status === "SUCCESS";

	return (
		<div className="flex min-w-0 flex-col gap-4">
			<div className="border-border bg-muted/40 flex items-start gap-3 rounded-md border p-4">
				<Terminal className="text-muted-foreground mt-0.5 size-4 flex-shrink-0" />
				<div className="flex flex-col gap-1">
					<span className="text-sm font-semibold">
						Test in the terminal
					</span>
					<P className="text-muted-foreground text-sm">
						Click{" "}
						<a
							href="../../terminal/dist/"
							rel="noopener noreferrer"
							target="_blank"
							className="text-primary hover:text-primary/80 underline underline-offset-4"
						>
							the Terminal app
						</a>{" "}
						to test commands interactively
					</P>
				</div>
			</div>

			{GetEngineUsage.status === "ERROR" ? (
				<Alert variant="destructive">
					<AlertDescription className="flex flex-wrap items-center justify-between gap-2">
						{`Failed to load the usage examples: ${getErrorMessage(GetEngineUsage.error, "The read failed.")}`}
						<Button
							variant="outline"
							size="sm"
							onClick={GetEngineUsage.refresh}
						>
							Retry
						</Button>
					</AlertDescription>
				</Alert>
			) : !isRead ? (
				// as tall as a short example, so the page keeps its height
				<output
					aria-label="Loading usage examples"
					className="flex min-h-120 justify-center pt-12"
				>
					<div className="fade-in-0 animate-in fill-mode-backwards delay-300 duration-200">
						<Spinner />
					</div>
				</output>
			) : null}

			{hasPendingDocs && (
				<div className="border-border bg-muted/40 flex items-start gap-3 rounded-md border p-4">
					<Info className="text-muted-foreground mt-0.5 size-4 flex-shrink-0" />
					<div className="flex flex-col gap-1">
						<span className="text-sm font-semibold">
							Usage examples are not available yet
						</span>
						<P className="text-muted-foreground text-sm">
							{documented.length > 0
								? "This engine type has not been documented yet. The overview below still covers how to reach any engine on the platform."
								: "This engine type has not been documented yet."}
						</P>
					</div>
				</div>
			)}

			{isRead && documented.length === 0 && !hasPendingDocs && (
				<div className="flex items-center justify-center p-8">
					<P className="text-muted-foreground">No Details</P>
				</div>
			)}

			{documented.length > 0 && (
				<Tabs
					key={engine.engine_id}
					defaultValue={documented[0].value}
					className="min-w-0 gap-4"
				>
					<div className="scrollbar-none overflow-x-auto">
						<TabsList className="w-max justify-start">
							{documented.map((section) => (
								<TabsTrigger
									key={section.value}
									value={section.value}
									className="flex-none"
								>
									{getTabTitle(section)}
								</TabsTrigger>
							))}
						</TabsList>
					</div>

					{documented.map((section) => (
						<TabsContent
							key={section.value}
							value={section.value}
							className="flex min-w-0 flex-col gap-3"
						>
							<H4>{section.label}</H4>
							{/* The write-up's own headings step down from the tab title instead of above it. */}
							<Markdown
								className="w-full text-sm leading-relaxed [&_h1]:text-base [&_h1]:font-medium [&_h2]:text-base [&_h2]:font-medium [&_h3]:text-sm"
								variant="document"
							>
								{section.code}
							</Markdown>
						</TabsContent>
					))}
				</Tabs>
			)}
		</div>
	);
};
