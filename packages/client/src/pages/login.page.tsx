import { type Location, Navigate, useHref, useLocation } from "react-router";
import { useSession } from "@semoss/sdk/react";
import {
	LoginForm,
	PlatformThemeLoginMessage,
	usePlatformTheme,
} from "@semoss/shared";
import { Card, CardContent } from "@semoss/ui/card";
import { useThemeLogo } from "@/hooks/use-theme-logo";

/**
 * The client's `/login` route: the theme's logo (and name, when the theme shows it) top-left, then
 * the shared `LoginForm` in a card centered at `max-w-sm`, under the theme's sign-in heading and
 * message. The backdrop scene shows unless the theme gives the sign-in page its own image. A
 * signed in user goes on to where they were headed.
 */
export const LoginPage = () => {
	const { brand, featureFlags, login } = usePlatformTheme("client");
	const themeLogo = useThemeLogo();
	const status = useSession((state) => state.status);
	const location = useLocation();

	const path = (location.state as { from: Location })?.from?.pathname || "/";
	const returnUrl = useHref(path);

	if (status === "AUTHENTICATED") {
		return <Navigate to={path} replace />;
	}

	const showName = featureFlags.showNameWithLogo && !!brand.name;

	return (
		<main className="flex min-h-svh flex-col gap-4 p-6 md:p-10">
			<div className="flex justify-center md:justify-start">
				<div className="flex items-center gap-2 font-medium">
					{themeLogo ? (
						<img src={themeLogo} alt={brand.name || "Logo"} />
					) : null}
					{showName ? (
						<span className="text-xl font-semibold">
							{brand.name}
						</span>
					) : null}
				</div>
			</div>
			<div className="flex flex-1 items-center justify-center">
				<Card className="w-full max-w-sm">
					<CardContent>
						<PlatformThemeLoginMessage login={login} />
						<LoginForm returnUrl={returnUrl} />
					</CardContent>
				</Card>
			</div>
		</main>
	);
};
