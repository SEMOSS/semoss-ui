import { useId } from "react";
import { Link } from "react-router";
import { Card } from "@semoss/ui/card";
import { H2, P } from "@semoss/ui/typography";
import { givenFirst } from "@/lib/person-name";
import { personaPath } from "@/lib/workspace-paths";
import { useCollaborationSession } from "../state/collaboration-session.context";
import { PersonAvatar } from "./person-avatar";
import { ProfileForm } from "./profile-form";

/** The signed-in person's profile, composed inside Settings. Their VIPs are on People. */
export function AboutYou() {
	const titleId = useId();
	const profile = useCollaborationSession().state.liveProfile;
	return (
		<section className="min-w-0" aria-labelledby={titleId}>
			<Card className="gap-5 p-5 shadow-none">
				<header className="space-y-2 border-b pb-4">
					<H2 id={titleId} className="text-xl font-medium">
						About you
					</H2>
					<P className="text-muted-foreground text-base">
						The profile your Digital Twin knows you by. How you
						write is under{" "}
						<Link
							to={personaPath()}
							className="text-foreground hover:text-primary font-medium underline underline-offset-2"
						>
							Your Style
						</Link>
						.
					</P>
				</header>
				{profile ? (
					<>
						<div className="flex items-start gap-4">
							<PersonAvatar
								name={givenFirst(profile.name)}
								initials={profile.initials}
								email={profile.email}
							/>
							<div className="min-w-0 space-y-1">
								<P className="text-base font-medium break-words">
									{givenFirst(profile.name)}
								</P>
								<P className="text-muted-foreground text-base break-words">
									{profile.email}
									{profile.org ? ` · ${profile.org}` : ""}
								</P>
							</div>
						</div>
						<ProfileForm
							key={profile.id}
							profile={profile}
							target="live"
						/>
					</>
				) : (
					<P className="text-muted-foreground text-base">
						Your account profile is unavailable. You can still
						change your other settings.
					</P>
				)}
			</Card>
		</section>
	);
}
