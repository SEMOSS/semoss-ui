import { type Location, Navigate, useLocation } from "react-router";
import { useSession } from "@semoss/sdk/react";
import { LoginForm } from "@semoss/shared";
import { Card, CardContent } from "@semoss/ui/card";
import { usePlatformTheme } from "@/hooks/use-platform-theme";
import { useThemeLogo } from "@/hooks/use-theme-logo";

/**
 * The client's `/login` route: the theme's logo (and name, when the theme shows it) top-left, then
 * the shared `LoginForm` in a card centered at `max-w-sm`. It draws no fill or image, so the
 * backdrop scene shows. A signed in user goes on to where they were headed.
 */
export const LoginPage = () => {
	const theme = usePlatformTheme();
	const themeLogo = useThemeLogo();
	const status = useSession((state) => state.status);
	const location = useLocation();

	const path = (location.state as { from: Location })?.from?.pathname || "/";

	if (status === "AUTHENTICATED") {
		return <Navigate to={path} replace />;
	}

	const showName = theme.includeNameWithLogo && !!theme.name;

	return (
		<main className="flex min-h-svh flex-col gap-4 p-6 md:p-10">
			<div className="flex justify-center md:justify-start">
				<div className="flex items-center gap-2 font-medium">
					{themeLogo ? (
						<img src={themeLogo} alt={theme.name || "Logo"} />
					) : null}
					{showName ? (
						<span className="text-xl font-semibold">
							{theme.name}
						</span>
					) : null}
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
