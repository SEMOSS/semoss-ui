import { Navigate, useHref, useLocation } from "react-router";
import { useSession } from "@semoss/sdk/react";
import { LoginForm, PlatformThemeLoginMessage } from "@semoss/shared";
import { Card, CardContent } from "@semoss/ui/card";
import { AppLogo } from "@/components";
import { usePlaygroundTheme } from "@/hooks/use-playground-theme";

/**
 * The playground's `/login` route: the theme's logo top-left, then the shared `LoginForm` in a
 * card centered at `max-w-sm`, under the theme's sign-in title and message. The theme's sign-in
 * image sits directly in the page, outside the glass card, so the card does not trap it. Sends
 * the user back to where they came from once signed in.
 */
export const LoginPage = () => {
	const theme = usePlaygroundTheme();
	const status = useSession((state) => state.status);
	const location = useLocation();

	// get the path the user is coming from
	const path = (location.state as { from: Location })?.from?.pathname || "/";
	const returnUrl = useHref(path);

	// navigate if already logged in
	if (status === "AUTHENTICATED") {
		return <Navigate to={path} replace />;
	}

	return (
		<main className="flex min-h-svh flex-col gap-4 p-6 md:p-10">
			<div className="flex justify-center md:justify-start">
				<div className="flex items-center gap-2 font-medium">
					<AppLogo full={true} />
				</div>
			</div>
			<div className="flex flex-1 items-center justify-center">
				<Card className="w-full max-w-sm">
					<CardContent>
						<PlatformThemeLoginMessage login={theme.login} />
						<LoginForm returnUrl={returnUrl} />
					</CardContent>
				</Card>
			</div>
		</main>
	);
};
