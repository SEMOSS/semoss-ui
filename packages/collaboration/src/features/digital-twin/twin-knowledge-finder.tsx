import {
	MessagesSquare,
	Plus,
	Search,
	ShieldAlert,
	Sparkles,
} from "lucide-react";
import {
	type ReactNode,
	useCallback,
	useEffect,
	useId,
	useRef,
	useState,
} from "react";
import {
	ConnectorItemAvatar,
	type ConnectorSavedFile,
	type ConnectorSavedItems,
	ConnectorSavedMark,
	microsoftItemKey,
	saveMicrosoftItem,
} from "@semoss/connectors";
import { useInsight } from "@semoss/sdk/react";
import { getFileIconComponent } from "@semoss/shared";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import { Checkbox } from "@semoss/ui/checkbox";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import {
	FieldError,
	FieldLabel,
	FieldLegend,
	FieldSet,
} from "@semoss/ui/field";
import {
	Form,
	FormField,
	FormSelect,
	FormSelectItem,
	FormTextarea,
	useForm,
	z,
	zodResolver,
} from "@semoss/ui/form";
import { Spinner } from "@semoss/ui/spinner";
import { toast } from "@semoss/ui/toast";
import { P } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import { tryParseJson } from "@semoss/utility/json";
import { isRecord } from "@semoss/utility/object";
import {
	OneDriveIcon,
	OutlookIcon,
	TeamsChatsIcon,
} from "@/components/common/app-icons";
import { connectorPersonPhotoUrl } from "@/features/collaboration/api/person-photo";
import { connectMicrosoft } from "@/features/connectors/api/microsoft";
import {
	suggestTwinKnowledge,
	TWIN_SUGGESTION_PROMPT_MAX,
	type TwinSuggestion,
	type TwinSuggestions,
	toMicrosoftItem,
} from "./api/twin-suggestions";
import { TwinKnowledgeSearchScene } from "./twin-knowledge-search-scene";

// how far back a search can be kept to, in days; 0 is any time
const WHEN = [
	{ days: "0", label: "Any time" },
	{ days: "7", label: "Past week" },
	{ days: "30", label: "Past month" },
	{ days: "90", label: "Past 3 months" },
	{ days: "365", label: "Past year" },
] as const;

const finderSchema = z.object({
	prompt: z
		.string()
		.trim()
		.min(1, "Say what this persona should know.")
		.max(
			TWIN_SUGGESTION_PROMPT_MAX,
			`Keep it to ${TWIN_SUGGESTION_PROMPT_MAX} characters or fewer.`,
		),
	// the two filters; as they start, everything is searched
	kinds: z
		.array(z.enum(["email", "chat", "file"]))
		.min(1, "Choose at least one place to look in."),
	sinceDays: z.enum(["0", "7", "30", "90", "365"]),
});
type FinderValues = z.infer<typeof finderSchema>;
type Kind = FinderValues["kinds"][number];

/** The kinds to look for once one of them is ticked or unticked. */
const withKind = (chosen: Kind[], kind: Kind, isOn: boolean): Kind[] =>
	isOn ? [...chosen, kind] : chosen.filter((entry) => entry !== kind);

// the kinds in the order they are listed, named as the rest of the page names them, the place each is searched for
// in, and how each says who it is from
const KINDS = [
	{
		kind: "email",
		label: "Emails",
		place: "Outlook",
		icon: OutlookIcon,
		by: "From",
	},
	{
		kind: "chat",
		label: "Teams chats",
		place: "Teams chats",
		icon: TeamsChatsIcon,
		by: "Message from",
	},
	{
		kind: "file",
		label: "Files",
		place: "OneDrive",
		icon: OneDriveIcon,
		by: "Last changed by",
	},
] as const;

const UUID_RE =
	/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CONTAINS_UUID_RE =
	/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

function sensitivityOf(row: TwinSuggestion): {
	label?: string;
	warning?: string;
} {
	const rawLabel = row.sensitivityLabel?.trim();
	const label = rawLabel && !UUID_RE.test(rawLabel) ? rawLabel : undefined;
	const rawWarning = row.sensitivityWarning?.trim();
	const warning =
		rawWarning && (!rawLabel || label || !CONTAINS_UUID_RE.test(rawWarning))
			? rawWarning
			: undefined;
	return { label, warning };
}

/** What a suggestion is called where it has no title of its own. */
const nameOf = (suggestion: TwinSuggestion): string =>
	suggestion.title ||
	(suggestion.kind === "chat" ? "Teams chat" : "No subject");

interface TwinKnowledgeFinderProps {
	/** Optional twin id to enable "Find new material" since last update and exclude existing copies. */
	twinId?: string;
	/** Optional count of people with access to this Shared Twin, shown in confirmation copy. */
	sharedCount?: number;
	/** Incrementing counter to trigger a "Find new material" search from the parent header. */
	findNewSignal?: number;
	/** What the owner already put in: its suggestion says so in place of offering it again. */
	savedItems: ConnectorSavedItems;
	/**
	 * Takes an item once it is saved into the page's files, as a viewer hands
	 * one over. The item stays busy until what this returns settles.
	 */
	onSaved: (file: ConnectorSavedFile) => void | Promise<void>;
}

/**
 * Finds what a Digital Twin could know from one description: the server
 * searches the owner's own Outlook, Teams chats and OneDrive for it and lists
 * the emails, chats and files that fit, each with the reason. The owner can
 * keep a search to some of the three, and to a stretch of time. Nothing is
 * added until the owner adds it, one at a time or all at once; an added item
 * is saved into the page's files the way its own viewer saves it, so the
 * viewers' lists mark it too.
 */
export function TwinKnowledgeFinder({
	twinId,
	sharedCount,
	findNewSignal = 0,
	savedItems,
	onSaved,
}: TwinKnowledgeFinderProps) {
	const { actions, insightId } = useInsight();
	const id = useId();
	const form = useForm<FinderValues>({
		resolver: zodResolver(finderSchema),
		defaultValues: {
			prompt: "",
			kinds: KINDS.map((entry) => entry.kind),
			sinceDays: "0",
		},
	});
	const { errors, isSubmitting } = form.formState;
	// as the filters stand: they cannot change while a search runs
	const kinds = form.watch("kinds");
	const sinceDays = form.watch("sinceDays");
	const isNarrowed = kinds.length < KINDS.length || sinceDays !== "0";
	const [isFindingNew, setIsFindingNew] = useState(false);
	const isSearching = isSubmitting || isFindingNew;
	const [found, setFound] = useState<TwinSuggestions | null>(null);
	const [needsSignIn, setNeedsSignIn] = useState(false);
	const [busyKeys, setBusyKeys] = useState<ReadonlySet<string>>(
		() => new Set(),
	);
	const [isAddingAll, setIsAddingAll] = useState(false);
	const [pendingConfirm, setPendingConfirm] = useState<TwinSuggestion | null>(
		null,
	);
	// read at once, so a second press before the row redraws does not add an item twice
	const runningKeysRef = useRef(new Set<string>());
	const resultsRef = useRef<HTMLDivElement>(null);
	useEffect(() => {
		// a short panel, as the create steps have, would leave the search under its fold
		if (isSearching)
			resultsRef.current?.scrollIntoView?.({ block: "nearest" });
	}, [isSearching]);

	const runSuggest = useCallback(
		async (
			prompt: string,
			selectedKinds: Kind[],
			selectedSinceDays: string,
			onlyNew = false,
		): Promise<void> => {
			setNeedsSignIn(false);
			form.clearErrors("root.server");
			let next: TwinSuggestions;
			try {
				next = await suggestTwinKnowledge(actions, prompt, {
					kinds:
						selectedKinds.length < KINDS.length
							? selectedKinds
							: undefined,
					sinceDays: Number(selectedSinceDays) || undefined,
					...(onlyNew && twinId
						? { twinId, excludeExisting: true }
						: {}),
				});
			} catch (cause) {
				const reason = cause instanceof Error ? cause.message : "";
				const account = tryParseJson(reason);
				const isSignIn =
					isRecord(account) && typeof account.type === "string";
				setNeedsSignIn(isSignIn);
				form.setError("root.server", {
					type: "server",
					message: isSignIn
						? "Sign in to Microsoft 365 to search your Outlook, Teams chats and OneDrive."
						: reason || "The search did not work. Try again.",
				});
				return;
			}
			setFound(next);
		},
		[actions, form, twinId],
	);

	const handleSubmit = async ({
		prompt,
		kinds: chosenKinds,
		sinceDays: chosenDays,
	}: FinderValues): Promise<void> => {
		await runSuggest(prompt, chosenKinds, chosenDays, false);
	};

	const handleFindNewMaterial = useCallback(async (): Promise<void> => {
		if (!twinId || isSearching) return;
		setIsFindingNew(true);
		try {
			await runSuggest(
				form.getValues("prompt"),
				form.getValues("kinds"),
				form.getValues("sinceDays"),
				true,
			);
		} finally {
			setIsFindingNew(false);
		}
	}, [form, isSearching, runSuggest, twinId]);

	const handledSignalRef = useRef(0);
	useEffect(() => {
		if (findNewSignal > handledSignalRef.current && twinId) {
			handledSignalRef.current = findNewSignal;
			void handleFindNewMaterial();
		}
	}, [findNewSignal, handleFindNewMaterial, twinId]);

	const handleSignIn = async (): Promise<void> => {
		try {
			// called before the first await, so the sign in window opens inside the click
			await connectMicrosoft();
		} catch (cause) {
			toast.add({
				type: "error",
				title: "Could not sign in to Microsoft 365.",
				description: cause instanceof Error ? cause.message : undefined,
			});
			return;
		}
		void form.handleSubmit(handleSubmit)();
	};
	const performAdd = async (suggestion: TwinSuggestion): Promise<void> => {
		const item = toMicrosoftItem(suggestion);
		const key = microsoftItemKey(item);
		if (runningKeysRef.current.has(key)) return;
		runningKeysRef.current.add(key);
		setBusyKeys((current) => new Set(current).add(key));
		try {
			await onSaved(await saveMicrosoftItem(insightId, item));
		} catch (cause) {
			toast.add({
				type: "error",
				title: `Could not add "${nameOf(suggestion)}".`,
				description: cause instanceof Error ? cause.message : undefined,
			});
		} finally {
			runningKeysRef.current.delete(key);
			setBusyKeys((current) => {
				const next = new Set(current);
				next.delete(key);
				return next;
			});
		}
	};
	const add = async (suggestion: TwinSuggestion): Promise<void> => {
		const sensitivity = sensitivityOf(suggestion);
		if (sensitivity.label || sensitivity.warning) {
			setPendingConfirm(suggestion);
			return;
		}
		await performAdd(suggestion);
	};

	const suggestions = found?.suggestions ?? [];
	const pending = suggestions.filter(
		(suggestion) =>
			!savedItems.isSaved(microsoftItemKey(toMicrosoftItem(suggestion))),
	);
	const handleAddAll = async (): Promise<void> => {
		setIsAddingAll(true);
		// one after another: one that fails says so and does not keep the rest out
		for (const suggestion of pending) await add(suggestion);
		setIsAddingAll(false);
	};
	const count = `${suggestions.length} ${suggestions.length === 1 ? "suggestion" : "suggestions"}`;
	const groups = KINDS.map((entry) => ({
		...entry,
		rows: suggestions.filter(
			(suggestion) => suggestion.kind === entry.kind,
		),
	})).filter((group) => group.rows.length > 0);

	const renderRow = (
		row: TwinSuggestion,
		by: string,
		index: number,
	): ReactNode => {
		const key = microsoftItemKey(toMicrosoftItem(row));
		const isHeld = savedItems.isSaved(key);
		const isBusy = busyKeys.has(key);
		const name = nameOf(row);
		const when = Number.isNaN(Date.parse(row.date))
			? ""
			: new Date(row.date).toLocaleDateString(undefined, {
					dateStyle: "medium",
				});
		// muted grey drops below 4.5:1 on a held row's fill
		const detailColor = isHeld
			? "text-foreground/75"
			: "text-muted-foreground";
		const FileLogo = getFileIconComponent(name);
		const sensitivity = sensitivityOf(row);
		return (
			<li
				key={key}
				aria-busy={isBusy || undefined}
				className={cn(
					"fade-in-0 slide-in-from-bottom-2 animate-in fill-mode-backwards flex min-w-0 flex-col gap-2 border-b px-4 py-3 duration-500 ease-out motion-reduce:animate-none sm:flex-row sm:items-start sm:gap-4",
					isHeld && "bg-ring/10",
				)}
				// what the search brought back arrives as a list: each row a beat after the one above, the wait capped
				style={{ animationDelay: `${Math.min(index, 8) * 50}ms` }}
			>
				{/* what each row leads with tells the kinds apart down the list: who an email is from, a chat, a file's own logo */}
				<div className="flex min-w-0 flex-1 gap-2">
					{row.kind === "file" ? (
						// as big as the avatars of the other kinds, so the names line up
						<span className="me-1 grid size-9 shrink-0 place-items-center">
							<FileLogo className="size-7" />
						</span>
					) : (
						<ConnectorItemAvatar
							name={
								row.kind === "chat"
									? row.title || row.from
									: row.from
							}
							// a chat with one person shows them, as the Teams chat list does; any other shows a chat's mark
							icon={
								row.kind === "chat" && !row.person
									? MessagesSquare
									: undefined
							}
							photoUrl={
								row.person
									? connectorPersonPhotoUrl(row.person)
									: undefined
							}
						/>
					)}
					<div className="min-w-0 flex-1 space-y-0.5">
						<P className="text-sm font-medium wrap-anywhere">
							{name}
						</P>
						{(sensitivity.label || sensitivity.warning) && (
							<div className="flex flex-wrap items-center gap-1.5">
								<Badge
									variant="warning"
									title={sensitivity.warning}
									className="gap-1"
								>
									<ShieldAlert
										aria-hidden="true"
										className="size-3"
									/>
									{sensitivity.label || "Sensitivity label"}
								</Badge>
							</div>
						)}
						<P className={cn("text-xs wrap-anywhere", detailColor)}>
							{[row.from && `${by} ${row.from}`, when]
								.filter(Boolean)
								.join(" · ")}
						</P>
						{row.reason && (
							// why it was picked, marked as the search's own words
							<P className="flex gap-1.5 text-sm">
								<Sparkles
									aria-hidden="true"
									className="text-chart-5 mt-0.75 size-3.5 shrink-0"
								/>
								<span className="min-w-0 wrap-anywhere">
									{row.reason}
								</span>
							</P>
						)}
						{row.preview && (
							<P
								className={cn(
									"line-clamp-2 text-xs wrap-anywhere",
									detailColor,
								)}
							>
								{row.preview}
							</P>
						)}
					</div>
				</div>
				{isHeld ? (
					<span className="flex shrink-0 items-center gap-1.5 text-xs font-medium">
						<ConnectorSavedMark />
						{savedItems.label}
					</span>
				) : (
					<Button
						type="button"
						variant="outline"
						size="sm"
						className="shrink-0 self-start pointer-coarse:min-h-11"
						disabled={isBusy || isAddingAll}
						aria-label={`Add ${name}`}
						onClick={() => void add(row)}
					>
						{isBusy ? (
							<Spinner
								aria-hidden="true"
								data-icon="inline-start"
							/>
						) : (
							<Plus aria-hidden="true" data-icon="inline-start" />
						)}
						{isBusy ? "Adding…" : "Add"}
					</Button>
				)}
			</li>
		);
	};

	return (
		// the question scrolls away with what it found, so a short panel, as the create steps have, can give all of itself to the list
		<div className="h-full overflow-y-auto">
			<Form
				form={form}
				onSubmit={handleSubmit}
				noValidate
				aria-busy={isSearching}
				className="flex flex-col gap-3 border-b p-4"
			>
				<FormTextarea
					name="prompt"
					label="What Should This Persona Know?"
					description="Nothing is added until you add it."
					placeholder="Such as: the Apollo migration, its timeline, the vendor contract and the open risks"
					rows={3}
					maxLength={TWIN_SUGGESTION_PROMPT_MAX}
				/>
				{/* both optional: as they start, everything is searched */}
				<div className="flex flex-wrap items-start gap-x-6 gap-y-3">
					<FormField
						control={form.control}
						name="kinds"
						render={({ field, fieldState }) => (
							<FieldSet className="min-w-0 gap-2">
								<FieldLegend variant="label">
									Look in
								</FieldLegend>
								<div className="flex flex-wrap gap-2">
									{KINDS.map(
										({ kind, label, icon: Icon }) => (
											// a chip that holds its own checkbox, so one that is on shows a filled check, a border and a fill
											<FieldLabel
												key={kind}
												htmlFor={`${id}-in-${kind}`}
												className="bg-background has-data-checked:bg-ring/10 min-h-9 cursor-pointer items-center rounded-md border px-2.5 py-1.5 font-normal pointer-coarse:min-h-11"
											>
												<Checkbox
													id={`${id}-in-${kind}`}
													checked={field.value.includes(
														kind,
													)}
													disabled={isSearching}
													aria-invalid={
														!!fieldState.error
													}
													aria-describedby={
														fieldState.error
															? `${id}-in-error`
															: undefined
													}
													onCheckedChange={(isOn) =>
														field.onChange(
															withKind(
																field.value,
																kind,
																isOn === true,
															),
														)
													}
												/>
												<Icon
													aria-hidden="true"
													className="size-4 shrink-0"
												/>
												{label}
											</FieldLabel>
										),
									)}
								</div>
								{fieldState.error?.message && (
									<FieldError id={`${id}-in-error`}>
										{fieldState.error.message}
									</FieldError>
								)}
							</FieldSet>
						)}
					/>
					<FormSelect
						name="sinceDays"
						label="When"
						items={WHEN.map(({ days, label }) => ({
							value: days,
							label,
						}))}
						disabled={isSearching}
						// the field sets the width: its children fill it
						className="w-40"
						triggerClassName="bg-background"
					>
						{WHEN.map(({ days, label }) => (
							<FormSelectItem key={days} value={days}>
								{label}
							</FormSelectItem>
						))}
					</FormSelect>
				</div>
				{errors.root?.server?.message && (
					<Alert variant="destructive">
						<AlertDescription>
							{errors.root.server.message}
							{needsSignIn && (
								<Button
									type="button"
									variant="outline"
									className="pointer-coarse:min-h-11"
									onClick={() => void handleSignIn()}
								>
									Sign in to Microsoft 365
								</Button>
							)}
						</AlertDescription>
					</Alert>
				)}
				<div className="flex flex-wrap items-center justify-end gap-2">
					{twinId && (
						<Button
							type="button"
							variant="outline"
							disabled={isSearching}
							className="pointer-coarse:min-h-11"
							onClick={() => void handleFindNewMaterial()}
						>
							{isFindingNew ? (
								<Spinner
									aria-hidden="true"
									data-icon="inline-start"
								/>
							) : (
								<Sparkles
									aria-hidden="true"
									data-icon="inline-start"
								/>
							)}
							{isFindingNew ? "Scanning…" : "Find new material"}
						</Button>
					)}
					<Button
						type="submit"
						disabled={isSearching}
						className="pointer-coarse:min-h-11"
					>
						{isSubmitting ? (
							<Spinner
								aria-hidden="true"
								data-icon="inline-start"
							/>
						) : (
							<Search
								aria-hidden="true"
								data-icon="inline-start"
							/>
						)}
						{isSubmitting ? "Searching…" : "Find suggestions"}
					</Button>
				</div>
			</Form>
			<div ref={resultsRef}>
				{/* said as it changes; the scene and the list show it to someone looking */}
				<output className="sr-only">
					{isSearching
						? `Searching your ${new Intl.ListFormat("en", {
								type: "conjunction",
							}).format(
								KINDS.filter((entry) =>
									kinds.includes(entry.kind),
								).map((entry) => entry.place),
							)}…`
						: found && `Found ${count}.`}
				</output>
				{isSearching || !found ? (
					// one scene for the wait and for before it, so the lens stays put when a search starts
					<TwinKnowledgeSearchScene
						isSearching={isSearching}
						kinds={kinds}
					/>
				) : (
					<>
						{found.notes.length > 0 && (
							<Alert className="m-4 w-auto">
								<AlertDescription>
									{found.notes.map((note) => (
										<span key={note} className="block">
											{note}
										</span>
									))}
								</AlertDescription>
							</Alert>
						)}
						{suggestions.length === 0 ? (
							<P className="text-muted-foreground max-w-prose p-4 text-sm">
								Nothing that fits was found. Try other words,
								such as a project's name, a person or a subject.
								{/* a search that was kept narrow says how to widen it */}
								{isNarrowed &&
									" Or look in more places, or further back."}
							</P>
						) : (
							<div className="flex min-h-11 flex-wrap items-center justify-between gap-2 border-b px-4 py-2">
								<P className="text-muted-foreground text-sm">
									{count}. Add the ones this persona should
									answer from.
								</P>
								{pending.length > 0 && (
									<Button
										type="button"
										variant="outline"
										size="sm"
										className="pointer-coarse:min-h-11"
										disabled={isAddingAll}
										onClick={() => void handleAddAll()}
									>
										{isAddingAll && (
											<Spinner
												aria-hidden="true"
												data-icon="inline-start"
											/>
										)}
										{isAddingAll
											? "Adding…"
											: `Add all ${pending.length}`}
									</Button>
								)}
							</div>
						)}
						{groups.map(({ kind, label, icon: Icon, by, rows }) => (
							<section
								key={kind}
								data-testid={`twin-knowledge-finder-group-${kind}`}
								aria-labelledby={`${id}-${kind}`}
							>
								<P
									id={`${id}-${kind}`}
									className="bg-muted/40 flex items-center gap-2 border-b px-4 py-1.5 text-xs font-medium"
								>
									<Icon
										aria-hidden="true"
										className="size-4 shrink-0"
									/>
									{label}
									<span className="text-muted-foreground font-normal tabular-nums">
										{rows.length}
									</span>
								</P>
								<ul>
									{rows.map((row, index) =>
										renderRow(row, by, index),
									)}
								</ul>
							</section>
						))}
					</>
				)}
			</div>
			<Dialog
				open={pendingConfirm !== null}
				onOpenChange={(open) => {
					if (!open) setPendingConfirm(null);
				}}
			>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>Confirm sensitivity warning</DialogTitle>
						<DialogDescription>
							This item carries a sensitivity label and copying it
							adds a point-in-time snapshot to this persona.
						</DialogDescription>
					</DialogHeader>
					{pendingConfirm && (
						<div className="bg-muted/30 space-y-2 rounded-lg border p-3 text-sm">
							<p className="font-medium">
								{nameOf(pendingConfirm)}
							</p>
							{pendingConfirm.from && (
								<p className="text-muted-foreground text-xs">
									Source: {pendingConfirm.from}
								</p>
							)}
							<p className="text-muted-foreground text-xs">
								Audience:{" "}
								{sharedCount !== undefined
									? `Shared with ${sharedCount} ${sharedCount === 1 ? "person" : "people"}`
									: "People you share this persona with"}
							</p>
							<p className="text-warning text-xs font-medium">
								{sensitivityOf(pendingConfirm).warning ||
									`Label: ${sensitivityOf(pendingConfirm).label}`}
							</p>
						</div>
					)}
					<DialogFooter>
						<Button
							type="button"
							variant="outline"
							onClick={() => setPendingConfirm(null)}
						>
							Cancel
						</Button>
						<Button
							type="button"
							onClick={() => {
								const chosen = pendingConfirm;
								setPendingConfirm(null);
								if (chosen) void performAdd(chosen);
							}}
						>
							Copy to Persona Anyway
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</div>
	);
}
