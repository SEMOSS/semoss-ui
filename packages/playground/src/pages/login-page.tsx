import { useEffect } from "react";
import { Navigate, useLocation } from "react-router";
import { useSession } from "@semoss/sdk/react";
import { LoginForm } from "@semoss/shared";
import { Card, CardContent } from "@semoss/ui/card";
import { setFavicon } from "@semoss/utility/browser";
import { AppLogo } from "@/components";
import { usePlaygroundTheme } from "@/hooks/use-playground-theme";
import { useThemeTitle } from "@/hooks/use-theme-title";

/**
 * The playground's `/login` route: the theme's logo top-left, then the shared `LoginForm` in a
 * card centered at `max-w-sm`, with no fill or image so the backdrop shows. Sends the user back
 * to where they came from once signed in.
 */
export const LoginPage = () => {
	const theme = usePlaygroundTheme();
	const status = useSession((state) => state.status);
	const location = useLocation();

	// get the path the user is coming from
	const path = (location.state as { from: Location })?.from?.pathname || "/";

	useThemeTitle(theme);

	useEffect(() => {
		const icon = theme?.images?.tabIcon;
		if (icon) setFavicon(icon);
	}, [theme?.images?.tabIcon]);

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
						<LoginForm />
					</CardContent>
				</Card>
			</div>
		</main>
	);
};
