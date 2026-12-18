import {
	ArrowLeft,
	BookOpenText,
	CirclePause,
	MessageCircle,
	SlidersHorizontal,
	Users,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useBlocker, useNavigate, useSearchParams } from "react-router";
import { useTranslation } from "@semoss/i18n";
import { useInsight } from "@semoss/sdk/react";
import {
	Alert,
	AlertDescription,
	AlertTitle,
	Button,
	cn,
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
	Skeleton,
	Tabs,
	TabsContent,
	TabsList,
	TabsTrigger,
	toast,
} from "@semoss/ui/next";
import { agentImageUrl } from "@/features/agents/api/agent-image";
import { CollaborationPage } from "@/features/collaboration/components/collaboration-page";
import { useCollaborationSession } from "@/features/collaboration/state/collaboration-session.context";
import { useTwinUpdates } from "@/features/dashboard/dashboard.context";
import { useSkillCatalog } from "@/features/routines/use-skill-catalog";
import { givenFirst } from "@/lib/person-name";
import type { InsightActions } from "@/lib/pixel";
import { twinChatPath, twinContentsPath } from "@/lib/workspace-paths";
import {
	getMyTwinAgent,
	listMyTwins,
	readTwinNote,
	setPersonaActive,
} from "./api/digital-twin";
import { ARCHETYPE_NONE } from "./api/twin-archetype";
import { getTwinPersona } from "./persona/api/persona";
import { twinCreationMode } from "./twin-create-draft";
import { TwinCreateWizard } from "./twin-create-wizard";
import { TwinPageCover } from "./twin-page-cover";
import { TwinPeople } from "./twin-people";
import { TwinProfileForm, type TwinSaveControl } from "./twin-profile-form";
import { useTwinIndex } from "./use-twin-index";
import { useTwinRead } from "./use-twin-read";

/**
 * Create a persona with `?create=true`, or manage the one named by
 * `?twinId=...`. `tab=people` opens its sharing settings.
 */
export function TwinSettings() {
	const { t } = useTranslation("workspace");
	const { actions, insightId } = useInsight();
	const { state } = useCollaborationSession();
	const { personaMaxActive } = state.settings;
	const twinUpdates = useTwinUpdates();
	const person = state.profile.email || state.profile.id;
	const navigate = useNavigate();
	const [params, setParams] = useSearchParams();
	const requestedTwinId = params.get("twinId") ?? undefined;
	const isCreating =
		params.get("create") === "true" && requestedTwinId === undefined;
	const readTwin = useCallback(
		async (actions: InsightActions) => {
			const [agent, owned, persona] = await Promise.all([
				isCreating ? null : getMyTwinAgent(actions, requestedTwinId),
				// A bookmarked creation link has no gallery state to tell us how many are active.
				isCreating ? listMyTwins(actions) : null,
				// a persona that cannot be read is left as it is: null, and no switch for it is shown
				getTwinPersona(actions).catch(() => null),
			]);
			if (!agent)
				return {
					agent: null,
					about: null,
					persona,
					// The wizard clears its draft while saving. Decide once, before it mounts.
					creation: twinCreationMode(
						person,
						insightId,
						owned?.mine ?? [],
						personaMaxActive,
					),
				};
			// a note that cannot be read is left as it is, not taken for none: null, and the form locks it
			const about = await readTwinNote(actions, agent.workspace_id).catch(
				() => null,
			);
			return { agent, about, persona };
		},
		[insightId, isCreating, person, personaMaxActive, requestedTwinId],
	);
	const twin = useTwinRead(readTwin);
	const catalog = useSkillCatalog();
	// undefined until it is read, null for someone with no twin
	const agent = twin.data?.agent;
	const about = twin.data?.about ?? null;
	const persona = twin.data?.persona ?? null;
	const hasPersona = persona?.exists === true;
	// a changed note is described for the twin's chats a moment after it is saved
	const requestIndex = useTwinIndex(agent?.workspace_id);
	// the browser keeps the image it has for an address, so a new upload gets a new one
	const [imageRevision, setImageRevision] = useState(0);
	const [isDeactivateOpen, setIsDeactivateOpen] = useState(false);
	const [isDeactivating, setIsDeactivating] = useState(false);
	const [deactivateError, setDeactivateError] = useState("");

	const [savedName, setSavedName] = useState<string>();
	const saveControl = useRef<TwinSaveControl>(null);
	const [leaveError, setLeaveError] = useState("");
	const keepEditing = useRef<HTMLButtonElement>(null);
	const previousFocus = useRef<HTMLElement>(null);
	const blocker = useBlocker(({ currentLocation, nextLocation }) => {
		if (isDeactivating || !saveControl.current?.hasUnsavedChanges())
			return false;
		const current = new URLSearchParams(currentLocation.search);
		const next = new URLSearchParams(nextLocation.search);
		return (
			currentLocation.pathname !== nextLocation.pathname ||
			current.get("twinId") !== next.get("twinId") ||
			current.get("create") !== next.get("create")
		);
	});
	useEffect(() => {
		if (blocker.state !== "blocked") return;
		let active = true;
		const flush = saveControl.current?.flush() ?? Promise.resolve();
		void flush.then(
			() => {
				if (active) blocker.proceed();
			},
			(error: unknown) => {
				if (active)
					setLeaveError(
						error instanceof Error
							? error.message
							: "Your changes could not be saved.",
					);
			},
		);
		return () => {
			active = false;
		};
	}, [blocker]);

	const handleSaved = (
		name: string,
		noteChanged: boolean,
		imageChanged: boolean,
	): void => {
		setSavedName(name);
		if (noteChanged) requestIndex();
		if (imageChanged) setImageRevision((revision) => revision + 1);
	};
	const handleDeactivate = async (twinId: string): Promise<void> => {
		setIsDeactivating(true);
		setDeactivateError("");
		try {
			// Keep edits intact if saving fails before the persona becomes unavailable.
			await saveControl.current?.flush();
			await setPersonaActive(actions, twinId, false);
		} catch (cause) {
			setIsDeactivating(false);
			setDeactivateError(
				cause instanceof Error
					? cause.message
					: t("personaStatus.deactivateError"),
			);
			return;
		}
		twinUpdates.refresh();
		toast.success(t("personaStatus.deactivated"));
		void navigate("/twins", { replace: true });
	};

	// the margin spaces it from what follows on its own; in the breadcrumb row it would lift it off the line
	const backLink = (className?: string) => (
		<Button
			asChild
			variant="ghost"
			size="sm"
			className={cn("-ms-2 pointer-coarse:min-h-11", className)}
		>
			<Link to="/twins">
				<ArrowLeft aria-hidden="true" className="rtl:rotate-180" />
				Personas
			</Link>
		</Button>
	);
	const back = backLink("mb-2");
	if (agent === undefined || !catalog.skills) {
		const error = twin.error || catalog.error;
		return (
			<CollaborationPage>
				{back}
				{error ? (
					<Alert variant="destructive">
						<AlertTitle>Could not load this persona</AlertTitle>
						<AlertDescription>
							{error}
							<Button
								type="button"
								variant="outline"
								onClick={
									twin.error ? twin.reload : catalog.refresh
								}
							>
								Try again
							</Button>
						</AlertDescription>
					</Alert>
				) : (
					<div className="flex max-w-3xl flex-col gap-4">
						<Skeleton className="h-16 w-full" />
						<Skeleton className="h-96 w-full" />
						<output className="sr-only">
							Loading this persona...
						</output>
					</div>
				)}
			</CollaborationPage>
		);
	}

	if (agent === null) {
		if (twin.data?.creation === "full") {
			return (
				<CollaborationPage>
					{back}
					<Alert>
						<AlertDescription>
							{t("personaStatus.limit", {
								count: personaMaxActive,
								max: personaMaxActive,
							})}
						</AlertDescription>
					</Alert>
				</CollaborationPage>
			);
		}
		return (
			<CollaborationPage>
				{back}
				<TwinCreateWizard
					ownerName={
						givenFirst(
							state.liveProfile?.name?.trim() ||
								state.profile.name.trim(),
						) || "the person who made you"
					}
					person={person}
					canStartOver={twin.data?.creation !== "resume"}
					skills={catalog.skills}
					hasPersona={hasPersona}
					// the new twin stays on its own scene until the owner moves on from it
					onOpenSettings={twin.reload}
				/>
			</CollaborationPage>
		);
	}

	const twinId = agent.workspace_id;
	const name = savedName ?? agent.name;
	const imageUrl = `${agentImageUrl(twinId)}${imageRevision ? `&v=${imageRevision}` : ""}`;
	return (
		<CollaborationPage>
			<div className="@container/twins mx-auto flex w-full max-w-5xl flex-col gap-5">
				<div className="flex flex-wrap items-center gap-2 text-sm">
					{backLink()}
					<span aria-hidden="true" className="text-border">
						/
					</span>
					<span className="text-muted-foreground">Manage</span>
				</div>
				<TwinPageCover twinId={twinId} name={name} portrait={imageUrl}>
					<div className="col-span-full flex flex-wrap items-center gap-2">
						<Button
							asChild
							size="sm"
							className="pointer-coarse:min-h-11"
						>
							<Link to={twinChatPath(twinId)}>
								<MessageCircle aria-hidden="true" />
								Chat
							</Link>
						</Button>
						<Button
							asChild
							size="sm"
							variant="outline"
							className="bg-card text-card-foreground pointer-coarse:min-h-11"
						>
							<Link to={twinContentsPath(undefined, twinId)}>
								<BookOpenText aria-hidden="true" />
								What it knows
							</Link>
						</Button>
					</div>
				</TwinPageCover>
				<Tabs
					// the address holds the tab, so a link can open on the people whenever it arrives
					value={
						params.get("tab") === "people" ? "people" : "profile"
					}
					onValueChange={(tab) => {
						const next = new URLSearchParams(params);
						if (tab === "people") next.set("tab", tab);
						else next.delete("tab");
						setParams(next, { replace: true });
					}}
					className="gap-6"
				>
					<TabsList
						aria-label="Persona settings"
						className="min-h-10 w-full sm:w-fit pointer-coarse:min-h-12"
					>
						<TabsTrigger
							value="profile"
							className="px-4 pointer-coarse:min-h-11"
						>
							<SlidersHorizontal aria-hidden="true" />
							Profile
						</TabsTrigger>
						<TabsTrigger
							value="people"
							className="px-4 pointer-coarse:min-h-11"
						>
							<Users aria-hidden="true" />
							People
						</TabsTrigger>
					</TabsList>
					{/* mounted while hidden, so half-made changes survive a look at People */}
					<TabsContent
						value="profile"
						forceMount
						className="data-[state=inactive]:hidden"
					>
						<TwinProfileForm
							twin={{
								id: twinId,
								profile: {
									name: agent.name,
									instructions: agent.system_prompt,
									greeting: agent.config_json?.greeting ?? "",
									about: about ?? "",
									skills: agent.skills.map(
										(skill) => skill.id,
									),
									// knowledge bases are not the form's; saving keeps them
									toolboxes: agent.mcp
										.filter(
											(entry) => entry.type !== "VECTOR",
										)
										.map(({ id, name, type }) => ({
											id,
											name,
											type,
										})),
									usePersona:
										persona?.offTwins.includes(twinId) !==
										true,
									archetype:
										agent.archetype ?? ARCHETYPE_NONE,
								},
							}}
							skills={catalog.skills}
							imageUrl={imageUrl}
							isNoteUnread={about === null}
							persona={persona}
							hasPersona={hasPersona}
							onSaved={handleSaved}
							saveControl={saveControl}
						/>
					</TabsContent>
					<TabsContent value="people" className="flex flex-col gap-4">
						<TwinPeople twin={{ id: twinId, name }} />
					</TabsContent>
				</Tabs>
				{blocker.state === "blocked" && leaveError && (
					<Dialog
						open
						onOpenChange={(open) => {
							if (!open) {
								setLeaveError("");
								blocker.reset();
							}
						}}
					>
						<DialogContent
							onOpenAutoFocus={(event) => {
								const active = document.activeElement;
								previousFocus.current =
									active instanceof HTMLElement
										? active
										: null;
								event.preventDefault();
								keepEditing.current?.focus();
							}}
							onCloseAutoFocus={(event) => {
								if (previousFocus.current?.isConnected) {
									event.preventDefault();
									previousFocus.current.focus();
								}
							}}
						>
							<DialogHeader>
								<DialogTitle>
									Leave with unsaved changes?
								</DialogTitle>
								<DialogDescription>
									{leaveError}
								</DialogDescription>
							</DialogHeader>
							<DialogFooter>
								<Button
									type="button"
									variant="outline"
									onClick={() => {
										setLeaveError("");
										blocker.proceed();
									}}
								>
									Leave without saving
								</Button>
								<Button
									type="button"
									ref={keepEditing}
									onClick={() => {
										setLeaveError("");
										blocker.reset();
									}}
								>
									Keep editing
								</Button>
							</DialogFooter>
						</DialogContent>
					</Dialog>
				)}
				<div className="flex justify-end border-t pt-2">
					<Dialog
						open={isDeactivateOpen}
						onOpenChange={(isOpen) => {
							if (isDeactivating) return;
							setIsDeactivateOpen(isOpen);
							if (isOpen) setDeactivateError("");
						}}
					>
						<DialogTrigger asChild>
							<Button
								type="button"
								variant="ghost"
								size="sm"
								className="text-muted-foreground pointer-coarse:min-h-11"
							>
								<CirclePause aria-hidden="true" />
								{t("personaStatus.deactivatePersona")}
							</Button>
						</DialogTrigger>
						<DialogContent
							aria-busy={isDeactivating}
							showCloseButton={!isDeactivating}
							onEscapeKeyDown={(event) => {
								if (isDeactivating) event.preventDefault();
							}}
							onInteractOutside={(event) => {
								if (isDeactivating) event.preventDefault();
							}}
						>
							<DialogHeader>
								<DialogTitle className="wrap-anywhere">
									{t("personaStatus.confirm", { name })}
								</DialogTitle>
								<DialogDescription>
									{t("personaStatus.description")}
								</DialogDescription>
							</DialogHeader>
							{deactivateError && (
								<Alert variant="destructive">
									<AlertDescription>
										{deactivateError}
									</AlertDescription>
								</Alert>
							)}
							<DialogFooter>
								<Button
									type="button"
									variant="outline"
									disabled={isDeactivating}
									onClick={() => setIsDeactivateOpen(false)}
								>
									{t("common:buttons.cancel")}
								</Button>
								<Button
									type="button"
									disabled={isDeactivating}
									onClick={() =>
										void handleDeactivate(twinId)
									}
								>
									{isDeactivating
										? t("personaStatus.deactivating")
										: t("personaStatus.deactivate")}
								</Button>
							</DialogFooter>
						</DialogContent>
					</Dialog>
				</div>
			</div>
		</CollaborationPage>
	);
}
