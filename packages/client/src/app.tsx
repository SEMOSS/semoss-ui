import { clientResources, I18nBuilder, I18nextProvider } from "@semoss/i18n";
import { ThemeProvider } from "@semoss/ui/theme-provider";
import { Toaster } from "@semoss/ui/toast";
import { AppWrapper } from "./app-wrapper";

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
 * workbenches do.
 */
export const App = () => {
	//  NCRT ASK - (https://play.semoss.org/ncrt/SemossWeb/packages/client/dist/#!/)
	if (window.location.href.includes("client/dist/#!/")) {
		window.location.href = window.location.href.replace(
			/(client\/dist\/)#!/,
			"$1#",
		);
	}

	return (
		<I18nextProvider i18n={i18n}>
			<ThemeProvider
				defaultTheme="light"
				storageKey="smss-ui-theme-client"
			>
				<AppWrapper />
				<Toaster />
			</ThemeProvider>
		</I18nextProvider>
	);
};
