import { ArrowUpRight, Pencil } from "lucide-react";
import { useId, useRef, useState } from "react";
import { Link } from "react-router";
import { Button, buttonVariants } from "@semoss/ui/button";
import { H1, P } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import { AgentAvatar } from "@/components/common/agent-avatar";
import { isBrainEnabled } from "@/features/collaboration/state/collaboration.types";
import { useOptionalCollaborationSession } from "@/features/collaboration/state/collaboration-session.context";
import { newRoomPath } from "@/lib/workspace-paths";
import { MainTwinEdit } from "./main-twin-edit";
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
 * chat and its name and picture. Their style is the rest of that page. It
 * reads only the session, so it shows whatever the page below it is doing.
 */
export function MainTwinCard() {
	const titleId = useId();
	const twin = useMainTwin();
	const session = useOptionalCollaborationSession();
	const brainEnabled = isBrainEnabled(session?.state.settings);
	// a server that predates the twin has nowhere to save a name or a picture
	const canEdit = session?.state.mainTwin !== undefined;
	const editButton = useRef<HTMLButtonElement>(null);
	const [isEditing, setIsEditing] = useState(false);
	return (
		<section aria-labelledby={titleId} className="@container min-w-0">
			<div className="bg-card text-card-foreground flex min-w-0 flex-col gap-4 rounded-xl border p-4 @2xl:flex-row @2xl:items-center @2xl:p-6">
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
				<div className="flex shrink-0 flex-wrap items-center gap-2">
					<Link
						to={newRoomPath()}
						state={FOCUS_ASK_BOX}
						aria-label={`Chat: ${twin.name}`}
						className={cn(
							buttonVariants(),
							"bg-foreground text-background hover:bg-foreground/85 pointer-coarse:min-h-11",
						)}
					>
						Chat <ArrowUpRight aria-hidden="true" />
					</Link>
					{canEdit && (
						<Button
							type="button"
							variant="outline"
							ref={editButton}
							className="pointer-coarse:min-h-11"
							onClick={() => setIsEditing(true)}
						>
							<Pencil aria-hidden="true" />
							Name and Picture
						</Button>
					)}
				</div>
			</div>
			{isEditing && (
				<MainTwinEdit
					returnFocusRef={editButton}
					onClose={() => setIsEditing(false)}
				/>
			)}
		</section>
	);
}
