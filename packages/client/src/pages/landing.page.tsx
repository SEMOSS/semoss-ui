import { ChevronRight } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import type { Variable } from "@semoss/renderer";
import { STATE_VERSION } from "@semoss/renderer/version";
import { useSession } from "@semoss/sdk/react";
import { PlatformThemeBanner, usePlatformTheme } from "@semoss/shared";
import { Button } from "@semoss/ui/button";
import { H3, P } from "@semoss/ui/typography";
import BI from "@/assets/img/bi.svg";
import BIDark from "@/assets/img/bi-dark.svg";
import Playground from "@/assets/img/playground.svg";
import PlaygroundDark from "@/assets/img/playground-dark.svg";
import Playwright from "@/assets/img/playwright.svg";
import PlaywrightDark from "@/assets/img/playwright-dark.svg";
import Terminal from "@/assets/img/terminal.svg";
import TerminalDark from "@/assets/img/terminal-dark.svg";
import { NewAppModal } from "@/components/app/new-app-modal";
import { BannerSection } from "@/components/landing/banner-section";
import { LandingHeader } from "@/components/landing/landing-header";
import { SystemAppCard } from "@/components/landing/system-app-card";
import { usePage } from "@/hooks/use-page";
import { useAdminMode } from "@/hooks/useAdminMode";
import { useNavigate } from "@/hooks/useNavigate";
import {
	BASE_APP_QUERIES,
	BASE_APP_VARIABLES,
	BASE_PAGE_BLOCKS,
} from "@/pages/app/app.constants";
import { NavbarHeader } from "../components/shared/navbar-header";
import { NavbarLeft } from "../components/shared/navbar-left";

/**
 * The home page: the theme's banner when it sets one, the Playground banner, the ways to start building an app for
 * users who can add projects, and the system apps.
 */
export const LandingPage: React.FC = () => {
	// setup the page
	usePage({
		showNavbarSearch: true,
	});

	const isAdmin = useSession((state) => state.user?.isAdmin === true);
	const canPerform = useSession((state) => state.canPerform);
	const navigate = useNavigate();
	const adminMode = useAdminMode();
	const { banner } = usePlatformTheme<"client">().html;

	const [newAppOptions, setNewAppOptions] = useState<
		React.ComponentProps<typeof NewAppModal>["options"] | null
	>(null);

	const isNameOpen = !!newAppOptions;

	const isRestricted = !canPerform("PROJECT", "add");

	return (
		<>
			<NavbarLeft>
				<NavbarHeader />
			</NavbarLeft>
			<div className="flex w-full flex-col gap-5 pb-8">
				<PlatformThemeBanner banner={banner} className="rounded-lg" />
				<BannerSection
					tagline={"Experiment with AI in the Playground"}
					description={
						"Use many LLMs with tool calling through MCP. Watch agents work with files, call APIs and run real workflows, and turn conversations into results."
					}
					link={{
						label: "Launch Playground",
						to: "../../playground/dist/",
					}}
				/>
				{!isRestricted && (
					<section
						aria-labelledby="landing-get-started"
						className="flex w-full flex-col gap-3.5"
					>
						<div className="flex w-full flex-col items-start gap-3 sm:flex-row sm:items-end sm:justify-between">
							<div className="flex flex-col gap-1">
								<H3 id="landing-get-started">
									Get started with our tool
								</H3>
								<P className="text-muted-foreground">
									Start building your app in the way that
									works best for you.
								</P>
							</div>
							<Button
								variant="link"
								size="lg"
								render={<Link to="/templates" />}
								nativeButton={false}
							>
								Browse Templates
								<ChevronRight data-icon="inline-end" />
							</Button>
						</div>
						{isNameOpen ? (
							<NewAppModal
								open={isNameOpen}
								options={newAppOptions}
								onClose={(appId) => {
									if (appId) {
										navigate(`/app/${appId}/edit`);
									} else {
										// close the modal
										setNewAppOptions(null);
									}
								}}
							/>
						) : null}
						<LandingHeader
							isAdmin={isAdmin && adminMode}
							onCreate={(type) => {
								if (type === "blocks") {
									setNewAppOptions({
										type: "blocks",
										state: {
											version: STATE_VERSION,
											variables:
												BASE_APP_VARIABLES as Record<
													string,
													Variable
												>,
											queries: BASE_APP_QUERIES,
											blocks: BASE_PAGE_BLOCKS,
											executionOrder: [],
										},
									});
								} else if (type === "code") {
									setNewAppOptions({
										type: "code",
									});
								} else if (type === "agent") {
									navigate("/app/new/prompt");
								} else if (type === "automation") {
									navigate("/automation/new");
								} else if (type === "notebook") {
									navigate("/notebook");
								}
							}}
						/>
					</section>
				)}

				<div className="flex w-full flex-col gap-3">
					<div className="flex flex-col gap-1">
						<H3>Try these fan favorites</H3>
						<P className="text-muted-foreground">
							Explore popular apps built by the community.
						</P>
					</div>
					<div className="grid w-full grid-cols-1 gap-4 md:grid-cols-2">
						<SystemAppCard
							name="Playground"
							description="Test your apps and skills"
							href="../../playground/dist/"
							img={Playground}
							darkImg={PlaygroundDark}
						/>

						<SystemAppCard
							name="Terminal"
							description="Execute commands and see a response"
							href="../../terminal/dist/"
							img={Terminal}
							darkImg={TerminalDark}
						/>

						<SystemAppCard
							name="BI"
							description="Develop dashboards and visualizations to view data"
							href="../../legacy/dist/"
							img={BI}
							darkImg={BIDark}
						/>

						<SystemAppCard
							name="Browser Automation"
							description="Drive a remote browser, record what you do, and replay it later"
							href="../../browser-automation/dist/"
							img={Playwright}
							darkImg={PlaywrightDark}
						/>
					</div>
				</div>
			</div>
		</>
	);
};
