import { useLocation } from "react-router";
import { H2 } from "@semoss/ui/typography";
import { AboutYou } from "@/features/collaboration/components/about-you";
import { CollaborationPage } from "@/features/collaboration/components/collaboration-page";
import { AppearanceSettings } from "./appearance-settings";
import { DataSettings } from "./data-settings";
import { EmailSettings } from "./email-settings";
import { RulesSettings } from "./rules-settings";
import { SettingsTabBar } from "./settings-navigation";
import { settingsSections } from "./settings-sections";
import { SkillsSettings } from "./skills-settings";
import { WikiSettings } from "./wiki-settings";

/** Route-driven categories keep form drafts mounted until the user leaves Settings. */
export function SettingsPanel() {
	const { pathname } = useLocation();
	const selected =
		settingsSections.find(({ id }) =>
			pathname.replace(/\/$/, "").endsWith(`/${id}`),
		)?.id ?? "about-you";
	return (
		<>
			<SettingsTabBar />
			<CollaborationPage>
				{/* each section titles itself */}
				<H2 className="sr-only">Settings</H2>
				<div
					className={
						selected === "wiki"
							? "min-w-0"
							: "mx-auto w-full max-w-4xl min-w-0"
					}
				>
					<div hidden={selected !== "about-you"}>
						<AboutYou />
					</div>
					<div hidden={selected !== "appearance"}>
						<AppearanceSettings />
					</div>
					<div hidden={selected !== "rules"}>
						<RulesSettings />
					</div>
					{selected === "skills" && <SkillsSettings />}
					{selected === "wiki" && <WikiSettings />}
					{selected === "email" && <EmailSettings />}
					{selected === "data" && <DataSettings />}
				</div>
			</CollaborationPage>
		</>
	);
}
