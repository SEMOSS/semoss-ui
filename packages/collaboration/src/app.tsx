import {
	I18nBuilder,
	I18nextProvider,
	playgroundResources,
} from "@semoss/i18n";
import { Env } from "@semoss/sdk/react";
import { ThemeProvider } from "@semoss/ui/theme-provider";
import { Toaster } from "@semoss/ui/toast";
import { BrandSync } from "./components/common/brand";
import { Router } from "./pages/router";

// The server writes MODULE into index.html (semoss-env tag, read when the SDK
// loads) and it always wins; .env, then "/Monolith", cover a page without one.
Env.update({
	MODULE: Env.MODULE || import.meta.env.MODULE || "/Monolith",
});

const i18nBuilder = new I18nBuilder(playgroundResources);

/**
 * The collaboration app's root. The file panels need no provider here: they
 * read resource permissions from the SDK's `Session.permissions`. The app's
 * insight is made by `AuthorizedLayout` once the user signs in.
 */
export const App = () => (
	<I18nextProvider i18n={i18nBuilder.i18n}>
		<ThemeProvider
			defaultTheme="light"
			storageKey="smss-ui-theme-collaboration"
		>
			<BrandSync />
			<div className="min-h-screen">
				<Router />
			</div>
			<Toaster />
		</ThemeProvider>
	</I18nextProvider>
);
