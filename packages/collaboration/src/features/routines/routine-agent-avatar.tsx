import { useId } from "react";
import { cn } from "@semoss/ui/utils";
import { hashString } from "@semoss/utility/text";
import { ROUTINE_ART } from "./routine-icon-art";
import { ROUTINE_TEMPLATES } from "./routine-templates";
import type { SystemRoutineId } from "./system-routines";

type RoutineIcon = keyof typeof ROUTINE_ART;

const SYSTEM_ICONS = {
	"inbox-daily-brief": "envelope",
	"executive-email-assistant": "draft",
} satisfies Record<SystemRoutineId, RoutineIcon>;

const iconsById = new Map<string, RoutineIcon>([
	...Object.entries(SYSTEM_ICONS),
	["new-routine", "folder"],
	["template-client-asks", "messages"],
	["template-waiting-on-me", "reply"],
	["template-meeting-prep", "clock"],
	["template-weekly-status", "report"],
	["template-monday-priorities", "flag"],
]);

// A saved copy has a new ID and no template field. Its name is also available in recent runs and shared cards.
const taskIcons: [RegExp, RoutineIcon][] = [
	[/\b(expenses?|invoices?|receipts?)\b/i, "receipt"],
	[/\b(drafts?|writing)\b/i, "draft"],
	[/\b(meetings?|calendar)\b/i, "clock"],
	[/\b(repl(y|ies)|respond)\b/i, "reply"],
	[/\b(inbox|emails?|mail)\b/i, "envelope"],
	[/\b(priorit(y|ies)|goals?)\b/i, "flag"],
	[/\b(reports?|pipeline|status)\b/i, "report"],
];

function routineIcon(id: string, name: string): RoutineIcon {
	const known = iconsById.get(id);
	if (known) return known;
	const title = name.trim().toLowerCase();
	const template = ROUTINE_TEMPLATES.find(
		(idea) => idea.name.toLowerCase() === title,
	);
	if (template) return iconsById.get(template.id) ?? "layers";
	return taskIcons.find(([pattern]) => pattern.test(name))?.[1] ?? "layers";
}

// Unrecognized tasks keep a stable color, including when the name changes.
const customPalettes = [
	ROUTINE_ART.messages,
	ROUTINE_ART.reply,
	ROUTINE_ART.clock,
	ROUTINE_ART.flag,
	ROUTINE_ART.layers,
];

interface RoutineAgentAvatarProps {
	/** System, template, saved routine or share ID. */
	routineId: string;
	/** Saved custom name, shared by the card and navigation. */
	name?: string;
	className?: string;
}

/** A decorative task object that fills both the small recent-run slot and the larger routine header. */
export function RoutineAgentAvatar({
	routineId,
	name = "",
	className,
}: RoutineAgentAvatarProps) {
	// The same routine can be mounted in the sidebar, the list and the editor together.
	const id = useId().replace(/[^\w-]/g, "");
	const icon = routineIcon(routineId, name);
	const art = ROUTINE_ART[icon];
	const palette =
		icon === "layers"
			? customPalettes[hashString(routineId) % customPalettes.length]
			: art;
	const { light, shade } = palette ?? art;
	const paper = `url(#${id}-paper)`;
	const gold = `url(#${id}-gold)`;
	const ink = "var(--chart-12)";
	return (
		<svg
			viewBox="0 0 48 48"
			aria-hidden="true"
			data-routine-icon={icon}
			className={cn(
				"text-background dark:text-foreground size-full",
				className,
			)}
			strokeLinecap="round"
			strokeLinejoin="round"
		>
			{/* Keep the dimensional shading inside the artwork so the page surface shows around each silhouette. */}
			<defs>
				<linearGradient
					id={`${id}-color`}
					x1=".25"
					y1="0"
					x2=".65"
					y2="1"
				>
					<stop
						stopColor={`color-mix(in srgb, ${light} 65%, currentColor)`}
					/>
					<stop offset=".32" stopColor={light} />
					<stop offset=".88" stopColor={shade} />
					<stop
						offset="1"
						stopColor={`color-mix(in srgb, ${shade} 80%, currentColor)`}
						className="text-foreground dark:text-background"
					/>
				</linearGradient>
				<linearGradient
					id={`${id}-paper`}
					x1=".3"
					y1=".15"
					x2=".55"
					y2="1"
				>
					<stop stopColor="currentColor" />
					<stop
						offset="1"
						stopColor={`color-mix(in srgb, currentColor 80%, ${ink})`}
					/>
				</linearGradient>
				<linearGradient
					id={`${id}-gold`}
					x1=".35"
					y1="0"
					x2=".65"
					y2="1"
				>
					<stop stopColor="color-mix(in srgb, var(--warning) 48%, currentColor)" />
					<stop offset=".58" stopColor="var(--warning)" />
					<stop offset="1" stopColor="var(--chart-10)" />
				</linearGradient>
				<filter
					id={`${id}-shadow`}
					x="-20%"
					y="-20%"
					width="140%"
					height="150%"
				>
					<feDropShadow
						dx="0"
						dy="1.5"
						stdDeviation="1.4"
						floodColor="currentColor"
						floodOpacity=".3"
						className="text-foreground dark:text-background"
					/>
				</filter>
			</defs>
			<g fill={`url(#${id}-color)`} filter={`url(#${id}-shadow)`}>
				{art.draw({ paper, gold, ink })}
			</g>
		</svg>
	);
}
