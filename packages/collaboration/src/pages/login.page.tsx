import { Navigate, useHref, useLocation } from "react-router";
import { useSession } from "@semoss/sdk/react";
import {
	LoginForm,
	PlatformThemeLoginMessage,
	usePlatformTheme,
} from "@semoss/shared";
import { Card, CardContent } from "@semoss/ui/card";
import { Spinner } from "@semoss/ui/spinner";
import { H2 } from "@semoss/ui/typography";
import { BrandLogo } from "@/components/common/brand";

function getReturnTarget(state: unknown): string {
	if (
		typeof state === "object" &&
		state !== null &&
		"target" in state &&
		typeof state.target === "string"
	) {
		return state.target;
	}

	return "/";
}

/**
 * The platform login: offers whatever the server's config turns on (native, LDAP, SAML, OAuth such
 * as Microsoft), then sends the user back to where they were going. The platform theme's sign-in
 * background sits in the page, outside the glass card, and its heading and message sit in the card
 * above the form.
 */
export const LoginPage = () => {
	const theme = usePlatformTheme("collaboration");
	const status = useSession((state) => state.status);
	const { state } = useLocation();
	const target = getReturnTarget(state);
	const returnUrl = useHref(target);

	// the providers come from the session's config read; wait for it so the form does not flash empty
	if (status === "INITIALIZING") {
		return (
			<main className="flex min-h-svh items-center justify-center">
				<Spinner />
			</main>
		);
	}

	if (status === "AUTHENTICATED") {
		return <Navigate to={target} replace />;
	}

	return (
		<main className="flex min-h-svh flex-col gap-4 p-6 md:p-10">
			<div className="flex justify-center md:justify-start">
				<div className="flex items-center gap-2 font-medium">
					<BrandLogo className="h-9" />
					{/* the logo spells the name; the heading says it to a screen reader */}
					<H2 className="sr-only">{theme.brand.name}</H2>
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
