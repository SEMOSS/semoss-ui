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
import {
	Alert,
	AlertAction,
	AlertDescription,
	AlertTitle,
} from "@semoss/ui/alert";
import { Button } from "@semoss/ui/button";
import { Card } from "@semoss/ui/card";
import { Label } from "@semoss/ui/label";
import { Skeleton } from "@semoss/ui/skeleton";
import { Switch } from "@semoss/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@semoss/ui/tabs";
import { toast } from "@semoss/ui/toast";
import { H2, H3, H4, Large, P, Small } from "@semoss/ui/typography";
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
	const deleteButton = useRef<HTMLButtonElement>(null);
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
	const usageBusy = isSaving || isDeleting || wanted !== undefined;
	const interview =
		persona &&
		interviewLink(
			persona,
			isFromTwins ? twinPersonaInterviewPath : personaInterviewPath,
		);

	// The confirmation adds a row below the last control on the page.
	useEffect(() => {
		if (!isDeleteOpen) return;
		deleteButton.current?.focus();
		deleteButton.current?.scrollIntoView?.({ block: "nearest" });
	}, [isDeleteOpen]);

	// The Style tab becomes focusable again after the delete request finishes.
	useEffect(() => {
		if (deletes > 0) personaTab.current?.focus();
	}, [deletes]);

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
	const handleDelete = async (): Promise<void> => {
		if (!isDeleteOpen || usageBusy) return;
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
		setIsDeleteOpen(false);
		setTab("persona");
		// the switch goes with the persona, and what was said of it with the switch
		setAssistantError("");
		toast.add({ type: "success", title: "Style deleted" });
	};
	const handleAssistantChange = async (isEnabled: boolean): Promise<void> => {
		// one at a time: the switch shows where it was put until that one is answered
		if (usageBusy) return;
		setIsDeleteOpen(false);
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
					<Button
						variant="ghost"
						size="sm"
						nativeButton={false}
						role="link"
						render={<Link to="/twins" />}
						className="-ms-2 self-start pointer-coarse:min-h-11"
					>
						<ArrowLeft
							aria-hidden="true"
							className="rtl:rotate-180"
						/>{" "}
						{lexicon.personas}
					</Button>
				)}
				<MainTwinCard sections={persona?.sections} />
				<Card className="min-w-0 flex-row gap-0 py-0">
					<div className="flex min-w-0 flex-1 flex-col items-start gap-3 p-4 @md/persona:p-6 @3xl/persona:p-8">
						<H2 className="flex items-center gap-2 text-xl">
							<span
								aria-hidden="true"
								className="persona-fingerprint bg-chart-5 h-8 w-7 shrink-0 @2xl/persona:hidden"
							/>
							{lexicon.style}
						</H2>
						{summary.some((point) => point.prefix) ? (
							<ul
								aria-label="Style summary"
								className="divide-border w-full max-w-prose divide-y text-lg font-medium"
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
							<Large
								dir="auto"
								className="max-w-prose wrap-anywhere whitespace-pre-line"
							>
								{summary[0].text}
							</Large>
						) : persona ? (
							<P className="text-muted-foreground max-w-prose">
								{persona.exists
									? "How you communicate, make decisions, and set boundaries."
									: "A short interview can draft your style in under ten minutes. You can also write your first section below."}
							</P>
						) : (
							!read.error && <Skeleton className="h-6 w-3/4" />
						)}
						{interview && (
							<Button
								variant={
									persona?.exists ? "outline" : "default"
								}
								size="sm"
								nativeButton={false}
								role="link"
								render={<Link to={interview.to} />}
								className="mt-1 pointer-coarse:min-h-11"
							>
								<MessagesSquare aria-hidden="true" />
								{interview.label}
							</Button>
						)}
					</div>
					<div
						aria-hidden="true"
						className="persona-print-field border-chart-5/15 bg-chart-5/15 dark:bg-chart-5/20 text-chart-5/15 hidden w-1/5 shrink-0 items-center justify-center border-s @2xl/persona:flex"
					>
						<span className="persona-fingerprint bg-chart-5/75 h-32 w-24 -rotate-9 @4xl/persona:h-44 @4xl/persona:w-32" />
					</div>
				</Card>
				{read.error && !persona && (
					<Alert variant="destructive">
						<AlertTitle>Could not load your style</AlertTitle>
						<AlertDescription>{read.error}</AlertDescription>
						<AlertAction>
							<Button
								type="button"
								variant="outline"
								size="sm"
								onClick={read.reload}
							>
								Try again
							</Button>
						</AlertAction>
					</Alert>
				)}
				<Tabs
					value={tab}
					onValueChange={(value) => {
						setTab(value);
						setIsDeleteOpen(false);
					}}
					className="min-w-0 gap-5"
				>
					<TabsList
						aria-label={lexicon.style}
						className="w-full sm:w-fit"
					>
						<TabsTrigger
							value="persona"
							ref={personaTab}
							disabled={wanted !== undefined || isDeleting}
							className="pointer-coarse:min-h-11"
						>
							<Fingerprint aria-hidden="true" />
							Style
						</TabsTrigger>
						<TabsTrigger
							value="usage"
							disabled={!persona}
							className="pointer-coarse:min-h-11"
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
						<H3>Where Your Style Is Used</H3>
						{persona?.exists ? (
							<>
								<Card className="gap-0 divide-y py-0">
									<div className="flex items-start gap-3 px-(--card-spacing) py-4">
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
											aria-disabled={usageBusy}
											className="mt-1 shrink-0"
											onCheckedChange={(enabled) =>
												void handleAssistantChange(
													enabled,
												)
											}
										/>
									</div>
									<div className="flex items-start gap-3 px-(--card-spacing) py-4">
										{/* as wide as the picture in the row above, so the two rows' text lines up */}
										<span
											aria-hidden="true"
											className="flex size-8 shrink-0 items-center justify-center"
										>
											<Users className="text-chart-5 size-5" />
										</span>
										<div className="min-w-0 space-y-1">
											<Small>Personas You Share</Small>
											<P className="text-muted-foreground text-sm">
												The personas you share use your
												style by default. You can switch
												it off in each persona's
												profile.
											</P>
											<Button
												variant="link"
												size="sm"
												nativeButton={false}
												role="link"
												render={<Link to="/twins" />}
												className="h-auto px-0 pointer-coarse:min-h-11"
											>
												Manage Personas{" "}
												<ArrowRight
													aria-hidden="true"
													className="rtl:rotate-180"
												/>
											</Button>
										</div>
									</div>
								</Card>
								<section
									aria-labelledby={deleteId}
									aria-describedby={`${deleteId}-about`}
									aria-busy={isDeleting}
									className="flex flex-wrap items-center justify-between gap-3 border-t pt-5"
									onKeyDown={(event) => {
										if (
											event.key === "Escape" &&
											isDeleteOpen &&
											!isDeleting
										) {
											event.stopPropagation();
											setIsDeleteOpen(false);
											deleteButton.current?.focus();
										}
									}}
								>
									<div
										className="min-w-0 flex-1 basis-60 space-y-1"
										aria-live="polite"
									>
										<H4 id={deleteId}>
											{isDeleteOpen
												? "Delete Your Style?"
												: "Delete Your Style"}
										</H4>
										<P
											id={`${deleteId}-about`}
											className="text-muted-foreground text-sm"
										>
											{isDeleteOpen
												? "Every section of your style is deleted. Your Digital Twin stops using it, and the personas you share stop answering in your voice. This cannot be undone."
												: "Removes your style from your Digital Twin and the personas you share."}
										</P>
									</div>
									{isDeleteOpen && deleteError && (
										<Alert variant="destructive">
											<AlertDescription>
												{deleteError}
											</AlertDescription>
										</Alert>
									)}
									<div
										className={
											isDeleteOpen
												? "flex w-full flex-wrap gap-2"
												: undefined
										}
									>
										<Button
											ref={deleteButton}
											type="button"
											variant={
												isDeleteOpen
													? "secondary"
													: "destructive"
											}
											disabled={usageBusy}
											className="pointer-coarse:min-h-11"
											aria-expanded={isDeleteOpen}
											onClick={() => {
												setIsDeleteOpen(
													(open) => !open,
												);
												setDeleteError("");
											}}
										>
											{isDeleteOpen ? (
												"Cancel"
											) : (
												<>
													<Trash2 aria-hidden="true" />
													Delete Style
												</>
											)}
										</Button>
										{isDeleteOpen && (
											<Button
												type="button"
												variant="destructive"
												disabled={usageBusy}
												aria-describedby={`${deleteId}-about`}
												className="pointer-coarse:min-h-11"
												onClick={() =>
													void handleDelete()
												}
											>
												{isDeleting
													? "Deleting…"
													: "Delete"}
											</Button>
										)}
									</div>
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
