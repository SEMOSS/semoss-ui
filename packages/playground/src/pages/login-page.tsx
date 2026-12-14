import { useEffect } from "react";
import { Navigate, useHref, useLocation } from "react-router";
import { useSession } from "@semoss/sdk/react";
import { LoginForm } from "@semoss/shared";
import { useTheme } from "@semoss/ui/next";
import { setFavicon } from "@semoss/utility/browser";
import { AppLogo } from "@/components";
import { usePlaygroundTheme } from "@/hooks/use-playground-theme";
import { useThemeTitle } from "@/hooks/use-theme-title";

/**
 * LoginPage
 */
export const LoginPage = () => {
	const theme = usePlaygroundTheme();
	const status = useSession((state) => state.status);
	const { theme: colorMode } = useTheme();

	// theme = dark or system matches dark
	const isDark =
		colorMode === "dark" ||
		(colorMode === "system" &&
			window.matchMedia("(prefers-color-scheme: dark)").matches); // gets system preference

	const location = useLocation();

	// get the path the user is coming from
	const path = (location.state as { from: Location })?.from?.pathname || "/";
	const returnUrl = useHref(path);

	useThemeTitle(theme);

	useEffect(() => {
		const icon = theme?.images?.tabIcon;
		if (icon) setFavicon(icon);
	}, [theme?.images?.tabIcon]);

	// navigate if already logged in
	if (status === "AUTHENTICATED") {
		return <Navigate to={path} replace />;
	}

	// handling the login image source based on theme
	const src = isDark ? theme.images.loginDark : theme.images.login;

	return (
		<div
			className={`bg-muted/30 grid min-h-svh ${src ? "lg:grid-cols-2" : ""}`}
		>
			<div className="flex flex-col gap-4 p-6 md:p-10">
				<div className="flex justify-center gap-2 md:justify-start">
					<div className="flex items-center gap-2 font-medium">
						<AppLogo full={true} />
					</div>
				</div>
				<div className="flex flex-1 items-center justify-center">
					<div className="bg-card w-full max-w-sm rounded-xl border p-6 shadow-sm">
						<LoginForm returnUrl={returnUrl} />
					</div>
				</div>
			</div>
			{src && (
				<div className="bg-sidebar relative hidden border-s lg:block">
					<img
						src={src}
						alt=""
						className="absolute inset-0 h-full w-full object-cover select-none"
					/>
				</div>
			)}
		</div>
	);
};
