import {
	ArrowRight,
	Bot,
	Building2,
	Check,
	Clock,
	Globe,
	Hash,
	Inbox,
	Mail,
	Plus,
	Send,
	Sparkles,
	Star,
	UserRound,
	X,
	Zap,
} from "lucide-react";
import {
	type ReactNode,
	useEffect,
	useId,
	useMemo,
	useRef,
	useState,
} from "react";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import { Input } from "@semoss/ui/input";
import { Label } from "@semoss/ui/label";
import { Progress } from "@semoss/ui/progress";
import { Switch } from "@semoss/ui/switch";
import { P } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import { AppName } from "@/components/common/brand";
import { PersonAvatar } from "../collaboration/components/person-avatar";
import {
	type AccountSuggestion,
	type KeepOutSuggestion,
	LOOK_DAYS,
	listPeople,
	type MailboxOverview,
	mailboxOverview,
	markPerson,
	type OnboardingPerson,
	type RuleKind,
	saveAccounts,
	saveContacts,
	savePeople,
	saveRules,
	startClassify,
	startImport,
	suggestAccounts,
} from "./onboarding-api";
import type { OnboardingStepProps } from "./onboarding-step-props";
import {
	dotColor,
	Failure,
	formatCount,
	LoadingCards,
	message,
	ProgressRing,
	SelectCard,
	StatTile,
	StepActions,
	StepHeader,
} from "./onboarding-ui";
import { TeamsImportNotice } from "./teams-import-notice";
import { useFinishSetup } from "./use-finish-setup";
import { useJob } from "./use-job";
import { WorkContextCard } from "./work-context-card";

type StepProps = OnboardingStepProps;

const WINDOWS = [
	{ days: 7, label: "Last week", hint: "A quick look" },
	{ days: 30, label: "Last month", hint: "Recommended" },
];

const plural = (n: number, word: string) =>
	n === 1 ? word : word === "person" ? "people" : `${word}s`;
const capitalize = (text: string) =>
	text.charAt(0).toUpperCase() + text.slice(1);
const hostOf = (s: KeepOutSuggestion) =>
	s.kind === "never_domain" ? s.value : (s.value.split("@")[1] ?? "");

function toggled(set: Set<string>, key: string) {
	const next = new Set(set);
	if (next.has(key)) next.delete(key);
	else next.add(key);
	return next;
}

function Next({
	children,
	...props
}: { children: ReactNode } & React.ComponentProps<typeof Button>) {
	return (
		<Button size="lg" {...props}>
			{children}
			<ArrowRight aria-hidden="true" />
		</Button>
	);
}

/** Before anything is read: what setup does, and buttons to start or skip it. */
export function WelcomeStep({
	actions,
	onStart,
}: Pick<StepProps, "actions"> & { onStart: () => void }) {
	const { isFinishing, finish } = useFinishSetup(actions);
	return (
		<>
			<StepHeader
				eyebrow="Before you start"
				title="Set up with your mail"
			>
				Set up <AppName /> with your recent mail. Choose what to
				exclude, review your people and topics, and find conversations
				that need your attention. Nothing is read until you start.
			</StepHeader>
			<ul className="text-muted-foreground space-y-2 text-sm">
				<li>Choose how much recent mail to include.</li>
				<li>
					Exclude senders and domains you do not want in <AppName />.
				</li>
				<li>Review the people and topics suggested for you.</li>
			</ul>
			<StepActions>
				<Button
					variant="ghost"
					onClick={() => {
						void finish();
					}}
					disabled={isFinishing}
				>
					Skip for now
				</Button>
				<Next onClick={onStart} disabled={isFinishing}>
					Start setup
				</Next>
			</StepActions>
		</>
	);
}

export function MailboxStep({
	actions,
	eyebrow,
	onNext,
	days,
	onDays,
	onLoaded,
}: StepProps & {
	days: number;
	onDays: (days: number) => void;
	onLoaded: (overview: MailboxOverview) => void;
}) {
	const [overview, setOverview] = useState<MailboxOverview | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [attempt, setAttempt] = useState(0);
	const lastImport = useJob(actions, "import").job;
	// biome-ignore lint/correctness/useExhaustiveDependencies: attempt re-runs the read
	useEffect(() => {
		setError(null);
		mailboxOverview(actions)
			.then((out) => {
				setOverview(out);
				onLoaded(out);
			})
			.catch((cause: unknown) => setError(message(cause)));
	}, [actions, attempt]);

	const senders = overview?.topSenders.slice(0, 8) ?? [];

	return (
		<>
			<StepHeader eyebrow={eyebrow} title="Here is your mailbox">
				Review your recent mail and frequent senders. Choose a time
				range for setup; nothing is stored until you import.
			</StepHeader>
			{error && (
				<Failure
					error={error}
					onRetry={() => setAttempt((a) => a + 1)}
				/>
			)}
			{!overview && !error && (
				<LoadingCards label="Checking your mailbox..." />
			)}
			{overview && (
				<>
					<div className="flex items-center gap-4">
						<PersonAvatar
							name={overview.name || overview.address}
							email={overview.address}
							className="ring-primary/10 size-14 text-base ring-4"
						/>
						<div className="min-w-0">
							<div className="truncate text-lg font-semibold">
								{overview.name || overview.address}
							</div>
							<div className="text-muted-foreground flex items-center gap-2 text-sm">
								<span className="truncate">
									{overview.address}
								</span>
								<span className="bg-chart-2/10 text-chart-2 inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium">
									<span className="bg-chart-2 size-1.5 rounded-full" />
									Connected
								</span>
							</div>
						</div>
					</div>
					<div className="grid gap-3 sm:grid-cols-3">
						<StatTile
							label={`Inbox, ${LOOK_DAYS} days`}
							value={formatCount(
								overview.counts.inbox[String(LOOK_DAYS)],
							)}
							hint={`${formatCount(overview.counts.inbox["7"])} this week`}
							icon={
								<Inbox className="size-4" aria-hidden="true" />
							}
							tone="primary"
						/>
						<StatTile
							label={`Sent, ${LOOK_DAYS} days`}
							value={formatCount(
								overview.counts.sent[String(LOOK_DAYS)],
							)}
							hint={`${formatCount(overview.counts.sent["7"])} this week`}
							icon={
								<Send className="size-4" aria-hidden="true" />
							}
							tone="teal"
						/>
						<StatTile
							label="People you wrote to"
							value={formatCount(overview.wroteTo)}
							hint={`in Sent, last ${LOOK_DAYS} days`}
							icon={
								<UserRound
									className="size-4"
									aria-hidden="true"
								/>
							}
							tone="amber"
						/>
					</div>
					<div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
						<fieldset className="space-y-3">
							<legend className="mb-3 text-sm font-medium">
								How far back should we look?
							</legend>
							{WINDOWS.map((w) => {
								const selected = w.days === days;
								const count =
									(overview.counts.inbox[String(w.days)] ??
										0) +
									(overview.counts.sent[String(w.days)] ?? 0);
								return (
									<button
										key={w.days}
										type="button"
										aria-pressed={selected}
										onClick={() => onDays(w.days)}
										className={cn(
											"ring-border/70 hover:ring-border flex w-full items-center gap-4 rounded-2xl p-4 text-left ring-1 transition-all",
											selected &&
												"bg-primary/[0.05] ring-primary/70 ring-2",
										)}
									>
										<span
											className={cn(
												"flex size-4 shrink-0 items-center justify-center rounded-full border-2",
												selected
													? "border-primary"
													: "border-border",
											)}
										>
											{selected && (
												<span className="bg-primary size-2 rounded-full" />
											)}
										</span>
										<span className="flex-1">
											<span className="block text-sm font-medium">
												{w.label}
											</span>
											<span
												className={cn(
													"block text-xs",
													w.days === 30
														? "text-primary"
														: "text-muted-foreground",
												)}
											>
												{w.hint}
											</span>
										</span>
										<span className="text-right">
											<span className="block font-semibold tabular-nums">
												{formatCount(count)}
											</span>
											<span className="text-muted-foreground block text-xs">
												messages
											</span>
										</span>
									</button>
								);
							})}
						</fieldset>
						<div className="space-y-3">
							<h2 className="text-sm font-medium">
								People who write to you most
							</h2>
							<p className="text-muted-foreground text-xs">
								Colleagues and people you wrote to;
								notifications and receipts are left out.
							</p>
							<ul className="ring-border/70 divide-y rounded-2xl ring-1">
								{senders.map((s) => (
									<li
										key={s.address}
										className="flex items-center gap-3 px-3 py-2"
									>
										<PersonAvatar
											name={s.name || s.address}
											email={s.address}
											className="size-7"
										/>
										<span className="min-w-0 flex-1 truncate text-sm">
											{s.name || s.address}
										</span>
										{s.youWrote && (
											<span className="text-muted-foreground shrink-0 text-xs">
												you wrote to them
											</span>
										)}
										<span className="w-10 shrink-0 text-right text-sm tabular-nums">
											{formatCount(s.count)}
										</span>
									</li>
								))}
								{senders.length === 0 && (
									<li className="text-muted-foreground px-3 py-2 text-sm">
										No people yet in this window.
									</li>
								)}
							</ul>
						</div>
					</div>
					<StepActions
						note={
							lastImport?.status === "done"
								? `Imported before on ${new Date(lastImport.finishedAt).toLocaleDateString()}. Importing again only adds new mail.`
								: undefined
						}
					>
						<Next onClick={onNext}>Continue</Next>
					</StepActions>
				</>
			)}
		</>
	);
}

const KINDS: { kind: RuleKind; label: string; hint: string }[] = [
	{ kind: "never_sender", label: "Sender", hint: "name@example.com" },
	{ kind: "never_domain", label: "Domain", hint: "example.com" },
	{ kind: "never_keyword", label: "Keyword", hint: "at least 3 letters" },
];

export function KeepOutStep({
	actions,
	eyebrow,
	onNext,
	onBack,
	suggestions,
}: StepProps & { suggestions: KeepOutSuggestion[] }) {
	const [checked, setChecked] = useState(
		() =>
			new Set(
				suggestions
					.filter((s) => !s.alreadyKeptOut)
					.map((s) => s.value),
			),
	);
	const [added, setAdded] = useState<{ kind: RuleKind; value: string }[]>([]);
	const [kind, setKind] = useState<RuleKind>("never_sender");
	const [value, setValue] = useState("");
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const isKept = (s: KeepOutSuggestion) =>
		s.alreadyKeptOut || checked.has(s.value);
	// a kept domain covers its senders and subdomains; they fold into its card
	const coverOf = (s: KeepOutSuggestion) =>
		suggestions
			.filter(
				(d) =>
					d.kind === "never_domain" &&
					d.value !== s.value &&
					isKept(d) &&
					(hostOf(s) === d.value ||
						hostOf(s).endsWith(`.${d.value}`)),
			)
			.sort((a, b) => a.value.length - b.value.length)[0];
	const visible = suggestions.filter((s) => !coverOf(s));
	const coveredBy = (d: KeepOutSuggestion) =>
		suggestions.filter((s) => coverOf(s)?.value === d.value);
	const kept = visible.filter(isKept);
	const keptMessages = kept.reduce(
		(sum, s) =>
			sum +
			Math.max(
				s.count,
				coveredBy(s).reduce((n, c) => n + c.count, 0),
			),
		0,
	);

	const save = async () => {
		setSaving(true);
		setError(null);
		try {
			await saveRules(actions, [
				...kept
					.filter((s) => !s.alreadyKeptOut)
					.map((s) => ({ kind: s.kind, value: s.value })),
				...added,
			]);
			onNext();
		} catch (cause) {
			setError(message(cause));
		} finally {
			setSaving(false);
		}
	};

	return (
		<>
			<StepHeader
				eyebrow={eyebrow}
				title="Keep the noise out"
				aside={
					<div className="bg-primary/[0.07] ring-primary/20 rounded-2xl px-4 py-3 text-right ring-1">
						<div className="text-2xl font-semibold tabular-nums">
							{formatCount(keptMessages)}
						</div>
						<div className="text-muted-foreground text-xs">
							{plural(keptMessages, "message")} kept out
						</div>
					</div>
				}
			>
				Choose senders and domains to exclude. Their mail will not be
				imported, read, or sent to a model. Automated and bulk senders
				are selected by default.
			</StepHeader>
			{suggestions.length === 0 && (
				<p className="text-muted-foreground text-sm">
					Nothing to suggest for this mailbox.
				</p>
			)}
			<div className="grid gap-2.5 sm:grid-cols-2">
				{visible.map((s) => {
					const selected = isKept(s);
					const Icon = s.kind === "never_domain" ? Globe : Bot;
					const covered = coveredBy(s);
					const title =
						s.name && s.name !== s.value ? s.name : s.value;
					return (
						<SelectCard
							key={s.value}
							label={`Keep out ${s.value}`}
							selected={selected}
							disabled={s.alreadyKeptOut}
							onToggle={() =>
								setChecked((prev) => toggled(prev, s.value))
							}
						>
							<span
								className={cn(
									"flex size-9 shrink-0 items-center justify-center rounded-xl transition-colors",
									selected
										? "bg-primary/10 text-primary"
										: "bg-muted text-muted-foreground",
								)}
							>
								<Icon className="size-4" aria-hidden="true" />
							</span>
							<span className="min-w-0">
								<span className="block truncate text-sm font-medium">
									{s.kind === "never_domain"
										? `@${s.value}`
										: title}
								</span>
								{s.kind !== "never_domain" &&
									title !== s.value && (
										<span className="text-muted-foreground block truncate text-xs">
											{s.value}
										</span>
									)}
								<span className="text-muted-foreground mt-1 block text-xs">
									{s.alreadyKeptOut
										? "Already kept out"
										: covered.length
											? `Whole domain - covers ${covered.length} ${covered.length === 1 ? "sender" : "senders"}`
											: `${capitalize(s.reason)} - ${s.count} ${plural(s.count, "message")}`}
								</span>
							</span>
						</SelectCard>
					);
				})}
			</div>
			<div className="space-y-3 rounded-2xl border border-dashed p-4">
				<div className="text-sm font-medium">Add your own</div>
				{added.length > 0 && (
					<div className="flex flex-wrap gap-2">
						{added.map((a) => (
							<span
								key={`${a.kind}:${a.value}`}
								className="bg-primary/10 text-primary inline-flex items-center gap-1.5 rounded-full py-1 pr-1 pl-3 text-sm"
							>
								{a.kind === "never_keyword" && (
									<Hash
										className="size-3"
										aria-hidden="true"
									/>
								)}
								{a.value}
								<button
									type="button"
									aria-label={`Remove ${a.value}`}
									className="hover:bg-primary/15 rounded-full p-0.5"
									onClick={() =>
										setAdded((list) =>
											list.filter((x) => x !== a),
										)
									}
								>
									<X
										className="size-3.5"
										aria-hidden="true"
									/>
								</button>
							</span>
						))}
					</div>
				)}
				<form
					className="flex flex-wrap items-center gap-2"
					onSubmit={(event) => {
						event.preventDefault();
						const text = value.trim().toLowerCase();
						if (
							!text ||
							(kind === "never_keyword" && text.length < 3)
						)
							return;
						setAdded((list) => [...list, { kind, value: text }]);
						setValue("");
					}}
				>
					<div className="bg-muted inline-flex rounded-lg p-0.5">
						{KINDS.map((k) => (
							<button
								key={k.kind}
								type="button"
								aria-pressed={k.kind === kind}
								onClick={() => setKind(k.kind)}
								className={cn(
									"rounded-md px-3 py-1 text-xs font-medium transition-colors",
									k.kind === kind
										? "bg-card text-foreground shadow-sm"
										: "text-muted-foreground hover:text-foreground",
								)}
							>
								{k.label}
							</button>
						))}
					</div>
					<Input
						className="h-9 min-w-48 flex-1"
						value={value}
						placeholder={KINDS.find((k) => k.kind === kind)?.hint}
						aria-label="Add to keep out"
						onChange={(event) => setValue(event.target.value)}
					/>
					<Button type="submit" variant="outline">
						<Plus aria-hidden="true" /> Add
					</Button>
				</form>
			</div>
			{error && <Failure error={error} />}
			<StepActions onBack={onBack}>
				<Next onClick={save} disabled={saving}>
					{saving ? "Saving..." : "Save and continue"}
				</Next>
			</StepActions>
		</>
	);
}

// what the import is doing, in the owner's words; importing runs once for mail and once for Teams
function importLabel(step: string, mailReady: boolean): string {
	switch (step) {
		case "reading folders":
			return "Reading your Outlook folders";
		case "reading mail":
			return "Reading your mail";
		case "reading inbox":
			return "Reading your Inbox";
		case "reading sentitems":
			return "Reading your Sent mail";
		case "importing":
			return mailReady ? "Adding your Teams chats" : "Adding your mail";
		case "threads":
		case "directory":
		case "people":
			return "Finding who matters";
		case "reading Teams chats":
			return "Reading your Teams chats";
		case "ranking":
			return "Ranking who matters";
		default:
			return "Connecting to your mailbox";
	}
}

function named(value: unknown): { name: string; detail: string }[] {
	return Array.isArray(value)
		? value
				.filter(
					(item): item is Record<string, unknown> =>
						!!item && typeof item === "object",
				)
				.map((item) => ({
					name: String(item.name ?? ""),
					detail:
						typeof item.people === "number"
							? `${item.people} people, ${formatCount(Number(item.threads ?? 0))} conversations`
							: "",
				}))
				.filter((item) => item.name)
		: [];
}

function FoundRow({ label, children }: { label: string; children: ReactNode }) {
	return (
		<div className="grid gap-1 md:grid-cols-[11rem_minmax(0,1fr)] md:items-start">
			<P className="text-muted-foreground pt-0.5 text-xs">{label}</P>
			<div className="flex flex-wrap gap-1.5">{children}</div>
		</div>
	);
}

export function ImportStep({
	actions,
	eyebrow,
	onNext,
	onBack,
	days,
	onManager,
}: StepProps & { days: number; onManager: (id: string) => void }) {
	const { job, error, follow } = useJob(actions, "import");
	const [starting, setStarting] = useState(false);
	const [startError, setStartError] = useState<string | null>(null);
	const [startedHere, setStartedHere] = useState(false);
	const [teams, setTeams] = useState(true);
	const teamsId = useId();
	const manager = String(job?.counts.managerPersonId ?? "");
	useEffect(() => {
		if (manager) onManager(manager);
	}, [manager, onManager]);

	const running = job?.status === "running";
	const done = job?.status === "done";
	useEffect(() => {
		if (running) setStartedHere(true);
	}, [running]);

	const start = async () => {
		setStarting(true);
		setStartError(null);
		try {
			follow(await startImport(actions, days, teams));
			setStartedHere(true);
		} catch (cause) {
			setStartError(message(cause));
		} finally {
			setStarting(false);
		}
	};

	const active = job && (startedHere || done) && job.status !== "none";
	const counts = job?.counts ?? {};
	// mail is in and people are ranked; Teams chats may still be coming
	const mailReady = counts.mailReady === true;
	const progress = done ? 100 : (job?.progress ?? 0);
	const chats = Number(counts.teamsChats ?? 0);
	const chatsRead = Number(counts.teamsChatsRead ?? 0);
	const teamsLine =
		typeof counts.teamsMessages === "number"
			? `Teams: ${formatCount(counts.teamsMessages)} messages from ${formatCount(chats)} chats`
			: chats > 0
				? `Teams: ${formatCount(chatsRead)} of ${formatCount(chats)} chats read`
				: running && teams && !mailReady
					? "Teams chats come after your mail"
					: "";
	const topPeople = named(counts.topPeople);
	const outside = named(counts.outsideOrgs);
	const managerName =
		typeof counts.managerName === "string" ? counts.managerName : "";
	return (
		<>
			<StepHeader
				eyebrow={eyebrow}
				title={`Bring in the last ${days} days`}
			>
				Add recent email conversations to <AppName />. Include Teams
				chats if you want them in Work. Your exclusions still apply.
			</StepHeader>
			{active ? (
				<div className="flex flex-col gap-2">
					<div className="flex items-baseline justify-between gap-2 text-sm">
						<P className="font-medium">
							{done
								? "Import complete"
								: importLabel(job?.step ?? "", mailReady)}
						</P>
						<P className="text-muted-foreground tabular-nums">
							{progress}%
						</P>
					</div>
					<Progress value={progress} />
					{teamsLine && (
						<P className="text-muted-foreground text-sm">
							{teamsLine}
						</P>
					)}
				</div>
			) : (
				<div className="bg-muted/40 flex flex-col items-center gap-4 rounded-2xl px-6 py-10 text-center">
					<span className="bg-primary/10 text-primary flex size-14 items-center justify-center rounded-2xl">
						<Mail className="size-6" aria-hidden="true" />
					</span>
					<p className="text-muted-foreground max-w-sm text-sm">
						{done
							? "You imported before. Importing again picks up anything new and skips what is already here."
							: "Import your recent conversations to get started."}
					</p>
					<div className="bg-card ring-border/70 flex items-center gap-3 rounded-xl px-4 py-3 text-left ring-1">
						<Switch
							id={teamsId}
							checked={teams}
							onCheckedChange={setTeams}
						/>
						<Label htmlFor={teamsId} className="text-sm">
							Include Teams chats
							<span className="text-muted-foreground block text-xs font-normal">
								1:1, group and meeting chats from the same days
							</span>
						</Label>
					</div>
					<div className="flex flex-wrap justify-center gap-2">
						{[
							"Inbox and Sent",
							"No message bodies stored",
							"Keep-out rules applied",
						].map((chip) => (
							<span
								key={chip}
								className="bg-card ring-border/70 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs ring-1"
							>
								<Check
									className="text-primary size-3"
									aria-hidden="true"
								/>
								{chip}
							</span>
						))}
					</div>
					<Button
						size="lg"
						onClick={start}
						disabled={starting || !job}
					>
						{done ? `Import again` : `Start import`}
					</Button>
				</div>
			)}
			{active && (
				<div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
					<StatTile
						label="Messages"
						value={formatCount(counts.messages)}
					/>
					<StatTile
						label="Threads"
						value={formatCount(counts.threads ?? 0)}
						tone="primary"
					/>
					<StatTile
						label="People"
						value={formatCount(counts.newPeople ?? 0)}
						tone="teal"
					/>
					<StatTile
						label="Kept out"
						value={formatCount(counts.keptOut ?? 0)}
						tone="muted"
					/>
				</div>
			)}
			{active &&
				(managerName || topPeople.length > 0 || outside.length > 0) && (
					<section
						aria-label="Found so far"
						className="flex flex-col gap-3 rounded-lg border p-4"
					>
						<P className="text-sm font-medium">Found so far</P>
						{managerName && (
							<FoundRow label="Your manager">
								<Badge variant="secondary">{managerName}</Badge>
							</FoundRow>
						)}
						{topPeople.length > 0 && (
							<FoundRow label="You talk with most">
								{topPeople.map((person) => (
									<Badge
										key={person.name}
										variant="secondary"
									>
										{person.name}
									</Badge>
								))}
							</FoundRow>
						)}
						{outside.length > 0 && (
							<FoundRow label="Outside organizations">
								{outside.map((org) => (
									<Badge
										key={org.name}
										variant="outline"
										title={org.detail}
									>
										{org.name}
									</Badge>
								))}
							</FoundRow>
						)}
					</section>
				)}
			{active && <TeamsImportNotice counts={counts} />}
			{job?.status === "failed" && (
				<Failure
					error={job.error || "The import stopped."}
					onRetry={start}
				/>
			)}
			{(startError || error) && (
				<Failure error={startError || error || ""} />
			)}
			<WorkContextCard actions={actions} />
			<StepActions
				onBack={running || starting ? undefined : onBack}
				note={
					running && mailReady
						? "Teams chats keep importing while you go on."
						: undefined
				}
			>
				{done && (
					<Button
						variant="outline"
						size="lg"
						onClick={start}
						disabled={starting}
					>
						{starting ? "Starting import..." : "Import again"}
					</Button>
				)}
				{(done || (running && mailReady)) && (
					<Next
						disabled={starting}
						onClick={onNext}
						variant={startedHere ? "default" : "outline"}
					>
						Continue
					</Next>
				)}
			</StepActions>
		</>
	);
}

// suggested VIPs: the manager plus the strongest few, so there is never just one
const VIP_SUGGESTIONS = 3;

function StrengthMeter({ value }: { value: number }) {
	const filled = Math.max(1, Math.round(value / 20));
	return (
		<span className="flex gap-0.5" title={`Strength ${value} of 100`}>
			{[1, 2, 3, 4, 5].map((n) => (
				<span
					key={n}
					className={cn(
						"h-1.5 w-3 rounded-full",
						n <= filled ? "bg-primary" : "bg-muted",
					)}
				/>
			))}
		</span>
	);
}

function PersonCard({
	person,
	vip,
	followed,
	manager,
	onVip,
	onFollow,
	featured,
	vipReason,
}: {
	person: OnboardingPerson;
	/** Why Brain starred this person, while the star is still its suggestion. */
	vipReason?: string;
	vip: boolean;
	followed: boolean;
	manager: boolean;
	onVip: () => void;
	onFollow: () => void;
	featured?: boolean;
}) {
	const org = person.email.split("@")[1]?.split(".")[0] ?? "";
	const subtitle = manager
		? "Your manager"
		: person.title ||
			[capitalize(person.relationship), capitalize(org)]
				.filter(Boolean)
				.join(" - ");
	return (
		<div
			className={cn(
				"ring-border/70 relative flex h-full items-center gap-3 rounded-2xl ring-1 transition-all",
				featured
					? "flex-col p-4 pt-5 text-center"
					: "min-w-0 flex-wrap p-3",
				vip && "bg-chart-4/[0.07] ring-chart-4/40",
				!followed && "opacity-55",
			)}
		>
			<PersonAvatar
				name={person.name}
				email={person.email}
				className={featured ? "size-14 text-base" : "size-9"}
			/>
			<div className={cn("min-w-0", featured ? "w-full" : "flex-1")}>
				<div className="truncate text-sm font-medium">
					{person.name}
				</div>
				<div className="text-muted-foreground truncate text-xs">
					{subtitle}
				</div>
				{vip && vipReason && (
					<div className="text-chart-4 truncate text-xs">
						Maybe a VIP: {vipReason}
					</div>
				)}
				{person.follow === "suggested" && person.followReason && (
					<div className="text-muted-foreground truncate text-xs">
						{person.followReason}
					</div>
				)}
				<div
					className={cn("mt-1.5 flex", featured && "justify-center")}
				>
					<StrengthMeter value={person.strength} />
				</div>
			</div>
			<div
				className={cn(
					"flex items-center gap-1",
					featured && "absolute top-2 right-2",
				)}
			>
				<button
					type="button"
					aria-pressed={vip}
					aria-label={`${person.name} is a VIP`}
					onClick={onVip}
					className={cn(
						"rounded-full p-2 transition-all hover:scale-110",
						vip
							? "text-chart-4"
							: "text-muted-foreground/40 hover:text-chart-4",
					)}
				>
					<Star
						className={cn("size-5", vip && "fill-chart-4")}
						aria-hidden="true"
					/>
				</button>
			</div>
			<Button
				variant={followed ? "secondary" : "outline"}
				size="sm"
				aria-pressed={followed}
				disabled={vip}
				onClick={onFollow}
				className={featured ? "w-full" : undefined}
			>
				{followed ? "Following" : "Follow"}
			</Button>
		</div>
	);
}

/** Who you follow: Brain's suggestions from the org chart and two-way mail, VIPs starred among them. */
export function PeopleStep({
	actions,
	eyebrow,
	onNext,
	onBack,
	selfEmail,
	managerId,
}: StepProps & { selfEmail: string; managerId: string }) {
	const [people, setPeople] = useState<OnboardingPerson[] | null>(null);
	const [followed, setFollowed] = useState<Set<string>>(new Set());
	const [vips, setVips] = useState<Set<string>>(new Set());
	const [vipReasons, setVipReasons] = useState<Map<string, string>>(
		new Map(),
	);
	const [error, setError] = useState<string | null>(null);
	const [saving, setSaving] = useState(false);
	const [showAll, setShowAll] = useState(false);
	// automated and list senders: never followed or starred, one tap makes one a person
	const [automated, setAutomated] = useState<OnboardingPerson[]>([]);
	const [showAutomated, setShowAutomated] = useState(false);
	const automatedId = useId();
	// follow someone Brain did not suggest
	const [query, setQuery] = useState("");
	const [found, setFound] = useState<OnboardingPerson[]>([]);
	// setup resumed after a reload skips the mailbox step, so the owner's address comes from their own record
	const [savedSelf, setSavedSelf] = useState("");
	const self = (selfEmail || savedSelf).toLowerCase();
	useEffect(() => {
		Promise.all([
			listPeople(actions, { follow: "following" }),
			listPeople(actions, { follow: "suggested" }),
			listPeople(actions, { relationship: "automated" }),
			selfEmail ? [] : listPeople(actions, { relationship: "self" }),
		])
			.then(async ([following, suggested, bots, [owner]]) => {
				const address = (selfEmail || owner?.email || "").toLowerCase();
				const mine = (p: OnboardingPerson) =>
					p.email.toLowerCase() !== address && !p.automated;
				setSavedSelf(owner?.email ?? "");
				let list = [...following, ...suggested].filter(mine);
				// data from before follow suggestions: the strongest contacts instead
				if (!list.length)
					list = (await listPeople(actions))
						.filter(mine)
						.slice(0, 24);
				list.sort((a, b) => b.strength - a.strength);
				setPeople(list);
				setAutomated(bots);
				setFollowed(
					new Set(
						list
							.filter((p) => p.follow !== "declined")
							.map((p) => p.id),
					),
				);
				const chosen = list.filter((p) => p.vip).map((p) => p.id);
				const reasons = new Map<string, string>();
				// nobody starred yet: suggest the manager and the strongest contacts, saying why
				if (!chosen.length) {
					if (managerId && list.some((p) => p.id === managerId)) {
						chosen.push(managerId);
						reasons.set(managerId, "your manager");
					}
					let strongest = 0;
					for (const p of list)
						if (
							strongest < VIP_SUGGESTIONS &&
							p.strength > 0 &&
							!chosen.includes(p.id)
						) {
							chosen.push(p.id);
							reasons.set(
								p.id,
								p.followReason
									? p.followReason.charAt(0).toLowerCase() +
											p.followReason.slice(1)
									: "one of your strongest contacts",
							);
							strongest++;
						}
				}
				setVips(new Set(chosen));
				setVipReasons(reasons);
			})
			.catch((cause: unknown) => setError(message(cause)));
	}, [actions, selfEmail, managerId]);

	useEffect(() => {
		const q = query.trim();
		if (q.length < 2) {
			setFound([]);
			return;
		}
		let isCurrent = true;
		const timer = setTimeout(() => {
			listPeople(actions, { query: q })
				.then((list) => {
					if (isCurrent)
						setFound(
							list.filter(
								(p) =>
									!p.automated &&
									p.email.toLowerCase() !== self &&
									!people?.some((known) => known.id === p.id),
							),
						);
				})
				.catch(() => {
					if (isCurrent) setFound([]);
				});
		}, 250);
		return () => {
			isCurrent = false;
			clearTimeout(timer);
		};
	}, [actions, query, people, self]);

	const add = (person: OnboardingPerson) => {
		setPeople((prev) => [...(prev ?? []), person]);
		setFollowed((prev) => new Set(prev).add(person.id));
		setFound((prev) => prev.filter((p) => p.id !== person.id));
	};

	const rescue = async (person: OnboardingPerson) => {
		setError(null);
		try {
			const mine = self.split("@")[1];
			await markPerson(
				actions,
				person.id,
				mine && person.email.toLowerCase().endsWith(`@${mine}`)
					? "colleague"
					: "external",
			);
			setAutomated((prev) => prev.filter((p) => p.id !== person.id));
			add({ ...person, automated: false });
		} catch (cause) {
			setError(message(cause));
		}
	};

	const save = async () => {
		if (!people) return;
		setSaving(true);
		setError(null);
		try {
			const changes: {
				id: string;
				vip?: boolean;
				follow?: string | null;
			}[] = [];
			for (const p of people) {
				const vip = vips.has(p.id);
				// unfollowing a suggestion declines it, so Brain does not suggest it again
				const follow =
					vip || followed.has(p.id)
						? "following"
						: p.follow === "suggested" || p.follow === "following"
							? "declined"
							: p.follow;
				const change: {
					id: string;
					vip?: boolean;
					follow?: string | null;
				} = { id: p.id };
				if (vip !== p.vip) change.vip = vip;
				if (follow !== p.follow) change.follow = follow;
				if (Object.keys(change).length > 1) changes.push(change);
			}
			await savePeople(actions, changes);
			onNext();
		} catch (cause) {
			setError(message(cause));
		} finally {
			setSaving(false);
		}
	};

	const card = (p: OnboardingPerson, featured?: boolean) => (
		<PersonCard
			person={p}
			vip={vips.has(p.id)}
			followed={followed.has(p.id) || vips.has(p.id)}
			manager={p.id === managerId}
			vipReason={vipReasons.get(p.id)}
			onVip={() => {
				setVips((prev) => toggled(prev, p.id));
				setFollowed((prev) => new Set(prev).add(p.id));
			}}
			onFollow={() => setFollowed((prev) => toggled(prev, p.id))}
			featured={featured}
		/>
	);
	const following = new Set([...followed, ...vips]).size;

	return (
		<>
			<StepHeader
				eyebrow={eyebrow}
				title="Who you follow"
				aside={
					<div className="bg-chart-4/15 flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-medium">
						<Star
							className="fill-chart-4 text-chart-4 size-4"
							aria-hidden="true"
						/>
						{following} following - {vips.size} VIPs
					</div>
				}
			>
				Choose who to follow and mark your VIPs. Requests from people
				you follow rank higher in Work; VIP requests go to the top.
				Other mail can still appear in Work.
			</StepHeader>
			<P className="text-muted-foreground text-sm">
				<strong className="text-foreground font-medium">
					Automated and mailing-list senders are ignored by default.
				</strong>{" "}
				They are not followed or suggested as VIPs. Conversations
				classified as automated are left out of topic suggestions and
				Work. Nothing is deleted from your mailbox.
			</P>
			{!people && !error && (
				<LoadingCards label="Finding your people..." count={6} />
			)}
			{people && people.length === 0 && (
				<p className="text-muted-foreground text-sm">
					No one yet; import first, or search below.
				</p>
			)}
			{people && people.length > 0 && (
				<>
					<section className="space-y-3">
						<h2 className="text-sm font-medium">
							Your inner circle
						</h2>
						<ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
							{people.slice(0, 4).map((p) => (
								<li key={p.id}>{card(p, true)}</li>
							))}
						</ul>
					</section>
					{people.length > 4 && (
						<section className="space-y-3">
							<h2 className="text-sm font-medium">
								Also suggested
							</h2>
							<ul className="grid gap-2 sm:grid-cols-2">
								{people
									.slice(4, showAll ? undefined : 14)
									.map((p) => (
										<li key={p.id}>{card(p)}</li>
									))}
							</ul>
							{!showAll && people.length > 14 && (
								<Button
									variant="ghost"
									size="sm"
									onClick={() => setShowAll(true)}
								>
									Show {people.length - 14} more
								</Button>
							)}
						</section>
					)}
				</>
			)}
			<section className="space-y-2">
				<h2 className="text-sm font-medium">Follow someone else</h2>
				<Input
					value={query}
					onChange={(event) => setQuery(event.target.value)}
					placeholder="Search by name or email"
					aria-label="Search people to follow"
					className="max-w-sm"
				/>
				{found.length > 0 && (
					<ul className="grid gap-2 sm:grid-cols-2">
						{found.map((p) => (
							<li
								key={p.id}
								className="ring-border/70 flex items-center gap-3 rounded-2xl p-2.5 ring-1"
							>
								<PersonAvatar
									name={p.name}
									email={p.email}
									className="size-9"
								/>
								<div className="min-w-0 flex-1">
									<div className="truncate text-sm font-medium">
										{p.name}
									</div>
									<div className="text-muted-foreground truncate text-xs">
										{p.title || p.email}
									</div>
								</div>
								<Button
									variant="outline"
									size="sm"
									onClick={() => add(p)}
								>
									Follow
								</Button>
							</li>
						))}
					</ul>
				)}
			</section>
			{automated.length > 0 && (
				<section className="space-y-3">
					<Button
						variant="ghost"
						size="sm"
						className="text-muted-foreground -ml-3"
						aria-expanded={showAutomated}
						aria-controls={automatedId}
						onClick={() => setShowAutomated((value) => !value)}
					>
						<Bot className="size-4" aria-hidden="true" />
						Review ignored senders ({automated.length})
					</Button>
					<div
						id={automatedId}
						hidden={!showAutomated}
						className="space-y-3"
					>
						<P className="text-muted-foreground text-sm">
							These senders are treated as automated or mailing
							lists, not people. Sender typing is separate from
							your keep-out rules, which prevent mail from being
							imported or read.
						</P>
						<ul className="grid gap-2 sm:grid-cols-2">
							{automated.map((p) => (
								<li
									key={p.id}
									className="ring-border/70 flex min-w-0 flex-wrap items-center gap-3 rounded-lg p-3 ring-1"
								>
									<PersonAvatar
										name={p.name}
										email={p.email}
										className="size-9"
									/>
									<div className="min-w-0 flex-1">
										<div className="text-sm font-medium wrap-anywhere">
											{p.name}
										</div>
										<div className="text-muted-foreground text-xs break-all">
											{p.email}
										</div>
										<Badge
											variant="secondary"
											className="mt-1"
										>
											Ignored
										</Badge>
									</div>
									<Button
										variant="ghost"
										size="sm"
										className="w-full"
										aria-label={`Treat as person: ${p.name}`}
										onClick={() => void rescue(p)}
									>
										Treat as person
									</Button>
								</li>
							))}
						</ul>
					</div>
				</section>
			)}
			{error && <Failure error={error} />}
			<StepActions onBack={onBack}>
				<Next onClick={save} disabled={saving || !people}>
					{saving ? "Saving..." : "Save and continue"}
				</Next>
			</StepActions>
		</>
	);
}

function AccountCard({
	account,
	index,
	selected,
	onToggle,
}: {
	account: AccountSuggestion;
	index: number;
	selected: boolean;
	onToggle: () => void;
}) {
	return (
		<SelectCard
			label={`Keep ${account.name}`}
			selected={selected}
			onToggle={onToggle}
		>
			<span
				className={cn(
					"flex size-10 shrink-0 items-center justify-center rounded-xl text-sm font-semibold text-white",
					dotColor(index),
				)}
			>
				{account.name.slice(0, 1).toUpperCase() || (
					<Building2 className="size-4" aria-hidden="true" />
				)}
			</span>
			<span className="min-w-0">
				<span
					className="block font-medium break-words"
					title={account.name}
				>
					{account.name}
				</span>
				<span
					className="text-muted-foreground block text-xs break-all"
					title={account.domain}
				>
					{account.domain}
				</span>
				<span className="text-muted-foreground mt-1 block text-xs">
					{account.people} {plural(account.people, "person")} -{" "}
					{account.threads} {plural(account.threads, "thread")}
					{account.twoWayThreads > 0 &&
						` - you wrote on ${account.twoWayThreads}`}
				</span>
			</span>
		</SelectCard>
	);
}

/** Outside organisations by email domain; your own organisation's domains are left out by the server. */
export function OutsideStep({ actions, onNext, onBack, eyebrow }: StepProps) {
	const [accounts, setAccounts] = useState<AccountSuggestion[] | null>(null);
	const [picked, setPicked] = useState<Set<string>>(new Set());
	// outside people kept by exact email; picked holds their ids beside the domains
	const [contacts, setContacts] = useState<OnboardingPerson[]>([]);
	const [email, setEmail] = useState("");
	const [addError, setAddError] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	// contacts an earlier attempt already kept; their organization must not be made again on a retry
	const kept = useRef(new Set<string>());
	useEffect(() => {
		suggestAccounts(actions)
			.then((list) => {
				setAccounts(list);
				setPicked(
					new Set(
						list.filter((a) => a.suggested).map((a) => a.domain),
					),
				);
			})
			.catch((cause: unknown) => setError(message(cause)));
	}, [actions]);

	const save = async () => {
		if (!accounts) return;
		setBusy(true);
		setError(null);
		try {
			// safe to send again: the server returns the account it already has for a domain
			await saveAccounts(
				actions,
				accounts.filter((a) => picked.has(a.domain)),
			);
			for (const contact of contacts) {
				if (!picked.has(contact.id) || kept.current.has(contact.id))
					continue;
				await saveContacts(actions, [contact]);
				kept.current.add(contact.id);
			}
			onNext();
		} catch (cause) {
			setError(message(cause));
		} finally {
			setBusy(false);
		}
	};

	const addContact = async () => {
		const wanted = email.trim().toLowerCase();
		if (!wanted.includes("@")) {
			setAddError("Enter a full email address.");
			return;
		}
		setAddError(null);
		try {
			const match = (await listPeople(actions, { query: wanted })).find(
				(p) => p.email.toLowerCase() === wanted,
			);
			if (!match) {
				setAddError(`No one with ${wanted} in your imported mail.`);
			} else if (
				match.relationship === "colleague" ||
				match.relationship === "self"
			) {
				setAddError(
					`${match.email} is in your organization; follow colleagues on the People step.`,
				);
			} else {
				setContacts((prev) =>
					prev.some((c) => c.id === match.id)
						? prev
						: [...prev, match],
				);
				setPicked((prev) => new Set(prev).add(match.id));
				setEmail("");
			}
		} catch (cause) {
			setAddError(message(cause));
		}
	};

	const strong = accounts?.filter((a) => a.suggested) ?? [];
	const weak = accounts?.filter((a) => !a.suggested) ?? [];
	const card = (a: AccountSuggestion, index: number) => (
		<AccountCard
			key={a.domain}
			account={a}
			index={index}
			selected={picked.has(a.domain)}
			onToggle={() => setPicked((prev) => toggled(prev, a.domain))}
		/>
	);
	return (
		<>
			<StepHeader eyebrow={eyebrow} title="Who you work with outside">
				Choose the clients, partners, and other organizations you work
				with. Review the suggestions and select the ones you want to
				keep.
			</StepHeader>
			{!accounts && !error && (
				<LoadingCards label="Finding organisations..." />
			)}
			{accounts && accounts.length === 0 && (
				<p className="text-muted-foreground text-sm">
					No outside organisations found.
				</p>
			)}
			{strong.length > 0 && (
				<div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
					{strong.map(card)}
				</div>
			)}
			{weak.length > 0 && (
				<section className="space-y-3">
					<h2 className="text-sm font-medium">Also seen</h2>
					<p className="text-muted-foreground text-xs">
						Other organizations found in your mail. Select any you
						work with.
					</p>
					<div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
						{weak.map((a, i) => card(a, strong.length + i))}
					</div>
				</section>
			)}
			<section className="space-y-3">
				<h2 className="text-sm font-medium">Add a specific person</h2>
				<p className="text-muted-foreground text-xs">
					Keep one outside contact by email instead of their whole
					organization, such as a client on a personal address.
				</p>
				{contacts.length > 0 && (
					<div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
						{contacts.map((c) => (
							<SelectCard
								key={c.id}
								label={`Keep ${c.name}`}
								selected={picked.has(c.id)}
								onToggle={() =>
									setPicked((prev) => toggled(prev, c.id))
								}
							>
								<PersonAvatar
									name={c.name}
									email={c.email}
									className="size-10"
								/>
								<span className="min-w-0">
									<span className="block font-medium break-words">
										{c.name}
									</span>
									<span className="text-muted-foreground block text-xs break-all">
										{c.email}
									</span>
								</span>
							</SelectCard>
						))}
					</div>
				)}
				<form
					className="flex max-w-md items-center gap-2"
					noValidate
					onSubmit={(event) => {
						event.preventDefault();
						void addContact();
					}}
				>
					<Input
						type="email"
						className="h-9 flex-1"
						value={email}
						placeholder="name@example.com"
						aria-label="Outside email to keep"
						onChange={(event) => setEmail(event.target.value)}
					/>
					<Button type="submit" variant="outline">
						<Plus aria-hidden="true" /> Add
					</Button>
				</form>
				{addError && (
					<P className="text-destructive text-xs" role="alert">
						{addError}
					</P>
				)}
			</section>
			{error && <Failure error={error} />}
			<StepActions onBack={onBack}>
				<Next onClick={save} disabled={busy || !accounts}>
					{busy ? "Saving..." : `Keep ${picked.size} and continue`}
				</Next>
			</StepActions>
		</>
	);
}

export { FilingStep } from "./filing-step";
export { TopicsStep } from "./topics-step";

const LANES = [
	{
		key: "needs_me",
		label: "Needs you",
		hint: "Asks waiting on your reply",
		icon: Zap,
		tone: "primary",
		ink: "text-primary",
	},
	{
		key: "waiting",
		label: "Waiting on others",
		hint: "You asked, they owe you",
		icon: Clock,
		tone: "teal",
		ink: "text-chart-2",
	},
	{
		key: "suggested",
		label: "Might need you",
		hint: "Your call, one tap each",
		icon: Sparkles,
		tone: "amber",
		ink: "text-chart-5",
	},
	{
		key: "fyi",
		label: "For your information",
		hint: "Worth knowing, no action",
		icon: Inbox,
		tone: "slate",
		ink: "text-chart-3",
	},
] as const;

export function WorkStep({ actions, onNext, onBack, eyebrow }: StepProps) {
	const { job, error, isLoading, follow } = useJob(
		actions,
		"classify",
		undefined,
		"sort",
	);
	const [startError, setStartError] = useState<string | null>(null);
	const [starting, setStarting] = useState(false);
	// Sort waits for Teams chats the import is still reading
	const { job: importJob } = useJob(actions, "import");
	const importing = importJob?.status === "running";
	const running = job?.status === "running";
	// the sort itself, not the topic filing that may come after it
	const failures = Number(job?.counts.errors ?? 0);
	// a few threads that failed to sort do not hold up onboarding; they can be retried here
	const done =
		!error && !isLoading && job?.status === "done" && job.mode !== "topics";
	const summary = useMemo(() => {
		const counts = job?.counts ?? {};
		return {
			topics: (counts.topics ?? {}) as Record<string, number>,
			work: (counts.work ?? {}) as Record<string, number>,
			done: Number(counts.done ?? 0),
			total: Number(counts.total ?? 0),
		};
	}, [job]);

	const start = async () => {
		setStarting(true);
		setStartError(null);
		try {
			follow(await startClassify(actions));
		} catch (cause) {
			setStartError(message(cause));
		} finally {
			setStarting(false);
		}
	};

	const { isFinishing, finish } = useFinishSetup(actions);

	return (
		<>
			{done ? (
				<div className="flex flex-col items-center gap-3 text-center">
					<span className="zoom-in-50 animate-in from-primary to-chart-2 shadow-primary/30 flex size-16 items-center justify-center rounded-3xl bg-gradient-to-br text-white shadow-lg duration-500">
						<Sparkles className="size-7" aria-hidden="true" />
					</span>
					<p className="text-primary text-xs font-medium tracking-widest uppercase">
						Sorted
					</p>
					<h2 className="text-2xl font-semibold tracking-tight md:text-3xl">
						Your mail is sorted
					</h2>
					<p className="text-muted-foreground max-w-md text-sm">
						{formatCount(summary.work.automated ?? 0)} automated
						threads set aside. Next, choose the topics you want to
						track.
					</p>
				</div>
			) : (
				<StepHeader eyebrow={eyebrow} title="Sort your threads">
					Find conversations that need your response, are waiting on
					others, or are for your information. Automated mail is set
					aside; uncertain items are left for you to review.
				</StepHeader>
			)}
			{running && (
				<div className="flex flex-col items-center gap-3">
					<ProgressRing value={job?.progress ?? 0}>
						<span className="text-muted-foreground text-xs tabular-nums">
							{summary.done} of {summary.total || "..."}
						</span>
					</ProgressRing>
					<p className="text-muted-foreground text-sm">
						Sorting your threads...
					</p>
				</div>
			)}
			<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
				{LANES.map((lane) => (
					<StatTile
						key={lane.key}
						label={lane.label}
						value={
							done ? (
								formatCount(summary.work[lane.key] ?? 0)
							) : (
								<lane.icon
									className={cn("size-7", lane.ink)}
									aria-hidden="true"
								/>
							)
						}
						hint={lane.hint}
						tone={lane.tone}
					/>
				))}
			</div>
			{isLoading && (
				<LoadingCards label="Checking your sorting progress..." />
			)}
			{importing && !running && !done && (
				<P className="text-muted-foreground text-sm">
					Your Teams chats are still importing
					{Number(importJob?.counts.teamsChats ?? 0) > 0
						? ` (${formatCount(Number(importJob?.counts.teamsChatsRead ?? 0))} of ${formatCount(Number(importJob?.counts.teamsChats))} chats)`
						: ""}
					. Sorting starts once they are in.
				</P>
			)}
			{job?.status === "failed" && (
				<Failure
					error={job.error || "Sorting stopped."}
					onRetry={start}
				/>
			)}
			{job?.status === "done" && failures > 0 && (
				<Failure
					error={`${formatCount(failures)} ${failures === 1 ? "thread" : "threads"} could not be sorted. You can continue, or retry ${failures === 1 ? "it" : "them"}.`}
					onRetry={starting ? undefined : start}
				/>
			)}
			{(startError || error) && (
				<Failure error={startError || error || ""} />
			)}
			<StepActions onBack={running || starting ? undefined : onBack}>
				{!done && (
					<Button
						variant="ghost"
						onClick={() => {
							void finish();
						}}
						disabled={
							running || starting || isLoading || isFinishing
						}
					>
						Skip for now
					</Button>
				)}
				{!running && !done && (
					<Next
						onClick={start}
						disabled={
							starting ||
							isLoading ||
							!!error ||
							!job ||
							importing
						}
					>
						Sort my threads
					</Next>
				)}
				{done && <Next onClick={onNext}>Pick your topics</Next>}
			</StepActions>
		</>
	);
}
