import { Check, ChevronRight, ChevronUp } from "lucide-react";
import { useId, useLayoutEffect, useRef } from "react";
import { useTranslation } from "@semoss/i18n";
import { Button } from "@semoss/ui/button";
import { H3 } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import { personPhotoUrl } from "@/features/collaboration/api/person-photo";
import { useCollaborationSession } from "@/features/collaboration/state/collaboration-session.context";
import type { PersonaSections } from "../persona/api/persona";
import { TwinStudioGallery } from "./twin-studio-gallery";
import { suggestedMood } from "./twin-studio-model";
import { TwinStudioOptions } from "./twin-studio-options";
import { TwinStudioSource } from "./twin-studio-source";
import { useTwinStudio } from "./use-twin-studio";

interface StudioProps {
	sections?: PersonaSections;
	onClose: () => void;
}

const steps = ["headshot", "body", "scenes"] as const;

/** Private avatar creation and gallery for the main Digital Twin. Mount on open to discard cancelled drafts. */
export function TwinStudio({ sections, onClose }: StudioProps) {
	const { t } = useTranslation("twinStudio");
	const { state } = useCollaborationSession();
	const profile = state.liveProfile;
	const existing = state.mainTwin?.hasStudio === true;
	const suggestion = suggestedMood(
		sections?.voice ?? "",
		profile?.style?.confirmed ? profile.style.summary : "",
	);
	const draft = useTwinStudio(suggestion ?? "warm", existing);
	const { step, saving } = draft;
	const reference = draft.invent
		? undefined
		: draft.photo
			? `data:image/png;base64,${draft.photo}`
			: !draft.noPhoto && profile?.email
				? personPhotoUrl(profile.email)
				: undefined;
	const current = step === "start" ? 0 : steps.indexOf(step);
	const titleId = useId();
	const title = useRef<HTMLHeadingElement>(null);
	const panel = useRef<HTMLElement>(null);
	const previousStep = useRef<typeof step | undefined>(undefined);
	useLayoutEffect(() => {
		const opening = previousStep.current === undefined;
		previousStep.current = step;
		// A photo lookup or save may finish after the owner has moved on to editing their style.
		const active = document.activeElement;
		if (
			!opening &&
			active !== document.body &&
			!panel.current?.contains(active)
		)
			return;
		panel.current?.scrollIntoView?.({ block: "nearest" });
		title.current?.focus();
	}, [step]);
	return (
		<section
			ref={panel}
			aria-labelledby={titleId}
			className="@container/studio min-w-0 scroll-my-4 border-t"
			onKeyDown={(event) => {
				if (
					event.key === "Escape" &&
					!saving &&
					!event.defaultPrevented
				)
					onClose();
			}}
		>
			<div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b px-4 py-2 @2xl/studio:px-6">
				<H3
					id={titleId}
					ref={title}
					tabIndex={-1}
					aria-describedby={`${titleId}-step`}
					className="outline-none"
				>
					{t("title")}
				</H3>
				<span className="sr-only" id={`${titleId}-step`}>
					{step === "start" ? t("intro") : t(step)}
				</span>
				<ol
					aria-label={t("steps")}
					className="order-last flex w-full min-w-0 items-center justify-center gap-1 pb-2 text-center text-xs @xl/studio:gap-3 @xl/studio:text-sm @3xl/studio:order-none @3xl/studio:w-auto @3xl/studio:pb-0"
				>
					{steps.map((item, index) => (
						<li
							key={item}
							aria-current={
								current === index ? "step" : undefined
							}
							className={cn(
								"text-muted-foreground flex min-w-0 items-center gap-1",
								current === index &&
									"text-foreground font-medium",
							)}
						>
							{index > 0 && (
								<ChevronRight
									aria-hidden
									className="size-4 shrink-0 rtl:rotate-180"
								/>
							)}
							{current > index && (
								<Check
									aria-hidden
									className="text-success size-4 shrink-0"
								/>
							)}
							{t(item)}
						</li>
					))}
				</ol>
				<Button
					variant="ghost"
					type="button"
					disabled={saving}
					onClick={onClose}
					className="pointer-coarse:min-h-11"
				>
					<ChevronUp aria-hidden />
					{t("close")}
				</Button>
			</div>
			<div className="grid min-w-0 @3xl/studio:min-h-128 @3xl/studio:grid-cols-2">
				{step === "scenes" ? (
					<TwinStudioGallery
						canGenerate={state.settings.avatarGeneration}
						onNew={draft.start}
						onClose={onClose}
					/>
				) : step === "start" ? (
					<TwinStudioSource
						draft={draft}
						suggestion={suggestion}
						reference={reference}
						existing={existing}
					/>
				) : (
					<TwinStudioOptions
						stage={step}
						reference={reference}
						draft={draft}
						existing={existing}
					/>
				)}
			</div>
		</section>
	);
}
