import { ArrowRight, ArrowUp, ArrowUpRight, Plus, Search } from "lucide-react";
import { useId, useRef, useState } from "react";
import { Link } from "react-router";
import { useTranslation } from "@semoss/i18n";
import { useInsight } from "@semoss/sdk/react";
import { Alert, AlertDescription, AlertTitle } from "@semoss/ui/alert";
import { Badge } from "@semoss/ui/badge";
import { Button, buttonVariants } from "@semoss/ui/button";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupInput,
} from "@semoss/ui/input-group";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@semoss/ui/select";
import { Skeleton } from "@semoss/ui/skeleton";
import { toast } from "@semoss/ui/toast";
import { H2, H3, P } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import { AgentAvatar } from "@/components/common/agent-avatar";
import { agentImageUrl } from "@/features/agents/api/agent-image";
import { CollaborationPage } from "@/features/collaboration/components/collaboration-page";
import { CollaborationPageHeader } from "@/features/collaboration/components/collaboration-page-header";
import { useCollaborationSession } from "@/features/collaboration/state/collaboration-session.context";
import { useTwinUpdates } from "@/features/dashboard/dashboard.context";
import { lexicon } from "@/lib/lexicon";
import { twinChatPath } from "@/lib/workspace-paths";
import {
	type DigitalTwin,
	listTwins,
	setPersonaActive,
} from "./api/digital-twin";
import { TWIN_ARCHETYPES } from "./api/twin-archetype";
import { readOpenedTwins } from "./opened-twins";
import { OwnedTwinCard } from "./owned-twin-card";
import { PersonaCard } from "./persona/persona-card";
import { TwinArchetypeBadge } from "./twin-archetype-badge";
import { twinCreationMode } from "./twin-create-draft";
import { useTwinRead } from "./use-twin-read";

const PREVIEW_COUNT = 3;

// Base UI's SelectValue shows the raw id unless it is given the labels
const ARCHETYPE_FILTER_ITEMS = [
	{ value: "all", label: "All archetypes" },
	...TWIN_ARCHETYPES.map(({ id, label }) => ({ value: id, label })),
];

/**
 * The personas the signed-in person shares, under how many of them use their
 * style, then the personas other people have shared with them.
 */
export function TwinHub() {
	const { t } = useTranslation("workspace");
	const { actions, insightId } = useInsight();
	const twins = useTwinRead(listTwins);
	const twinUpdates = useTwinUpdates();
	const mineId = useId();
	const inactiveId = useId();
	const limitId = useId();
	const sharedId = useId();
	const searchRef = useRef<HTMLInputElement>(null);
	const [query, setQuery] = useState("");
	const [archetypeFilter, setArchetypeFilter] = useState("all");
	const [isExpanded, setExpanded] = useState(false);
	const { profile, liveProfile, settings } = useCollaborationSession().state;
	const { personaMaxActive } = settings;
	const person = profile.email || profile.id;
	const [opened] = useState(() => readOpenedTwins(person));
	const [reactivating, setReactivating] = useState<string>();
	const [reactivateError, setReactivateError] = useState("");
	const activeCount = twins.data?.mine.length ?? 0;
	const creation = twinCreationMode(
		person,
		insightId,
		twins.data?.mine ?? [],
		personaMaxActive,
	);
	const atLimit = creation !== "create";
	const isBusy = twins.isLoading || reactivating !== undefined;
	const handleReactivate = async (twin: DigitalTwin): Promise<void> => {
		if (atLimit || isBusy) return;
		setReactivating(twin.id);
		setReactivateError("");
		try {
			await setPersonaActive(actions, twin.id, true);
			setExpanded(true);
			toast.add({
				type: "success",
				title: t("personaStatus.reactivated", { name: twin.name }),
			});
			twinUpdates.refresh();
		} catch (cause) {
			setReactivateError(
				cause instanceof Error
					? cause.message
					: t("personaStatus.reactivateError"),
			);
		} finally {
			// A refusal can mean another tab filled the last slot.
			twins.reload();
			setReactivating(undefined);
		}
	};
	const waiting = new Map<string, number>();
	for (const update of twinUpdates.data?.updates ?? [])
		waiting.set(update.twinId, (waiting.get(update.twinId) ?? 0) + 1);

	const term = query.trim().toLocaleLowerCase();
	const isFiltering = Boolean(term) || archetypeFilter !== "all";
	const matches = (twin: DigitalTwin, owner = twin.ownerName) =>
		(archetypeFilter === "all" || twin.archetype === archetypeFilter) &&
		(twin.name.toLocaleLowerCase().includes(term) ||
			Boolean(owner?.toLocaleLowerCase().includes(term)));
	// the filter shows only once some persona has an archetype to filter by
	const hasArchetypes = [
		...(twins.data?.mine ?? []),
		...(twins.data?.inactive ?? []),
		...(twins.data?.shared ?? []),
	].some((twin) => twin.archetype);
	const matchesMine = (twin: DigitalTwin) =>
		matches(twin, twin.ownerName || liveProfile?.name || profile.name);
	const mine = twins.data?.mine.filter(matchesMine) ?? [];
	const inactive = twins.data?.inactive.filter(matchesMine) ?? [];
	const shared = twins.data?.shared.filter((twin) => matches(twin)) ?? [];
	const visibleMine =
		isExpanded || isFiltering ? mine : mine.slice(0, PREVIEW_COUNT);
	const resultCount = mine.length + inactive.length + shared.length;
	return (
		<CollaborationPage>
			<div className="@container/twins">
				<CollaborationPageHeader
					title={lexicon.personas}
					description="The personas you share, and the personas other people share with you."
					layoutClassName="flex-col @3xl/twins:flex-row"
					className="mb-5"
					actions={
						<>
							{twins.data &&
								activeCount +
									twins.data.inactive.length +
									twins.data.shared.length >
									0 && (
									<InputGroup className="bg-card w-full sm:w-56 pointer-coarse:min-h-11">
										<InputGroupAddon>
											<Search aria-hidden="true" />
										</InputGroupAddon>
										<InputGroupInput
											type="search"
											aria-label="Find a persona or owner"
											placeholder="Find a persona or owner…"
											ref={searchRef}
											value={query}
											onChange={(event) =>
												setQuery(event.target.value)
											}
										/>
									</InputGroup>
								)}
							{hasArchetypes && (
								<Select
									items={ARCHETYPE_FILTER_ITEMS}
									value={archetypeFilter}
									onValueChange={(value) =>
										setArchetypeFilter(value ?? "all")
									}
								>
									<SelectTrigger
										aria-label="Filter by archetype"
										className="bg-card w-full sm:w-48 pointer-coarse:min-h-11"
									>
										<SelectValue />
									</SelectTrigger>
									<SelectContent>
										{ARCHETYPE_FILTER_ITEMS.map((item) => (
											<SelectItem
												key={item.value}
												value={item.value}
											>
												{item.label}
											</SelectItem>
										))}
									</SelectContent>
								</Select>
							)}
							{isBusy || creation === "full" ? (
								<Button
									disabled
									aria-describedby={
										atLimit ? limitId : undefined
									}
									className="pointer-coarse:min-h-11"
								>
									<Plus aria-hidden="true" />
									{t("personaStatus.create")}
								</Button>
							) : (
								<Link
									to="/twins/mine?create=true"
									className={cn(
										buttonVariants(),
										"pointer-coarse:min-h-11",
									)}
								>
									<Plus aria-hidden="true" />
									{creation === "resume"
										? t("personaStatus.finish")
										: t("personaStatus.create")}
								</Link>
							)}
						</>
					}
				>
					{atLimit && (
						<P id={limitId} className="text-sm">
							{t("personaStatus.limit", {
								count: personaMaxActive,
								max: personaMaxActive,
							})}
						</P>
					)}
				</CollaborationPageHeader>
				{twins.data ? (
					<div className="flex min-w-0 flex-col gap-6">
						<PersonaCard
							twinIds={twins.data.mine.map((twin) => twin.id)}
						/>
						{(!isFiltering || mine.length > 0) && (
							<section
								aria-labelledby={mineId}
								className="flex flex-col gap-3"
							>
								<div className="flex flex-wrap items-center gap-2">
									<H2
										id={mineId}
										className="text-xl font-semibold tracking-tight"
									>
										Personas You Share
									</H2>
									<Badge
										variant="outline"
										className="rounded-full tabular-nums"
									>
										{personaMaxActive === -1
											? t("personaStatus.activeOnly", {
													active: activeCount,
												})
											: t("personaStatus.active", {
													active: activeCount,
													max: personaMaxActive,
												})}
									</Badge>
									{!isFiltering &&
										mine.length > PREVIEW_COUNT && (
											<Button
												type="button"
												size="sm"
												variant="ghost"
												className="ms-auto pointer-coarse:min-h-11"
												aria-expanded={isExpanded}
												aria-controls={`${mineId}-cards`}
												onClick={() =>
													setExpanded(
														(value) => !value,
													)
												}
											>
												{isExpanded ? (
													<>
														Show fewer{" "}
														<ArrowUp aria-hidden="true" />
													</>
												) : (
													<>
														View all {mine.length}{" "}
														<ArrowRight aria-hidden="true" />
													</>
												)}
											</Button>
										)}
								</div>
								{mine.length > 0 && (
									<P className="text-muted-foreground -mt-2 text-sm">
										Each knows only what you copied into it.
									</P>
								)}
								{mine.length > 0 ? (
									<ul
										id={`${mineId}-cards`}
										className="grid items-start gap-3 @lg/twins:grid-cols-2 @2xl/twins:grid-cols-3 @4xl/twins:gap-4"
									>
										{visibleMine.map((twin) => (
											<OwnedTwinCard
												key={twin.id}
												twin={twin}
												updateCount={
													waiting.get(twin.id) ?? 0
												}
											/>
										))}
									</ul>
								) : inactive.length === 0 ? (
									<P className="text-muted-foreground rounded-xl border border-dashed p-6 text-sm">
										You are not sharing a persona yet.
										Create one, choose what it knows, then
										name the people who can ask it about
										you.
									</P>
								) : null}
							</section>
						)}
						{inactive.length > 0 && (
							<section
								aria-labelledby={inactiveId}
								className="flex flex-col gap-2"
							>
								<H2
									id={inactiveId}
									className="text-xl font-semibold tracking-tight"
								>
									{t("personaStatus.inactive")}
								</H2>
								{reactivateError && (
									<Alert variant="destructive">
										<AlertDescription>
											{reactivateError}
										</AlertDescription>
									</Alert>
								)}
								<ul className="grid gap-x-8 @lg/twins:grid-cols-2">
									{inactive.map((twin) => (
										<li
											key={twin.id}
											className="flex min-w-0 flex-wrap items-center gap-3 border-b py-3"
										>
											<H3 className="min-w-0 flex-1 text-base font-semibold wrap-anywhere">
												{twin.name}
											</H3>
											<Button
												type="button"
												variant="outline"
												size="sm"
												className="pointer-coarse:min-h-11"
												disabled={atLimit || isBusy}
												aria-label={`${t("personaStatus.reactivate")} ${twin.name}`}
												aria-describedby={
													atLimit
														? limitId
														: undefined
												}
												onClick={() =>
													void handleReactivate(twin)
												}
											>
												{reactivating === twin.id
													? t(
															"personaStatus.reactivating",
														)
													: t(
															"personaStatus.reactivate",
														)}
											</Button>
										</li>
									))}
								</ul>
							</section>
						)}
						{(!isFiltering || shared.length > 0) && (
							<section
								aria-labelledby={sharedId}
								className="flex flex-col gap-2"
							>
								<div className="flex items-center gap-2">
									<H2
										id={sharedId}
										className="text-xl font-semibold tracking-tight"
									>
										Shared With You
									</H2>
									<Badge
										variant="outline"
										className="rounded-full tabular-nums"
									>
										{shared.length}
									</Badge>
								</div>
								{shared.length > 0 ? (
									<ul className="grid gap-x-8 @lg/twins:grid-cols-2">
										{shared.map((twin) => (
											<li
												key={twin.id}
												className="flex min-w-0 items-center gap-3 border-b py-3"
											>
												<AgentAvatar
													agent={{
														name: twin.name,
														avatar: agentImageUrl(
															twin.id,
														),
													}}
												/>
												<div className="min-w-0 flex-1">
													<div className="flex flex-wrap items-center gap-x-2 gap-y-1">
														<H3 className="min-w-0 text-base leading-snug font-semibold wrap-anywhere">
															{twin.name}
														</H3>
														{!opened.has(
															twin.id,
														) && (
															<Badge variant="secondary">
																New
															</Badge>
														)}
														{twin.archetype && (
															<TwinArchetypeBadge
																archetype={
																	twin.archetype
																}
															/>
														)}
													</div>
													{twin.ownerName && (
														<P className="text-muted-foreground text-sm wrap-anywhere">
															By {twin.ownerName}
														</P>
													)}
												</div>
												<Link
													to={twinChatPath(twin.id)}
													aria-label={`Chat: ${twin.name}`}
													className={cn(
														buttonVariants({
															variant: "ghost",
															size: "sm",
														}),
														"pointer-coarse:min-h-11",
													)}
												>
													Chat{" "}
													<ArrowUpRight aria-hidden="true" />
												</Link>
											</li>
										))}
									</ul>
								) : (
									<P className="text-muted-foreground border-t py-3 text-sm">
										No one has shared a persona with you
										yet. When someone does, it shows here.
									</P>
								)}
							</section>
						)}
						{isFiltering && resultCount === 0 && (
							<div className="flex flex-col items-start gap-2">
								<H2 className="text-lg">
									No matching personas
								</H2>
								<P className="text-muted-foreground text-sm">
									Try a different persona, owner name or
									archetype.
								</P>
								<Button
									type="button"
									variant="outline"
									size="sm"
									onClick={() => {
										setQuery("");
										setArchetypeFilter("all");
										searchRef.current?.focus();
									}}
								>
									Clear search and filter
								</Button>
							</div>
						)}
						<output className="sr-only">
							{isFiltering
								? `${resultCount} matching personas`
								: ""}
						</output>
					</div>
				) : twins.error ? (
					<Alert variant="destructive">
						<AlertTitle>Could not load your personas</AlertTitle>
						<AlertDescription>
							{twins.error}
							<Button
								type="button"
								variant="outline"
								onClick={twins.reload}
							>
								Try again
							</Button>
						</AlertDescription>
					</Alert>
				) : (
					<div className="flex flex-col gap-4">
						<Skeleton className="h-32 w-full" />
						<Skeleton className="h-7 w-40" />
						<Skeleton className="h-40 w-full" />
						<output className="sr-only">Loading personas…</output>
					</div>
				)}
			</div>
		</CollaborationPage>
	);
}
