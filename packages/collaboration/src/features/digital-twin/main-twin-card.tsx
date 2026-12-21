import { ArrowUpRight, Palette, Pencil, Sparkles } from "lucide-react";
import { useId, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { useTranslation } from "@semoss/i18n";
import { Button, H1, P } from "@semoss/ui/next";
import { AgentAvatar } from "@/components/common/agent-avatar";
import { isBrainEnabled } from "@/features/collaboration/state/collaboration.types";
import { useOptionalCollaborationSession } from "@/features/collaboration/state/collaboration-session.context";
import { newRoomPath } from "@/lib/workspace-paths";
import { MainTwinEdit } from "./main-twin-edit";
import { MainTwinSkills } from "./main-twin-skills";
import type { PersonaSections } from "./persona/api/persona";
import { TwinStudio } from "./studio/twin-studio";
import {
	FOCUS_ASK_BOX,
	MAIN_TWIN_PRIVACY,
	MAIN_TWIN_REACH,
	useMainTwin,
} from "./use-main-twin";

const HEADING = "Your Digital Twin";

/**
 * The signed-in person's own Digital Twin at the top of its page, whose
 * heading it is: who it is, that it is private to them, and the ways into its
 * chat, skills, avatar studio and name and picture. The page can
 * supply its saved voice for an optional expression suggestion.
 */
export function MainTwinCard({ sections }: { sections?: PersonaSections }) {
	const { t } = useTranslation("twinStudio");
	const [editor, setEditor] = useState<
		"studio" | "profile" | "skills" | null
	>(null);
	const titleId = useId();
	const twin = useMainTwin();
	const session = useOptionalCollaborationSession();
	const brainEnabled = isBrainEnabled(session?.state.settings);
	// a server that predates the twin has nowhere to save a name or a picture
	const canEdit = session?.state.mainTwin !== undefined;
	const skills = session?.state.mainTwin?.skills;
	const canOpenStudio =
		canEdit &&
		session?.state.settings.twinStudio &&
		(session.state.settings.avatarGeneration ||
			session.state.mainTwin?.hasStudio);
	const studioOpen = editor === "studio" && canOpenStudio;
	const profileOpen = editor === "profile" && canEdit;
	const skillsOpen = editor === "skills" && skills !== undefined;
	const editing = studioOpen || profileOpen || skillsOpen;
	// Restore focus after the editor unmounts unless the user has moved elsewhere during a save.
	const opener = useRef<HTMLButtonElement>(null);
	useLayoutEffect(() => {
		if (!editor) {
			if (document.activeElement === document.body)
				opener.current?.focus();
			opener.current = null;
		}
	}, [editor]);
	const closeEditor = () => setEditor(null);
	return (
		<section
			aria-labelledby={titleId}
			className="bg-card text-card-foreground @container min-w-0 overflow-clip rounded-xl border"
		>
			<div className="flex min-w-0 flex-col gap-4 p-4 @2xl:p-6 @4xl:flex-row @4xl:items-center">
				<div className="flex min-w-0 flex-1 items-center gap-4">
					{/* the Microsoft photo is 96 px wide, so it is drawn smaller than a picture the person chose */}
					<AgentAvatar
						agent={{ name: twin.name, avatar: twin.avatar }}
						size={twin.isSaved ? "xl" : "lg"}
					/>
					<div className="flex min-w-0 flex-col gap-1">
						<H1
							id={titleId}
							className="text-xl font-semibold tracking-tight"
						>
							{HEADING}
						</H1>
						{twin.name !== HEADING && (
							<P className="font-display text-2xl leading-tight font-medium tracking-tight wrap-anywhere @2xl:text-3xl">
								{twin.name}
							</P>
						)}
						<P className="text-muted-foreground text-sm">
							{brainEnabled
								? `${MAIN_TWIN_PRIVACY}. ${MAIN_TWIN_REACH}`
								: "Private to you · Live access to your Microsoft 365"}
						</P>
					</div>
				</div>
				<div className="flex max-w-full flex-wrap items-center gap-2">
					<Button
						asChild
						className="bg-foreground text-background hover:bg-foreground/85 pointer-coarse:min-h-11"
					>
						<Link
							to={newRoomPath()}
							state={FOCUS_ASK_BOX}
							aria-label={`Chat: ${twin.name}`}
						>
							Chat <ArrowUpRight aria-hidden="true" />
						</Link>
					</Button>
					{skills && (
						<Button
							type="button"
							variant="outline"
							hidden={editing}
							className="pointer-coarse:min-h-11"
							onClick={(event) => {
								opener.current = event.currentTarget;
								setEditor("skills");
							}}
						>
							<Sparkles aria-hidden="true" />
							{t("skills.title")}{" "}
							{skills.length > 0 && (
								<span className="text-muted-foreground tabular-nums">
									{skills.length}
								</span>
							)}
						</Button>
					)}
					{canOpenStudio && (
						<Button
							type="button"
							variant="outline"
							hidden={editing}
							className="pointer-coarse:min-h-11"
							onClick={(event) => {
								opener.current = event.currentTarget;
								setEditor("studio");
							}}
						>
							<Palette aria-hidden />
							{t("title")}
						</Button>
					)}
					{canEdit && (
						<Button
							type="button"
							variant="outline"
							hidden={editing}
							className="pointer-coarse:min-h-11"
							onClick={(event) => {
								opener.current = event.currentTarget;
								setEditor("profile");
							}}
						>
							<Pencil aria-hidden="true" />
							Name and Picture
						</Button>
					)}
				</div>
			</div>
			{studioOpen && (
				<TwinStudio sections={sections} onClose={closeEditor} />
			)}
			{profileOpen && <MainTwinEdit onClose={closeEditor} />}
			{skillsOpen && (
				<MainTwinSkills skills={skills} onClose={closeEditor} />
			)}
		</section>
	);
}
