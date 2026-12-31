import { ChevronDown, ChevronRight, Search } from "lucide-react";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import {
	Button,
	cn,
	H3,
	Input,
	Muted,
	ToggleGroup,
	ToggleGroupItem,
} from "@semoss/ui/next";
import { searchAppLogs } from "@/api";
import { useProject } from "@/hooks";
import {
	APP_LOG_LEVEL_BADGE_CLASSES,
	APP_LOG_LEVEL_CHIP_CLASSES,
	type ParsedAppLogLine,
	parseAppLogLine,
} from "@/utility/parse-app-log-line";

const PAGE_SIZE = 50;

interface SearchCriteria {
	query: string;
	levels: string[];
	user: string;
}

/**
 * Searches this project's app.log (and its rotated siblings) on disk via
 * SearchAppLogsReactor — historical, durable-enough (bounded by rotation),
 * searchable. Deliberately not live — for that, see the Console panel in the
 * code workspace.
 */
export const AppLogsPage = () => {
	const { project } = useProject();
	const appId = project.project_id;

	const [query, setQuery] = useState("");
	const [levels, setLevels] = useState<string[]>([]);
	const [user, setUser] = useState("");
	const [appliedCriteria, setAppliedCriteria] = useState<SearchCriteria>({
		query: "",
		levels: [],
		user: "",
	});
	const [expanded, setExpanded] = useState<Set<number>>(new Set());
	const [offset, setOffset] = useState(0);
	const [lines, setLines] = useState<ParsedAppLogLine[]>([]);
	const [hasMore, setHasMore] = useState(false);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const requestIdRef = useRef(0);

	const runSearch = useCallback(
		async (searchOffset: number, criteria: SearchCriteria) => {
			const requestId = ++requestIdRef.current;
			setLoading(true);
			setError(null);
			setAppliedCriteria(criteria);
			try {
				const data = await searchAppLogs({
					projectId: appId,
					query: criteria.query.trim() || undefined,
					levels: criteria.levels,
					user: criteria.user.trim() || undefined,
					offset: searchOffset,
					limit: PAGE_SIZE,
				});
				if (requestId !== requestIdRef.current) {
					return;
				}
				setLines(data.lines.map(parseAppLogLine));
				setExpanded(new Set());
				setHasMore(data.hasMore);
				setOffset(searchOffset);
			} catch {
				if (requestId !== requestIdRef.current) {
					return;
				}
				setError("Unable to search application logs.");
				setLines([]);
				setHasMore(false);
			} finally {
				if (requestId === requestIdRef.current) {
					setLoading(false);
				}
			}
		},
		[appId],
	);

	useEffect(() => {
		void runSearch(0, { query: "", levels: [], user: "" });
	}, [runSearch]);

	const rangeEnd = offset + lines.length;
	const hasAppliedFilters =
		appliedCriteria.query.trim().length > 0 ||
		appliedCriteria.levels.length > 0 ||
		appliedCriteria.user.trim().length > 0;

	const toggleExpanded = (index: number) =>
		setExpanded((prev) => {
			const next = new Set(prev);
			if (next.has(index)) {
				next.delete(index);
			} else {
				next.add(index);
			}
			return next;
		});

	return (
		<div
			className="flex h-full flex-col gap-3 p-4"
			data-testid="app-logs-page-container"
		>
			<div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
				<H3>Application logs</H3>
				<Muted>
					Searches bounded runtime history stored outside project
					content. Use Console for live activity.
				</Muted>
			</div>

			<div className="flex flex-wrap items-center gap-2 border-border border-b pb-3">
				<div className="relative min-w-48 flex-1">
					<Search
						aria-hidden="true"
						className="-translate-y-1/2 absolute start-3 top-1/2 size-4 text-muted-foreground"
					/>
					<Input
						value={query}
						onChange={(e) => setQuery(e.target.value)}
						onKeyDown={(e) => {
							if (e.key === "Enter") {
								void runSearch(0, { query, levels, user });
							}
						}}
						aria-label="Search application log text"
						placeholder="Search log text"
						className="ps-9"
						data-testid="app-logs-page-search"
					/>
				</div>
				<Input
					value={user}
					onChange={(e) => setUser(e.target.value)}
					onKeyDown={(e) => {
						if (e.key === "Enter") {
							void runSearch(0, { query, levels, user });
						}
					}}
					aria-label="Filter by user"
					placeholder="User (id or email)"
					className="w-52"
					data-testid="app-logs-page-user"
				/>
				<ToggleGroup
					type="multiple"
					size="sm"
					variant="outline"
					value={levels}
					onValueChange={setLevels}
					data-testid="app-logs-page-level-filter"
					className="gap-1"
					spacing={2}
				>
					<ToggleGroupItem
						value="INFO"
						aria-label="Toggle INFO"
						data-testid="app-logs-page-level-toggle-info"
						className={cn(
							"font-mono text-xs",
							APP_LOG_LEVEL_CHIP_CLASSES.INFO,
						)}
					>
						INFO
					</ToggleGroupItem>
					<ToggleGroupItem
						value="WARN"
						aria-label="Toggle WARN"
						data-testid="app-logs-page-level-toggle-warn"
						className={cn(
							"font-mono text-xs",
							APP_LOG_LEVEL_CHIP_CLASSES.WARN,
						)}
					>
						WARN
					</ToggleGroupItem>
					<ToggleGroupItem
						value="ERROR"
						aria-label="Toggle ERROR"
						data-testid="app-logs-page-level-toggle-error"
						className={cn(
							"font-mono text-xs",
							APP_LOG_LEVEL_CHIP_CLASSES.ERROR,
						)}
					>
						ERROR
					</ToggleGroupItem>
					<ToggleGroupItem
						value="DEBUG"
						aria-label="Toggle DEBUG"
						data-testid="app-logs-page-level-toggle-debug"
						className={cn(
							"font-mono text-xs",
							APP_LOG_LEVEL_CHIP_CLASSES.DEBUG,
						)}
					>
						DEBUG
					</ToggleGroupItem>
				</ToggleGroup>
				<Button
					size="sm"
					onClick={() => void runSearch(0, { query, levels, user })}
					disabled={loading}
					data-testid="app-logs-page-search-button"
				>
					{loading ? "Searching…" : "Search"}
				</Button>
			</div>

			{error ? (
				<div
					className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-destructive text-xs"
					data-testid="app-logs-page-error"
					role="alert"
				>
					{error}
				</div>
			) : null}

			<section
				className="min-h-0 flex-1 overflow-auto rounded-md border border-border focus-visible:outline-2 focus-visible:outline-ring"
				aria-label="Application log search results"
				aria-busy={loading}
				// biome-ignore lint/a11y/noNoninteractiveTabindex: keyboard users need to scroll the wide results table
				tabIndex={0}
			>
				<table className="w-full min-w-max text-sm">
					<thead className="sticky top-0 bg-muted/60">
						<tr>
							<th className="w-8 px-2 py-2">
								<span className="sr-only">Details</span>
							</th>
							<th className="px-3 py-2 text-left font-medium text-muted-foreground text-xs">
								Time
							</th>
							<th className="px-3 py-2 text-left font-medium text-muted-foreground text-xs">
								Level
							</th>
							<th className="px-3 py-2 text-left font-medium text-muted-foreground text-xs">
								User
							</th>
							<th className="px-3 py-2 text-left font-medium text-muted-foreground text-xs">
								Source
							</th>
							<th className="px-3 py-2 text-left font-medium text-muted-foreground text-xs">
								Message
							</th>
						</tr>
					</thead>
					<tbody>
						{lines.length === 0 ? (
							<tr>
								<td
									colSpan={6}
									className="px-3 py-8 text-center text-muted-foreground text-sm"
								>
									{loading
										? "Loading application logs..."
										: hasAppliedFilters
											? "No application logs match the current filters."
											: "No application logs are available yet."}
								</td>
							</tr>
						) : (
							lines.map((line, index) => {
								const isOpen = expanded.has(index);
								const hasDetail = Boolean(line.detail);
								return (
									<Fragment
										key={`${offset + index}-${line.raw}`}
									>
										<tr className="border-border border-t align-top hover:bg-muted/30">
											<td className="px-2 py-2">
												{hasDetail ? (
													<button
														type="button"
														onClick={() =>
															toggleExpanded(
																index,
															)
														}
														aria-expanded={isOpen}
														aria-label={
															isOpen
																? "Hide event details"
																: "Show event details"
														}
														className="rounded p-0.5 text-muted-foreground hover:bg-muted"
													>
														{isOpen ? (
															<ChevronDown
																aria-hidden="true"
																className="size-3.5"
															/>
														) : (
															<ChevronRight
																aria-hidden="true"
																className="size-3.5"
															/>
														)}
													</button>
												) : null}
											</td>
											<td className="whitespace-nowrap px-3 py-2 font-mono text-muted-foreground text-xs">
												{line.timestamp ?? "—"}
											</td>
											<td className="whitespace-nowrap px-3 py-2">
												<span
													className={cn(
														"inline-block rounded px-1.5 py-0.5 font-mono font-semibold text-xs",
														APP_LOG_LEVEL_BADGE_CLASSES[
															line.level
														],
													)}
												>
													{line.level}
												</span>
											</td>
											<td className="whitespace-nowrap px-3 py-2 font-mono text-xs">
												{line.user || "—"}
											</td>
											<td className="whitespace-nowrap px-3 py-2 font-mono text-muted-foreground text-xs">
												{line.source ?? "—"}
											</td>
											<td className="px-3 py-2 font-mono text-xs">
												{line.message ?? line.raw}
												{hasDetail && !isOpen ? (
													<span className="ms-2 text-muted-foreground">
														(+
														{
															line.detail?.split(
																"\n",
															).length
														}{" "}
														lines)
													</span>
												) : null}
											</td>
										</tr>
										{hasDetail && isOpen ? (
											<tr className="bg-muted/30">
												<td />
												<td
													colSpan={5}
													className="px-3 pb-3"
												>
													<pre className="max-h-96 overflow-auto whitespace-pre-wrap break-all font-mono text-muted-foreground text-xs">
														{line.detail}
													</pre>
												</td>
											</tr>
										) : null}
									</Fragment>
								);
							})
						)}
					</tbody>
				</table>
			</section>

			<div className="flex items-center justify-between text-muted-foreground text-xs">
				<output aria-live="polite">
					{loading
						? "Searching application logs..."
						: lines.length > 0
							? `Showing ${offset + 1}-${rangeEnd}${hasMore ? ", with more results available" : ""}`
							: null}
				</output>
				<div className="flex gap-2">
					<Button
						variant="outline"
						size="sm"
						disabled={offset === 0 || loading}
						data-testid="app-logs-page-previous-button"
						onClick={() =>
							void runSearch(
								Math.max(0, offset - PAGE_SIZE),
								appliedCriteria,
							)
						}
					>
						Previous
					</Button>
					<Button
						variant="outline"
						size="sm"
						disabled={!hasMore || loading}
						data-testid="app-logs-page-next-button"
						onClick={() =>
							void runSearch(offset + PAGE_SIZE, appliedCriteria)
						}
					>
						Next
					</Button>
				</div>
			</div>
		</div>
	);
};
