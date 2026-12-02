import { useState } from "react";
import { useTranslation } from "@semoss/i18n";
import {
	Alert,
	AlertDescription,
	Badge,
	Button,
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@semoss/ui/next";
import {
	type ResourceBugFilter,
	type ResourceBugScope,
	resourceBugFilters,
} from "./resource-bugs-model";
import { useResourceBugsPage } from "./use-resource-bugs-page";

interface ResourceBugsViewProps {
	/** Catalog type used for authorization and issue lookup. */
	scope: ResourceBugScope;
	/** Canonical ID from the details route's resource context. */
	resourceId: string;
}

const statusLabels = {
	ALL: "allIssues",
	CONFIRMED: "knownIssue",
	NEEDS_REVIEW: "needsReview",
	OPERATIONAL: "operational",
} as const satisfies Record<ResourceBugFilter, string>;

/** Shows grouped defects and review candidates visible to this resource owner. */
export function ResourceBugsView({ scope, resourceId }: ResourceBugsViewProps) {
	const { t, i18n } = useTranslation("resourceBugs");
	const [query, setQuery] = useState<{
		classification: ResourceBugFilter;
		page: number;
	}>({ classification: "ALL", page: 0 });
	const { data, hasError, isLoading, refresh } = useResourceBugsPage(
		scope,
		resourceId,
		query.classification,
		query.page,
	);
	const dateFormatter = new Intl.DateTimeFormat(i18n.resolvedLanguage, {
		dateStyle: "medium",
		timeStyle: "short",
	});
	const changePage = (increment: number) =>
		setQuery((previous) => ({
			...previous,
			page: previous.page + increment,
		}));

	return (
		<section
			aria-label={t("tab")}
			className="flex min-w-0 flex-col gap-4 py-4"
		>
			<div className="flex flex-wrap items-center justify-between gap-2">
				<Select
					value={query.classification}
					onValueChange={(value) => {
						const classification = resourceBugFilters.find(
							(filter) => filter === value,
						);
						if (classification)
							setQuery({ classification, page: 0 });
					}}
				>
					<SelectTrigger aria-label={t("status")}>
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						{resourceBugFilters.map((filter) => (
							<SelectItem key={filter} value={filter}>
								{t(statusLabels[filter])}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
				<Button
					variant="outline"
					disabled={isLoading}
					onClick={refresh}
				>
					{t("refresh")}
				</Button>
			</div>
			{isLoading && <p role="status">{t("loading")}</p>}
			{hasError && (
				<Alert variant="destructive">
					<AlertDescription>{t("readError")}</AlertDescription>
				</Alert>
			)}
			{data?.status === "DISABLED" && (
				<p role="status">{t("disabled")}</p>
			)}
			{data?.status === "UNAVAILABLE" && (
				<p role="status">{t("unavailable")}</p>
			)}
			{data?.status === "AVAILABLE" && (
				<>
					{data.issues.length === 0 ? (
						<p role="status">{t("empty")}</p>
					) : (
						<ul className="divide-y rounded-md border">
							{data.issues.map((issue) => (
								<li
									key={`${issue.id}:${issue.classification}`}
									className="grid gap-2 p-3 lg:grid-cols-2 lg:items-center"
								>
									<div className="min-w-0">
										<div className="flex flex-wrap items-center gap-2">
											<span className="font-medium">
												{t(`reasons.${issue.reason}`)}
											</span>
											<Badge
												variant={
													issue.classification ===
													"NEEDS_REVIEW"
														? "secondary"
														: "outline"
												}
											>
												{t(
													statusLabels[
														issue.classification
													],
												)}
											</Badge>
											{issue.impact && (
												<Badge variant="outline">
													{t("engineImpact")}
												</Badge>
											)}
										</div>
										<p className="text-muted-foreground font-mono text-sm break-all">
											{issue.operation}
										</p>
									</div>
									<dl className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-2 text-sm">
										<div>
											<dt>{t("firstSeen")}</dt>
											<dd>
												{dateFormatter.format(
													new Date(issue.firstSeen),
												)}
											</dd>
										</div>
										<div>
											<dt>{t("lastSeen")}</dt>
											<dd>
												{dateFormatter.format(
													new Date(issue.lastSeen),
												)}
											</dd>
										</div>
										<div>
											<dt>{t("occurrences")}</dt>
											<dd>{issue.occurrences}</dd>
										</div>
									</dl>
								</li>
							))}
						</ul>
					)}
					{(query.page > 0 || data.hasNext) && (
						<div className="flex flex-wrap justify-end gap-2">
							<Button
								variant="outline"
								disabled={query.page === 0}
								onClick={() => changePage(-1)}
							>
								{t("previous")}
							</Button>
							<Button
								variant="outline"
								disabled={!data.hasNext}
								onClick={() => changePage(1)}
							>
								{t("next")}
							</Button>
						</div>
					)}
				</>
			)}
		</section>
	);
}
