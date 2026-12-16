import { ArrowRight } from "lucide-react";
import { useId } from "react";
import { Link } from "react-router";
import { Button, FormSwitch, H2, P } from "@semoss/ui/next";
import { twinPersonaPath } from "@/lib/workspace-paths";
import { PERSONA_SECTIONS, type TwinPersona } from "./persona/api/persona";
import { interviewLink } from "./persona/interview-link";
import "./persona/persona-card.css";

interface TwinProfilePersonaProps {
	/** The owner's persona. A failed read is passed as null. */
	persona?: TwinPersona | null;
	/** Whether a persona exists when only its availability is supplied. */
	hasPersona: boolean;
}

/** A preview of the owner's persona and its draft setting for this twin. */
export function TwinProfilePersona({
	persona,
	hasPersona,
}: TwinProfilePersonaProps) {
	const titleId = useId();
	const isAvailable = persona?.exists ?? (persona !== null && hasPersona);
	const opening = persona?.exists
		? PERSONA_SECTIONS.map(({ key }) => persona.sections[key].trim()).find(
				Boolean,
			)
		: undefined;
	const interview =
		persona && !persona.exists ? interviewLink(persona) : null;

	return (
		<section
			aria-labelledby={titleId}
			className="border-assistant/20 bg-assistant/5 flex min-w-0 flex-col gap-4 self-start rounded-xl border p-5"
		>
			<div className="flex items-center gap-3">
				<span
					aria-hidden="true"
					className="persona-print-field bg-assistant/10 text-assistant/15 grid size-12 shrink-0 place-items-center rounded-lg"
				>
					<span className="persona-fingerprint bg-foreground/75 h-10 w-8 -rotate-9" />
				</span>
				<H2
					id={titleId}
					className="text-lg leading-tight font-semibold"
				>
					Your Style
				</H2>
			</div>
			{opening ? (
				<P
					dir="auto"
					className="font-display line-clamp-4 text-xl leading-snug wrap-anywhere whitespace-pre-line"
				>
					{opening}
				</P>
			) : (
				<P className="text-muted-foreground text-sm leading-relaxed">
					{persona === null
						? "Your style couldn’t be loaded. Open it to try again."
						: "Your style describes your voice and perspective."}
				</P>
			)}
			{isAvailable && (
				<FormSwitch
					name="usePersona"
					label="Use My Style"
					className="border-assistant/15 flex-row-reverse border-t pt-3 [&_label]:pointer-coarse:min-h-11 [&>[role=switch]]:self-center"
				/>
			)}
			<Button
				asChild
				variant="link"
				size="sm"
				className="text-foreground h-auto self-start p-0 pointer-coarse:min-h-11"
			>
				<Link to={interview?.to ?? twinPersonaPath()}>
					{interview?.label ??
						(isAvailable || persona === null
							? "Open Your Style"
							: "Create Your Style")}
					<ArrowRight aria-hidden="true" className="rtl:rotate-180" />
				</Link>
			</Button>
		</section>
	);
}
