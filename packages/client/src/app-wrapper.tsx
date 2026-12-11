import { PlatformTheme } from "@semoss/shared";
import { LoadingScreen } from "@semoss/ui/loading-screen";
import { Router } from "@/pages/router";
import { CookieWrapper } from "./components/cookies/cookie-wrapper";

/**
 * The app's root below the providers: keeps the page in step with the client's platform theme
 * (tokens, background, title, favicon), and renders the routes behind the loading screen and the
 * cookie banner.
 */
export const AppWrapper = () => (
	<>
		<PlatformTheme app="client" />
		<LoadingScreen>
			<CookieWrapper>
				<Router />
			</CookieWrapper>
		</LoadingScreen>
	</>
);
