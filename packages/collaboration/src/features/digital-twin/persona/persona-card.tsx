import { ArrowRight } from "lucide-react";
import { useId } from "react";
import { Link } from "react-router";
import {
	Alert,
	AlertDescription,
	Button,
	cn,
	H2,
	P,
	Skeleton,
} from "@semoss/ui/next";
import { twinPersonaPath } from "@/lib/workspace-paths";
import { useTwinRead } from "../use-twin-read";
import { getTwinPersona, PERSONA_SECTIONS } from "./api/persona";
import { interviewLink } from "./interview-link";
import "./persona-card.css";

interface PersonaCardProps {
	/** The ids of the twins the signed-in person shares, to say how many of them use it. */
	twinIds: string[];
}

/**
 * The signed-in person's persona among their Digital Twins: what it says in
 * short, whether their own Digital Twin uses it and how many of the twins
 * they share do, or what one is for when they have none, with the way to the
 * interview that writes it.
 */
export function PersonaCard({ twinIds }: PersonaCardProps) {
	const persona = useTwinRead(getTwinPersona);
	const titleId = useId();
	const data = persona.data;
	// the first thing it says, in the order its owner reads it
	const opening = PERSONA_SECTIONS.map(
		(section) => data?.sections[section.key] ?? "",
	).find((text) => text.trim());
	const using = twinIds.filter((id) => !data?.offTwins.includes(id)).length;
	const isOnlyTwin = twinIds.length === 1;
	const interview = data && !data.exists ? interviewLink(data) : null;
	// only false is off: a server from before the switch leaves it out, and uses it
	const forOwnTwin =
		data?.assistant === false
			? "It is switched off for your Digital Twin."
			: "Your Digital Twin uses it.";
	let forSharedTwins = `Used by ${using} of the ${twinIds.length} personas you share.`;
	if (twinIds.length === 0)
		forSharedTwins = "The next persona you share will use it.";
	else if (isOnlyTwin)
		forSharedTwins = using
			? "The persona you share uses it."
			: "It is switched off for the persona you share.";
	else if (using === twinIds.length)
		forSharedTwins = `Used by all ${twinIds.length} personas you share.`;
	else if (using === 0)
		forSharedTwins = "It is switched off for all the personas you share.";

	return (
		<section aria-labelledby={titleId} className="@container min-w-0">
			<div className="border-assistant/15 bg-assistant/5 grid grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-2 overflow-hidden rounded-xl border p-4 @2xl:flex @2xl:gap-5 @2xl:p-0 @2xl:pe-5">
				<span
					aria-hidden="true"
					className="persona-print-field @2xl:border-assistant/15 bg-assistant/10 text-assistant/15 grid size-10 shrink-0 place-items-center rounded-md @2xl:h-auto @2xl:min-h-28 @2xl:w-28 @2xl:self-stretch @2xl:rounded-none @2xl:border-e"
				>
					<span className="persona-fingerprint bg-foreground/75 h-8 w-7 -rotate-9 @2xl:h-24 @2xl:w-20" />
				</span>
				<div className="contents @2xl:flex @2xl:min-w-0 @2xl:flex-1 @2xl:flex-col @2xl:gap-1 @2xl:py-4">
					<H2
						id={titleId}
						className="col-span-2 text-lg leading-tight font-semibold"
					>
						Your Style
					</H2>
					{data ? (
						<>
							<P
								className={cn(
									"font-display col-span-full max-w-prose text-lg leading-tight wrap-anywhere whitespace-pre-line @2xl:text-xl",
									data.exists && "line-clamp-3",
								)}
							>
								{data.exists
									? opening
									: "Teach your Digital Twin how you decide and write, and the personas you share how you sound. A few questions, once, and all of them use it."}
							</P>
							{data.exists && (
								<P className="text-muted-foreground col-span-2 text-sm">
									{forOwnTwin} {forSharedTwins}
								</P>
							)}
						</>
					) : persona.error ? (
						<Alert variant="destructive" className="col-span-full">
							<AlertDescription>
								{persona.error}
								<Button
									type="button"
									variant="outline"
									onClick={persona.reload}
								>
									Try again
								</Button>
							</AlertDescription>
						</Alert>
					) : (
						<div className="col-span-full space-y-2">
							<Skeleton className="h-6 w-full" />
							<Skeleton className="h-4 w-1/3" />
							<output className="sr-only">
								Loading your style…
							</output>
						</div>
					)}
				</div>
				{data?.exists ? (
					<Button
						asChild
						variant="outline"
						size="sm"
						className="border-assistant/25 shrink-0 pointer-coarse:min-h-11"
					>
						<Link to={twinPersonaPath()}>
							Open Your Style
							<ArrowRight
								aria-hidden="true"
								className="rtl:rotate-180"
							/>
						</Link>
					</Button>
				) : interview ? (
					<div className="col-span-full flex shrink-0 flex-wrap items-center gap-2 @2xl:flex-col @2xl:items-end">
						<Button
							asChild
							variant="outline"
							size="sm"
							className="pointer-coarse:min-h-11"
						>
							<Link to={interview.to}>{interview.label}</Link>
						</Button>
						<Button
							asChild
							variant="link"
							size="sm"
							className="h-auto p-0 pointer-coarse:min-h-11"
						>
							<Link to={twinPersonaPath()}>
								Or write it by hand
							</Link>
						</Button>
					</div>
				) : null}
			</div>
		</section>
	);
}
