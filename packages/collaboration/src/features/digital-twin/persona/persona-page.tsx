import {
	ArrowLeft,
	ArrowRight,
	Fingerprint,
	MessagesSquare,
	Shield,
	SlidersHorizontal,
	Trash2,
	Users,
} from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router";
import { useInsight } from "@semoss/sdk/react";
import { Alert, AlertDescription, AlertTitle } from "@semoss/ui/alert";
import { Button, buttonVariants } from "@semoss/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@semoss/ui/dialog";
import { Label } from "@semoss/ui/label";
import { Skeleton } from "@semoss/ui/skeleton";
import { Switch } from "@semoss/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@semoss/ui/tabs";
import { toast } from "@semoss/ui/toast";
import { H2, P } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import { AgentAvatar } from "@/components/common/agent-avatar";
import { CollaborationPage } from "@/features/collaboration/components/collaboration-page";
import { lexicon } from "@/lib/lexicon";
import {
	personaInterviewPath,
	twinPersonaInterviewPath,
} from "@/lib/workspace-paths";
import { MainTwinCard } from "../main-twin-card";
import { useMainTwin } from "../use-main-twin";
import { useTwinRead } from "../use-twin-read";
import {
	deleteTwinPersona,
	getTwinPersona,
	type PersonaSections,
	saveTwinPersona,
	setAssistantPersona,
	type TwinPersona,
} from "./api/persona";
import { interviewLink } from "./interview-link";
import { parsePersonaPoints } from "./persona-points";
import { PersonaSectionReader } from "./persona-section-reader";
import "./persona-card.css";

interface PersonaPageProps {
	/**
	 * Opened from Digital Twins: the page leads back there, and so does its
	 * interview. Left out, it is the page the sidebar opens.
	 */
	isFromTwins?: boolean;
}

/**
 * The signed-in person's Digital Twin page: who their own Digital Twin is, then
 * their style (the code's persona) to read and edit, the interview that writes
 * it, and whether their own Digital Twin uses it.
 */
export function PersonaPage({ isFromTwins = false }: PersonaPageProps) {
	const { actions } = useInsight();
	const twin = useMainTwin();
	const read = useTwinRead(getTwinPersona);
	// what a save, a delete or the switch on this page made of it, which is newer than what was read
	const [changed, setChanged] = useState<TwinPersona>();
	const persona = changed ?? read.data;
	const summary = parsePersonaPoints(persona?.sections.short ?? "");
	const [tab, setTab] = useState("persona");
	const personaTab = useRef<HTMLButtonElement>(null);
	const focusPersonaAfterDelete = useRef(false);
	const [isSaving, setIsSaving] = useState(false);
	// A confirmed deletion discards open section drafts.
	const [deletes, setDeletes] = useState(0);
	const deleteId = useId();
	const [isDeleteOpen, setIsDeleteOpen] = useState(false);
	const [isDeleting, setIsDeleting] = useState(false);
	const [deleteError, setDeleteError] = useState("");
	const assistantId = useId();
	// where the switch was just put, until the server has answered
	const [wanted, setWanted] = useState<boolean>();
	const [assistantError, setAssistantError] = useState("");
	const interview =
		persona &&
		interviewLink(
			persona,
			isFromTwins ? twinPersonaInterviewPath : personaInterviewPath,
		);

	const handleSave = async (
		sections: Partial<PersonaSections>,
	): Promise<PersonaSections> => {
		setIsSaving(true);
		try {
			const saved = await saveTwinPersona(actions, sections);
			setChanged(saved);
			toast.add({ type: "success", title: "Style saved" });
			return saved.sections;
		} finally {
			setIsSaving(false);
		}
	};
	// the Usage tab, and the dialog in it, are gone once the style is deleted, so the
	// dialog has nothing left to hand the focus on from
	useEffect(() => {
		if (deletes === 0 || !focusPersonaAfterDelete.current) return;
		// after the dialog's own focus handling has let go
		const frame = requestAnimationFrame(() => {
			focusPersonaAfterDelete.current = false;
			personaTab.current?.focus();
		});
		return () => cancelAnimationFrame(frame);
	}, [deletes]);
	const handleDelete = async (): Promise<void> => {
		focusPersonaAfterDelete.current = false;
		setIsDeleting(true);
		setDeleteError("");
		try {
			setChanged(await deleteTwinPersona(actions));
		} catch (cause) {
			setDeleteError(
				cause instanceof Error
					? cause.message
					: "Your style could not be deleted.",
			);
			return;
		} finally {
			setIsDeleting(false);
		}
		setDeletes((count) => count + 1);
		focusPersonaAfterDelete.current = true;
		setIsDeleteOpen(false);
		setTab("persona");
		// the switch goes with the persona, and what was said of it with the switch
		setAssistantError("");
		toast.add({ type: "success", title: "Style deleted" });
	};
	const handleAssistantChange = async (isEnabled: boolean): Promise<void> => {
		// one at a time: the switch shows where it was put until that one is answered
		if (wanted !== undefined || isSaving) return;
		setWanted(isEnabled);
		setAssistantError("");
		try {
			const kept = await setAssistantPersona(actions, isEnabled);
			// onto the newest persona, which a save may have replaced meanwhile
			setChanged((current) => {
				const latest = current ?? read.data;
				return latest && { ...latest, assistant: kept };
			});
		} catch (cause) {
			setAssistantError(
				cause instanceof Error
					? cause.message
					: "That could not be saved.",
			);
		} finally {
			setWanted(undefined);
		}
	};

	return (
		<CollaborationPage>
			<div className="@container/persona mx-auto flex w-full max-w-6xl flex-col gap-5">
				{isFromTwins && (
					<Link
						to="/twins"
						className={cn(
							buttonVariants({ variant: "ghost", size: "sm" }),
							"-ms-2 self-start pointer-coarse:min-h-11",
						)}
					>
						<ArrowLeft
							aria-hidden="true"
							className="rtl:rotate-180"
						/>{" "}
						{lexicon.personas}
					</Link>
				)}
				<MainTwinCard />
				<header className="border-chart-5/20 bg-chart-5/5 flex min-w-0 overflow-hidden rounded-xl border">
					<div className="flex min-w-0 flex-1 flex-col items-start gap-3 p-4 @md/persona:p-6 @3xl/persona:p-8">
						<H2 className="flex items-center gap-2 text-xl font-semibold tracking-tight @lg/persona:text-2xl">
							<span
								aria-hidden="true"
								className="persona-fingerprint bg-chart-5 h-8 w-7 shrink-0 @2xl/persona:hidden"
							/>
							{lexicon.style}
						</H2>
						{summary.some((point) => point.prefix) ? (
							<ul
								aria-label="Style summary"
								className="divide-chart-5/20 font-display w-full max-w-prose divide-y text-xl leading-snug @lg/persona:text-2xl"
							>
								{summary.map(({ text, offset }) => (
									<li
										key={offset}
										dir="auto"
										className="py-2 wrap-anywhere whitespace-pre-line first:pt-0 last:pb-0"
									>
										{text}
									</li>
								))}
							</ul>
						) : summary.length ? (
							<P
								dir="auto"
								className="font-display max-w-prose text-xl leading-snug wrap-anywhere whitespace-pre-line @lg/persona:text-2xl @4xl/persona:text-3xl"
							>
								{summary[0].text}
							</P>
						) : persona ? (
							<P className="text-foreground/80 max-w-prose leading-relaxed">
								{persona.exists
									? "How you communicate, make decisions, and set boundaries."
									: "A short interview can draft your style in under ten minutes. You can also write your first section below."}
							</P>
						) : (
							!read.error && <Skeleton className="h-6 w-3/4" />
						)}
						{interview && (
							<Link
								to={interview.to}
								className={cn(
									buttonVariants({
										variant: persona?.exists
											? "outline"
											: "default",
										size: "sm",
									}),
									"mt-1 pointer-coarse:min-h-11",
								)}
							>
								<MessagesSquare aria-hidden="true" />
								{interview.label}
							</Link>
						)}
					</div>
					<div
						aria-hidden="true"
						className="persona-print-field border-chart-5/15 bg-chart-5/10 text-chart-5/15 hidden w-1/5 shrink-0 items-center justify-center border-s @2xl/persona:flex"
					>
						<span className="persona-fingerprint bg-chart-5/75 h-32 w-24 -rotate-9 @4xl/persona:h-44 @4xl/persona:w-32" />
					</div>
				</header>
				{read.error && !persona && (
					<Alert variant="destructive">
						<AlertTitle>Could not load your style</AlertTitle>
						<AlertDescription>
							{read.error}
							<Button
								type="button"
								variant="outline"
								size="sm"
								onClick={read.reload}
							>
								Try again
							</Button>
						</AlertDescription>
					</Alert>
				)}
				<Tabs
					value={tab}
					onValueChange={setTab}
					className="min-w-0 gap-5"
				>
					<TabsList
						aria-label={lexicon.style}
						className="min-h-10 w-full sm:w-fit pointer-coarse:min-h-12"
					>
						<TabsTrigger
							value="persona"
							ref={personaTab}
							disabled={wanted !== undefined || isDeleting}
							className="sm:px-4 pointer-coarse:min-h-11"
						>
							<Fingerprint aria-hidden="true" />
							Style
						</TabsTrigger>
						<TabsTrigger
							value="usage"
							disabled={!persona}
							className="sm:px-4 pointer-coarse:min-h-11"
						>
							<SlidersHorizontal aria-hidden="true" />
							Usage
						</TabsTrigger>
					</TabsList>
					<TabsContent
						value="persona"
						keepMounted
						className="space-y-3"
					>
						{persona ? (
							<>
								<PersonaSectionReader
									key={deletes}
									sections={persona.sections}
									onSave={handleSave}
								/>
								<P className="text-muted-foreground flex max-w-prose items-start gap-2 text-sm">
									<Shield
										aria-hidden="true"
										className="mt-0.5 size-4 shrink-0"
									/>
									Only you can open this page. A persona you
									share may quote what you write here.
								</P>
							</>
						) : (
							!read.error && (
								<div className="space-y-4">
									<Skeleton className="h-8 w-40" />
									<Skeleton className="h-64 w-full" />
									<output className="sr-only">
										Loading your style…
									</output>
								</div>
							)
						)}
					</TabsContent>
					<TabsContent value="usage" className="max-w-3xl space-y-5">
						<H2 className="text-xl font-semibold">
							Where Your Style Is Used
						</H2>
						{persona?.exists ? (
							<>
								<div className="bg-card divide-y rounded-xl border px-4 @lg/persona:px-6">
									<div className="flex items-start gap-3 py-5">
										<AgentAvatar
											agent={{
												name: twin.name,
												avatar: twin.avatar,
											}}
											size="sm"
										/>
										<div className="min-w-0 flex-1 space-y-1">
											<Label htmlFor={assistantId}>
												Use My Style With My Digital
												Twin
											</Label>
											<div
												id={`${assistantId}-about`}
												className="space-y-2"
											>
												<P className="text-muted-foreground text-sm">
													Your Digital Twin weighs
													things the way you described
													and writes email and Teams
													drafts in your voice. It
													answers you in a plain
													voice. Drafts your routines
													write follow this switch
													too.
												</P>
												{assistantError && (
													<Alert variant="destructive">
														<AlertDescription>
															{assistantError}
														</AlertDescription>
													</Alert>
												)}
											</div>
										</div>
										<Switch
											id={assistantId}
											checked={
												wanted ??
												persona.assistant !== false
											}
											aria-describedby={`${assistantId}-about`}
											aria-disabled={
												wanted !== undefined || isSaving
											}
											className="mt-1 shrink-0"
											onCheckedChange={(enabled) =>
												void handleAssistantChange(
													enabled,
												)
											}
										/>
									</div>
									<div className="flex items-start gap-3 py-5">
										{/* as wide as the picture in the row above, so the two rows' text lines up */}
										<span
											aria-hidden="true"
											className="flex size-8 shrink-0 items-center justify-center"
										>
											<Users className="text-chart-5 size-5" />
										</span>
										<div className="min-w-0 space-y-1">
											<P className="font-semibold">
												Personas You Share
											</P>
											<P className="text-muted-foreground text-sm">
												The personas you share use your
												style by default. You can switch
												it off in each persona's
												profile.
											</P>
											<Link
												to="/twins"
												className={cn(
													buttonVariants({
														variant: "link",
														size: "sm",
													}),
													"h-auto px-0 pointer-coarse:min-h-11",
												)}
											>
												Manage Personas{" "}
												<ArrowRight
													aria-hidden="true"
													className="size-3.5 rtl:rotate-180"
												/>
											</Link>
										</div>
									</div>
								</div>
								<section
									aria-labelledby={deleteId}
									className="flex flex-wrap items-center justify-between gap-3 border-t pt-5"
								>
									<div className="min-w-0 flex-1 basis-60">
										<H2
											id={deleteId}
											className="text-base font-medium"
										>
											Delete Your Style
										</H2>
										<P className="text-muted-foreground text-sm">
											Removes your style from your Digital
											Twin and the personas you share.
										</P>
									</div>
									<Dialog
										open={isDeleteOpen}
										onOpenChange={(isOpen) => {
											if (isDeleting) return;
											setIsDeleteOpen(isOpen);
											if (isOpen) setDeleteError("");
										}}
									>
										<DialogTrigger
											render={
												<Button
													type="button"
													variant="outline"
													disabled={
														isSaving ||
														wanted !== undefined
													}
													className="text-destructive pointer-coarse:min-h-11"
												/>
											}
										>
											<Trash2 aria-hidden="true" />
											Delete Style
										</DialogTrigger>
										<DialogContent
											aria-busy={isDeleting}
											showCloseButton={!isDeleting}
										>
											<DialogHeader>
												<DialogTitle>
													Delete Your Style?
												</DialogTitle>
												<DialogDescription>
													Every section of your style
													is deleted. Your Digital
													Twin stops using it, and the
													personas you share stop
													answering in your voice.
													This cannot be undone.
												</DialogDescription>
											</DialogHeader>
											{deleteError && (
												<Alert variant="destructive">
													<AlertDescription>
														{deleteError}
													</AlertDescription>
												</Alert>
											)}
											<DialogFooter>
												<Button
													type="button"
													variant="outline"
													disabled={isDeleting}
													onClick={() =>
														setIsDeleteOpen(false)
													}
												>
													Cancel
												</Button>
												<Button
													type="button"
													variant="destructive"
													disabled={isDeleting}
													onClick={() =>
														void handleDelete()
													}
												>
													{isDeleting
														? "Deleting…"
														: "Delete"}
												</Button>
											</DialogFooter>
										</DialogContent>
									</Dialog>
								</section>
							</>
						) : (
							<P className="text-muted-foreground">
								Write your first section to use your style with
								your Digital Twin and the personas you share.
							</P>
						)}
					</TabsContent>
				</Tabs>
			</div>
		</CollaborationPage>
	);
}
