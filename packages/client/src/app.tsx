import { clientResources, I18nBuilder, I18nextProvider } from "@semoss/i18n";
import { PlatformTheme } from "@semoss/shared";
import { LoadingScreen } from "@semoss/ui/loading-screen";
import { ThemeProvider } from "@semoss/ui/theme-provider";
import { Toaster } from "@semoss/ui/toast";
import { Router } from "@/pages/router";
import { CookieWrapper } from "./components/cookies/cookie-wrapper";

// The client isn't localized yet, but shared components (file explorer,
// dialogs, etc.) now use i18n. Initialize an English-locked instance so those
// keys resolve to their default copy instead of rendering raw. Languages load
// lazily (one chunk per language) and the embedded terminal's namespaces are
// fetched on demand (preloadNamespaces) so they don't weigh down first paint.
const i18nBuilder = new I18nBuilder(clientResources, { lockToEnglish: true });
const i18n = i18nBuilder.i18n;

// Awaited by main.tsx before the first render so English copy is present
// instead of raw keys.
export const i18nReady = i18nBuilder.ready;

/**
 * The client's root. The file panels need no provider here: they read
 * resource permissions from the SDK's `Session.permissions`, as the
 * workbenches do. Inside the providers it waits for the client's platform
 * theme, so no default theme paints first, then renders the routes behind the
 * loading screen and the cookie banner.
 */
export const App = () => {
	return (
		<I18nextProvider i18n={i18n}>
			<ThemeProvider storageKey="smss-ui-theme-client">
				<PlatformTheme app="client">
					<LoadingScreen>
						<CookieWrapper>
							<Router />
						</CookieWrapper>
					</LoadingScreen>
					<Toaster />
				</PlatformTheme>
			</ThemeProvider>
		</I18nextProvider>
	);
};
