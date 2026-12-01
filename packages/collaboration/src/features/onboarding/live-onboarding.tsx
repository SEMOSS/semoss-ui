import {
	ArrowRight,
	CheckCircle2,
	FileText,
	Fingerprint,
	Mail,
	Sparkles,
	UsersRound,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import {
	Alert,
	AlertDescription,
	Badge,
	Button,
	Card,
	H1,
	H2,
	Input,
	Label,
	P,
	Progress,
	Spinner,
	Textarea,
	toast,
} from "@semoss/ui/next";
import {
	readServerStyle,
	saveStyleNow,
	startStyleLearning,
} from "@/features/collaboration/live/style-api";
import { connectMicrosoft } from "@/features/connectors/api/microsoft";
import { type InsightActions, pixel } from "@/lib/pixel";
import { finishSetup, getSetupState } from "./onboarding-api";
import { useJob } from "./use-job";
import { rememberSetupEnded } from "./use-needs-onboarding";

type Row = Record<string, unknown>;
type Stage = "welcome" | "about" | "style" | "persona";

const STEPS: { id: Exclude<Stage, "welcome">; label: string }[] = [
	{ id: "about", label: "About you" },
	{ id: "style", label: "Writing style" },
	{ id: "persona", label: "Persona" },
];

const str = (value: unknown, fallback = "") =>
	typeof value === "string" ? value : fallback;

/**
 * Lightweight Welcome + optional 3-step personalization for live mode (`COLLAB_BRAIN=false`).
 * Never triggers mailbox import, topic discovery, classification, or Work auto-build.
 */
export function LiveOnboarding({
	actions,
	initialMicrosoftSignedIn = false,
}: {
	actions: InsightActions;
	initialMicrosoftSignedIn?: boolean;
}) {
	const navigate = useNavigate();
	const [stage, setStage] = useState<Stage>("welcome");
	const [microsoftSignedIn, setMicrosoftSignedIn] = useState(
		initialMicrosoftSignedIn,
	);
	const [isConnecting, setIsConnecting] = useState(false);
	const [isFinishing, setIsFinishing] = useState(false);
	const [error, setError] = useState("");

	// About you fields
	const [role, setRole] = useState("");
	const [timezone, setTimezone] = useState(
		() => Intl.DateTimeFormat().resolvedOptions().timeZone,
	);
	const [workingHours, setWorkingHours] = useState("9:00 AM – 5:30 PM");
	const [profileLoaded, setProfileLoaded] = useState(false);
	const [isSavingProfile, setIsSavingProfile] = useState(false);

	// Writing style fields
	const [styleSummary, setStyleSummary] = useState("");
	const [styleConfirmed, setStyleConfirmed] = useState(false);
	const [isSavingStyle, setIsSavingStyle] = useState(false);
	const { job: styleJob, follow: followStyleJob } = useJob(actions, "style");
	const [isStartingStyle, setIsStartingStyle] = useState(false);

	useEffect(() => {
		if (stage !== "about" || profileLoaded) return;
		let active = true;
		void actions
			.run<[Row]>(pixel("BrainGetProfile"))
			.then((response) => {
				if (!active) return;
				const profile = (response?.pixelReturn?.[0]?.output ??
					{}) as Row;
				const roleRow = (profile.role ?? {}) as Row;
				const styleRow = (profile.style ?? {}) as Row;
				const hours = profile.workingHours as Row | string | undefined;
				setRole(str(roleRow.value));
				setTimezone(
					str(
						profile.timezone,
						Intl.DateTimeFormat().resolvedOptions().timeZone,
					),
				);
				if (typeof hours === "string" && hours.trim())
					setWorkingHours(hours);
				else if (hours && typeof hours === "object") {
					const range = [str(hours.start), str(hours.end)]
						.filter(Boolean)
						.join(" – ");
					if (range) setWorkingHours(range);
				}
				const pending = (styleRow.pending ?? {}) as Row;
				setStyleSummary(str(pending.summary) || str(styleRow.summary));
				setStyleConfirmed(styleRow.confirmed === true);
				setProfileLoaded(true);
			})
			.catch(() => {
				if (active) setProfileLoaded(true);
			});
		return () => {
			active = false;
		};
	}, [actions, profileLoaded, stage]);

	useEffect(() => {
		if (styleJob?.status !== "done") return;
		let active = true;
		void readServerStyle(actions)
			.then((learned) => {
				if (!active) return;
				const next =
					learned.pending?.summary?.trim() || learned.summary.trim();
				if (next) setStyleSummary(next);
			})
			.catch(() => undefined);
		return () => {
			active = false;
		};
	}, [actions, styleJob?.status]);

	const handleConnectMicrosoft = async (): Promise<void> => {
		setIsConnecting(true);
		setError("");
		try {
			await connectMicrosoft();
			const next = await getSetupState(actions).catch(() => null);
			setMicrosoftSignedIn(next?.microsoftSignedIn ?? true);
		} catch (cause) {
			setError(
				cause instanceof Error
					? cause.message
					: "Could not sign in to Microsoft 365.",
			);
		} finally {
			setIsConnecting(false);
		}
	};

	const completeSetup = async (destination = "/"): Promise<void> => {
		setIsFinishing(true);
		setError("");
		try {
			await finishSetup(actions);
		} catch (cause) {
			rememberSetupEnded();
			toast.error(
				`Could not save setup state: ${cause instanceof Error ? cause.message : String(cause)}`,
			);
		} finally {
			setIsFinishing(false);
		}
		void navigate(destination, { replace: true });
	};

	const saveAboutAndContinue = async (): Promise<void> => {
		setIsSavingProfile(true);
		setError("");
		try {
			await actions.run(
				pixel("BrainSaveProfile", {
					profile: {
						role: { value: role.trim(), source: "you" },
						timezone: timezone.trim(),
						workingHours: workingHours.trim(),
					},
				}),
			);
			setStage("style");
		} catch (cause) {
			setError(
				cause instanceof Error
					? cause.message
					: "Could not save your profile.",
			);
		} finally {
			setIsSavingProfile(false);
		}
	};

	const handleLearnStyle = async (): Promise<void> => {
		setIsStartingStyle(true);
		setError("");
		try {
			const job = await startStyleLearning(actions);
			followStyleJob(job);
		} catch (cause) {
			setError(
				cause instanceof Error
					? cause.message
					: "Could not learn writing style from sent emails.",
			);
		} finally {
			setIsStartingStyle(false);
		}
	};

	const saveStyleAndContinue = async (): Promise<void> => {
		if (!styleSummary.trim()) {
			setStage("persona");
			return;
		}
		setIsSavingStyle(true);
		setError("");
		try {
			await saveStyleNow(actions, {
				summary: styleSummary.trim(),
				source: "you",
				confirmed: true,
				examples: [],
				variants: {},
				pending: null,
			});
			setStyleConfirmed(true);
			setStage("persona");
		} catch (cause) {
			setError(
				cause instanceof Error
					? cause.message
					: "Could not save your writing style.",
			);
		} finally {
			setIsSavingStyle(false);
		}
	};

	const stepIndex = STEPS.findIndex((item) => item.id === stage);
	const isStyleLearning = isStartingStyle || styleJob?.status === "running";

	return (
		<div className="bg-background text-foreground min-h-dvh">
			<div className="mx-auto flex max-w-4xl flex-col gap-5 p-4 md:p-8">
				<header className="flex flex-col gap-2">
					<div className="flex items-center justify-between gap-2">
						<P className="text-lg font-bold tracking-tight">
							collaboration<span className="text-primary">.</span>
						</P>
						{stage !== "welcome" && (
							<Button
								type="button"
								variant="ghost"
								size="sm"
								disabled={isFinishing}
								onClick={() => void completeSetup("/")}
							>
								Skip to Today
							</Button>
						)}
					</div>
					{stepIndex >= 0 && (
						<Progress
							value={((stepIndex + 1) / STEPS.length) * 100}
							aria-label={`Personalization step ${stepIndex + 1} of ${STEPS.length}: ${STEPS[stepIndex]?.label}`}
							className="h-1"
						/>
					)}
				</header>

				<main className="bg-card flex flex-col gap-6 rounded-xl border p-5 sm:p-8">
					{error && (
						<Alert variant="destructive">
							<AlertDescription>{error}</AlertDescription>
						</Alert>
					)}

					{stage === "welcome" && (
						<>
							<div className="space-y-2">
								<P className="text-primary text-xs font-medium tracking-widest uppercase">
									Live workspace
								</P>
								<H1 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">
									Ready when you are.
								</H1>
								<P className="text-muted-foreground max-w-2xl">
									No mailbox import or waiting required.
									Collaboration reads your Microsoft 365 data
									live when you ask.
								</P>
							</div>

							<div className="grid gap-3 sm:grid-cols-3">
								<Card className="gap-2 p-4 shadow-none">
									<FileText
										aria-hidden="true"
										className="text-primary size-5"
									/>
									<H2 className="text-sm font-medium">
										Chat &amp; Docs
									</H2>
									<P className="text-muted-foreground text-xs leading-relaxed">
										Create and revise native PowerPoint,
										Excel, and Word files with two-way
										OneDrive sync.
									</P>
								</Card>
								<Card className="gap-2 p-4 shadow-none">
									<Mail
										aria-hidden="true"
										className="text-chart-2 size-5"
									/>
									<H2 className="text-sm font-medium">
										Live Microsoft 365
									</H2>
									<P className="text-muted-foreground text-xs leading-relaxed">
										See Today&apos;s calendar, Focused
										Inbox, and recent files live, plus
										on-demand &ldquo;What needs me?&rdquo;
										triage.
									</P>
								</Card>
								<Card className="gap-2 p-4 shadow-none">
									<UsersRound
										aria-hidden="true"
										className="text-assistant size-5"
									/>
									<H2 className="text-sm font-medium">
										Digital Twins
									</H2>
									<P className="text-muted-foreground text-xs leading-relaxed">
										Your private twin with live access, and
										shared snapshot twins with explicit
										copying.
									</P>
								</Card>
							</div>

							<div className="bg-muted/30 flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3">
								<div className="min-w-0">
									<P className="text-sm font-medium">
										Microsoft 365
									</P>
									<P className="text-muted-foreground text-xs">
										{microsoftSignedIn
											? "Connected — mail, calendar, Teams, and OneDrive are read live when you ask."
											: "Connect your account to show live calendar, Focused Inbox, and OneDrive files on Today."}
									</P>
								</div>
								{microsoftSignedIn ? (
									<Badge
										variant="secondary"
										className="gap-1.5"
									>
										<CheckCircle2
											aria-hidden="true"
											className="size-3.5"
										/>
										Connected
									</Badge>
								) : (
									<Button
										type="button"
										variant="outline"
										size="sm"
										disabled={isConnecting}
										onClick={() =>
											void handleConnectMicrosoft()
										}
									>
										{isConnecting && (
											<Spinner className="size-4" />
										)}
										Connect Microsoft 365
									</Button>
								)}
							</div>

							<div className="flex flex-wrap items-center justify-end gap-3 border-t pt-4">
								<Button
									type="button"
									variant="outline"
									disabled={isFinishing}
									onClick={() => setStage("about")}
								>
									Personalize first (optional)
								</Button>
								<Button
									type="button"
									size="lg"
									disabled={isFinishing}
									onClick={() => void completeSetup("/")}
								>
									{isFinishing && (
										<Spinner className="size-4" />
									)}
									Go straight to Today
									<ArrowRight aria-hidden="true" />
								</Button>
							</div>
						</>
					)}

					{stage === "about" && (
						<>
							<div className="space-y-1">
								<P className="text-muted-foreground text-xs tracking-wider uppercase">
									Step 1 of {STEPS.length} · Optional
								</P>
								<H1 className="font-display text-2xl font-medium tracking-tight">
									About you
								</H1>
								<P className="text-muted-foreground text-sm">
									Help your Digital Twin tailor meeting prep,
									scheduling, and drafts to your role.
								</P>
							</div>
							<div className="grid gap-4 sm:max-w-lg">
								<div className="space-y-1.5">
									<Label htmlFor="live-setup-role">
										Role
									</Label>
									<Input
										id="live-setup-role"
										placeholder="e.g. Product Lead, Client Partner"
										value={role}
										onChange={(event) =>
											setRole(event.target.value)
										}
									/>
								</div>
								<div className="space-y-1.5">
									<Label htmlFor="live-setup-tz">
										Time zone
									</Label>
									<Input
										id="live-setup-tz"
										placeholder="e.g. America/New_York"
										value={timezone}
										onChange={(event) =>
											setTimezone(event.target.value)
										}
									/>
								</div>
								<div className="space-y-1.5">
									<Label htmlFor="live-setup-hours">
										Working hours
									</Label>
									<Input
										id="live-setup-hours"
										placeholder="e.g. 9:00 AM – 5:30 PM"
										value={workingHours}
										onChange={(event) =>
											setWorkingHours(event.target.value)
										}
									/>
								</div>
							</div>
							<div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
								<Button
									type="button"
									variant="ghost"
									onClick={() => setStage("welcome")}
								>
									Back
								</Button>
								<div className="flex gap-2">
									<Button
										type="button"
										variant="outline"
										onClick={() => setStage("style")}
									>
										Skip
									</Button>
									<Button
										type="button"
										disabled={isSavingProfile}
										onClick={() =>
											void saveAboutAndContinue()
										}
									>
										{isSavingProfile && (
											<Spinner className="size-4" />
										)}
										Save &amp; continue
										<ArrowRight aria-hidden="true" />
									</Button>
								</div>
							</div>
						</>
					)}

					{stage === "style" && (
						<>
							<div className="space-y-1">
								<P className="text-muted-foreground text-xs tracking-wider uppercase">
									Step 2 of {STEPS.length} · Optional
								</P>
								<H1 className="font-display text-2xl font-medium tracking-tight">
									Your writing style
								</H1>
								<P className="text-muted-foreground text-sm">
									Used when drafting Outlook replies. Learn it
									live from your recent Sent Items or write a
									short description below.
								</P>
							</div>
							<div className="flex flex-wrap items-center gap-3">
								<Button
									type="button"
									variant="outline"
									disabled={
										isStyleLearning || !microsoftSignedIn
									}
									onClick={() => void handleLearnStyle()}
								>
									{isStyleLearning ? (
										<Spinner className="size-4" />
									) : (
										<Sparkles aria-hidden="true" />
									)}
									{isStyleLearning
										? styleJob?.step ||
											"Learning from Sent Items..."
										: "Learn from my sent emails"}
								</Button>
								{!microsoftSignedIn && (
									<Button
										type="button"
										variant="ghost"
										size="sm"
										disabled={isConnecting}
										onClick={() =>
											void handleConnectMicrosoft()
										}
									>
										Connect Microsoft 365 to learn from Sent
										Items
									</Button>
								)}
							</div>
							<div className="space-y-1.5">
								<Label htmlFor="live-setup-style">
									Style summary
									{styleConfirmed ? " (confirmed)" : ""}
								</Label>
								<Textarea
									id="live-setup-style"
									rows={4}
									placeholder="e.g. Direct and warm. Opens with first name, uses short paragraphs and bullet points for next steps, signs off with 'Thanks,'."
									value={styleSummary}
									onChange={(event) =>
										setStyleSummary(event.target.value)
									}
								/>
							</div>
							<div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
								<Button
									type="button"
									variant="ghost"
									onClick={() => setStage("about")}
								>
									Back
								</Button>
								<div className="flex gap-2">
									<Button
										type="button"
										variant="outline"
										onClick={() => setStage("persona")}
									>
										Skip
									</Button>
									<Button
										type="button"
										disabled={isSavingStyle}
										onClick={() =>
											void saveStyleAndContinue()
										}
									>
										{isSavingStyle && (
											<Spinner className="size-4" />
										)}
										{styleSummary.trim()
											? "Confirm & continue"
											: "Continue"}
										<ArrowRight aria-hidden="true" />
									</Button>
								</div>
							</div>
						</>
					)}

					{stage === "persona" && (
						<>
							<div className="space-y-1">
								<P className="text-muted-foreground text-xs tracking-wider uppercase">
									Step 3 of {STEPS.length} · Optional
								</P>
								<H1 className="font-display text-2xl font-medium tracking-tight">
									Your Persona
								</H1>
								<P className="text-muted-foreground text-sm">
									A quick guided interview teaches your
									Digital Twin how you prioritize,
									communicate, and make decisions. You can
									also set this up anytime under Digital
									Twins.
								</P>
							</div>
							<div className="bg-muted/30 flex items-start gap-4 rounded-xl border p-4">
								<Fingerprint
									aria-hidden="true"
									className="text-primary mt-0.5 size-6 shrink-0"
								/>
								<div className="space-y-2">
									<P className="text-sm font-medium">
										Personalize with a 2-minute interview
									</P>
									<P className="text-muted-foreground text-xs">
										Your Persona stays private to you and
										any Shared Twins you allow to use it.
									</P>
									<Button
										type="button"
										variant="outline"
										size="sm"
										disabled={isFinishing}
										onClick={() =>
											void completeSetup(
												"/twins/persona/interview",
											)
										}
									>
										Start Persona interview
									</Button>
								</div>
							</div>
							<div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
								<Button
									type="button"
									variant="ghost"
									onClick={() => setStage("style")}
								>
									Back
								</Button>
								<Button
									type="button"
									size="lg"
									disabled={isFinishing}
									onClick={() => void completeSetup("/")}
								>
									{isFinishing && (
										<Spinner className="size-4" />
									)}
									Go to Today
									<ArrowRight aria-hidden="true" />
								</Button>
							</div>
						</>
					)}
				</main>
			</div>
		</div>
	);
}
