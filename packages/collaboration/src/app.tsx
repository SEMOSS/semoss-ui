import {
	I18nBuilder,
	I18nextProvider,
	playgroundResources,
} from "@semoss/i18n";
import { Env } from "@semoss/sdk/react";
import { PlatformTheme } from "@semoss/shared";
import { ThemeProvider } from "@semoss/ui/theme-provider";
import { Toaster } from "@semoss/ui/toast";
import { Router } from "./pages/router";

// The server writes MODULE into index.html (semoss-env tag, read when the SDK
// loads) and it always wins; .env, then "/Monolith", cover a page without one.
Env.update({
	MODULE: Env.MODULE || import.meta.env.MODULE || "/Monolith",
});

// create a new i18n instance for the playground. Languages load lazily (one
// chunk per language) via the builder's dynamic backend.
const i18nBuilder = new I18nBuilder(playgroundResources);
const i18n = i18nBuilder.i18n;

// Awaited by main.tsx before the first render so the active language is present.
export const i18nReady = i18nBuilder.ready;
/**
 * The collaboration app's root. The file panels need no provider here: they
 * read resource permissions from the SDK's `Session.permissions`. The app's
 * insight is made by `AuthorizedLayout` once the user signs in.
 */
export const App = () => (
	<I18nextProvider i18n={i18n}>
		<ThemeProvider storageKey="smss-ui-theme-collaboration">
			<PlatformTheme app="collaboration">
				<div className="min-h-screen">
					<Router />
				</div>
				<Toaster />
			</PlatformTheme>
		</ThemeProvider>
	</I18nextProvider>
);
