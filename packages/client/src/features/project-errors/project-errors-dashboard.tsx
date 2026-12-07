import { useRef, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import {
	Alert,
	AlertDescription,
	Badge,
	Button,
	Card,
	Input,
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@semoss/ui/next";
import { ProjectErrorDetails } from "./project-error-details";
import { ProjectErrorFilter } from "./project-error-filter";
import {
	type ProjectErrorEvent,
	type ProjectErrorQuery,
	projectErrorCategories,
	projectErrorOutcomes,
} from "./project-errors-model";
import { ProjectErrorsOverview } from "./project-errors-overview";
import { useProjectErrors } from "./use-project-errors";

const categoryDot = {
	UNKNOWN_REACTOR: "bg-chart-4",
	INVALID_SYNTAX: "bg-chart-4",
	WRONG_PARAMETER_TYPE: "bg-chart-3",
	INVALID_PARAMETER_VALUE: "bg-chart-3",
	NULL_POINTER: "bg-destructive",
	TIMEOUT: "bg-chart-2",
	ACCESS: "bg-chart-5",
	CANCELLED: "bg-muted-foreground",
	DATABASE: "bg-chart-1",
	IO: "bg-chart-1",
	BROWSER: "bg-chart-5",
	OTHER: "bg-muted-foreground",
	RATE_LIMIT: "bg-chart-3",
	PROVIDER_UNAVAILABLE: "bg-chart-2",
	PROVIDER_ERROR: "bg-destructive",
	USAGE_LIMIT: "bg-chart-4",
	USAGE_CHECK_UNAVAILABLE: "bg-chart-2",
} as const;

const initialQuery: ProjectErrorQuery = {
	category: "ALL",
	range: "ALL",
	outcome: "ALL",
	search: "",
	page: 0,
};

/** Shows all observed app error occurrences and supports resource-scoped filtering. */
export function ProjectErrorsDashboard({
	project,
	engine = false,
}: {
	project: string;
	engine?: boolean;
}) {
	const { t, i18n } = useTranslation("projectErrors");
	const [query, setQuery] = useState(initialQuery);
	const [search, setSearch] = useState("");
	const selectedTrigger = useRef<HTMLButtonElement | null>(null);
	const [selected, setSelected] = useState<ProjectErrorEvent | null>(null);
	const { data, loading, failed, refresh } = useProjectErrors(
		project,
		query,
		engine,
	);
	const dates = new Intl.DateTimeFormat(i18n.resolvedLanguage, {
		dateStyle: "medium",
		timeStyle: "short",
	});
	const numbers = new Intl.NumberFormat(i18n.resolvedLanguage);
	const updateFilter = (filter: Partial<Omit<ProjectErrorQuery, "page">>) => {
		setSelected(null);
		setQuery((previous) => ({ ...previous, ...filter, page: 0 }));
	};
	const movePage = (by: number) => {
		setSelected(null);
		setQuery((previous) => ({ ...previous, page: previous.page + by }));
	};
	return (
		<section
			className="flex min-w-0 flex-col gap-4"
			aria-label={t("tab")}
			aria-busy={loading}
		>
			<Card className="gap-0 overflow-hidden py-0">
				<div className="grid gap-3 border-b p-4 sm:grid-cols-2 lg:grid-cols-3">
					<ProjectErrorFilter
						label={t("range")}
						value={query.range}
						options={["ALL", "TODAY", "WEEK", "FORTNIGHT"].map(
							(key) => [key, t(`ranges.${key}`)] as const,
						)}
						onChange={(range) => updateFilter({ range })}
					/>
					<ProjectErrorFilter
						label={t("category")}
						value={query.category}
						options={[
							["ALL", t("allCategories")],
							...projectErrorCategories.map(
								(key) => [key, t(`categories.${key}`)] as const,
							),
						]}
						onChange={(category) => updateFilter({ category })}
					/>
					<ProjectErrorFilter
						label={t("outcome")}
						value={query.outcome}
						options={[
							["ALL", t("allOutcomes")],
							...projectErrorOutcomes.map(
								(key) => [key, t(`outcomes.${key}`)] as const,
							),
						]}
						onChange={(outcome) => updateFilter({ outcome })}
					/>
					<ProjectErrorFilter
						label={t("userId")}
						value={
							query.userId === undefined
								? "ALL_USERS"
								: JSON.stringify([query.userId, query.userType])
						}
						options={[
							["ALL_USERS", t("allUsers")],
							...(data?.users ?? []).map(
								(user) =>
									[
										JSON.stringify([
											user.userId,
											user.userType,
										]),
										user.userId,
									] as const,
							),
						]}
						onChange={(value) => {
							const user = data?.users.find(
								(candidate) =>
									JSON.stringify([
										candidate.userId,
										candidate.userType,
									]) === value,
							);
							updateFilter({
								userId: user?.userId,
								userType: user?.userType,
							});
						}}
					/>

					<form
						aria-label={t("search")}
						className="flex min-w-0 gap-2 sm:col-span-2 lg:col-span-3"
						onSubmit={(event) => {
							event.preventDefault();
							updateFilter({ search: search.trim() });
						}}
					>
						<Input
							aria-label={t("search")}
							placeholder={t("searchPlaceholder")}
							value={search}
							maxLength={100}
							onChange={(event) =>
								setSearch(event.currentTarget.value)
							}
						/>
						<Button type="submit" variant="secondary">
							{t("search")}
						</Button>
					</form>
				</div>
			</Card>
			{data?.available && (
				<ProjectErrorsOverview data={data} engine={engine} />
			)}
			<div className="flex min-w-0 flex-col items-start gap-4 xl:flex-row">
				<Card className="w-full min-w-0 flex-1 gap-0 overflow-hidden py-0">
					<div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
						<div className="flex flex-wrap items-baseline gap-2">
							<h2 className="text-sm font-semibold">
								{t("tab")}
							</h2>
							{data?.available && (
								<span className="text-muted-foreground text-xs">
									{t("matching", { count: data.total })}
								</span>
							)}
						</div>
						<Button
							size="sm"
							variant="outline"
							onClick={refresh}
							disabled={loading}
						>
							{t("refresh")}
						</Button>
					</div>
					{loading && (
						<p
							className="text-muted-foreground p-4 text-sm"
							role="status"
						>
							{t("loading")}
						</p>
					)}
					{failed && (
						<div className="p-4">
							<Alert variant="destructive">
								<AlertDescription>
									{t("readError")}
								</AlertDescription>
							</Alert>
						</div>
					)}
					{data && !data.available && (
						<p
							className="text-muted-foreground p-4 text-sm"
							role="status"
						>
							{t("unavailable")}
						</p>
					)}
					{data?.available &&
						(data.events.length === 0 ? (
							<p
								className="text-muted-foreground p-4 text-sm"
								role="status"
							>
								{t("empty")}
							</p>
						) : (
							<Table>
								<TableHeader className="bg-muted/50">
									<TableRow>
										{[
											"when",
											"outcome",
											"operation",
											"category",
											"errorType",
											"userId",
											"reference",
										].map((key) => (
											<TableHead
												key={key}
												scope="col"
												className="text-muted-foreground text-xs"
											>
												{t(key)}
											</TableHead>
										))}
									</TableRow>
								</TableHeader>
								<TableBody>
									{data.events.map((event) => (
										<TableRow
											key={event.id}
											className="cursor-pointer"
											data-state={
												selected?.id === event.id
													? "selected"
													: undefined
											}
											onClick={(click) => {
												selectedTrigger.current =
													click.currentTarget.querySelector(
														"button",
													);
												setSelected(event);
											}}
										>
											<TableCell>
												<time
													dateTime={event.when}
													className="tabular-nums"
												>
													{dates.format(
														new Date(event.when),
													)}
												</time>
											</TableCell>
											<TableCell>
												<Badge
													variant={
														event.outcome ===
														"STOPPED"
															? "destructive"
															: "secondary"
													}
												>
													{t(
														`outcomes.${event.outcome}`,
													)}
												</Badge>
											</TableCell>
											<TableCell>
												<button
													type="button"
													className="font-mono text-xs underline-offset-4 hover:underline focus-visible:underline"
													aria-label={t(
														"viewDetails",
														{
															operation:
																event.operation,
														},
													)}
												>
													{event.operation}
												</button>
											</TableCell>
											<TableCell>
												<Badge variant="outline">
													<span
														aria-hidden
														className={`size-2 rounded-full ${categoryDot[event.category]}`}
													/>
													{t(
														`categories.${event.category}`,
													)}
												</Badge>
											</TableCell>
											<TableCell>
												<code className="font-mono text-xs">
													{event.errorType}
												</code>
											</TableCell>
											<TableCell className="font-mono text-xs">
												{event.userId ||
													t("unavailableUser")}
											</TableCell>
											<TableCell
												className="text-muted-foreground font-mono text-xs"
												title={
													event.requestId || undefined
												}
											>
												{event.requestId
													? event.requestId.slice(
															0,
															8,
														)
													: "—"}
											</TableCell>
										</TableRow>
									))}
								</TableBody>
							</Table>
						))}
					{data?.available && (query.page > 0 || data.hasNext) && (
						<div className="flex flex-wrap items-center justify-end gap-2 border-t px-4 py-3">
							<Button
								size="sm"
								variant="outline"
								disabled={query.page === 0}
								onClick={() => movePage(-1)}
							>
								{t("previous")}
							</Button>
							<span className="text-muted-foreground text-sm">
								{t("page", {
									page: numbers.format(query.page + 1),
								})}
							</span>
							<Button
								size="sm"
								variant="outline"
								disabled={!data.hasNext}
								onClick={() => movePage(1)}
							>
								{t("next")}
							</Button>
						</div>
					)}
				</Card>
				{selected && (
					<ProjectErrorDetails
						key={selected.id}
						event={selected}
						project={project}
						engine={engine}
						onClose={() => {
							setSelected(null);
							selectedTrigger.current?.focus();
						}}
					/>
				)}
			</div>
		</section>
	);
}
