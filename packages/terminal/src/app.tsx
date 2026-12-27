import {
	I18nBuilder,
	I18nextProvider,
	terminalResources,
	useTranslation,
} from "@semoss/i18n";
import { Env, InsightProvider } from "@semoss/sdk/react";
import { ThemeProvider } from "@semoss/ui/theme-provider";
import { Toaster } from "@semoss/ui/toast";
import { EmbedTerminal } from "./components/embed-terminal/embed-terminal";
import { LoginGate } from "./components/login-gate/login-gate";

// The server writes MODULE into index.html (semoss-env tag, read when the SDK
// loads) and it always wins; .env, then "/Monolith", cover a page without one.
Env.update({
	MODULE: Env.MODULE || import.meta.env.MODULE || "/Monolith",
});

// Languages load lazily (one chunk per language) via the builder's dynamic
// backend.
const i18nBuilder = new I18nBuilder(terminalResources);
const i18n = i18nBuilder.i18n;

// Awaited by main.tsx before the first render so the active language is present.
export const i18nReady = i18nBuilder.ready;

const Branding = () => {
	const { t } = useTranslation("chrome");
	return <div className="text-lg font-semibold">{t("branding")}</div>;
};

/**
 * The standalone terminal. `LoginGate` gates on the SDK's session (started in
 * main.tsx), so the terminal's insight is made only once the user signs in.
 */
export const App = () => {
	return (
		<I18nextProvider i18n={i18n}>
			<ThemeProvider
				defaultTheme="light"
				storageKey="smss-ui-theme-terminal"
			>
				<LoginGate branding={<Branding />}>
					<InsightProvider>
						<EmbedTerminal />
					</InsightProvider>
				</LoginGate>
				<Toaster />
			</ThemeProvider>
		</I18nextProvider>
	);
};
