import { H2 } from "@semoss/ui/typography";
import type { PlatformAppTheme } from "./platform-theme.types";
import { PlatformThemeHtml } from "./platform-theme-html";

/** Props for {@link PlatformThemeLoginMessage}. */
export interface PlatformThemeLoginMessageProps {
	/** The app's `login` section. */
	login: PlatformAppTheme["login"];
}

/**
 * The heading and HTML message a theme adds above an app's sign-in form. Each part renders nothing
 * when the theme leaves it empty. Every app's sign-in page places it inside the form's card.
 */
export const PlatformThemeLoginMessage = ({
	login,
}: PlatformThemeLoginMessageProps) => (
	<>
		{login.title ? (
			<H2 className="mb-2 text-center text-xl">{login.title}</H2>
		) : null}
		<PlatformThemeHtml
			html={login.message}
			slot="platform-theme-login-message"
			className="text-muted-foreground mb-4 text-center text-sm [&_a]:underline"
		/>
	</>
);
