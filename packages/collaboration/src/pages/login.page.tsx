import { Navigate, useHref, useLocation } from "react-router";
import { useSession } from "@semoss/sdk/react";
import { LoginForm } from "@semoss/shared";
import { H1, Spinner } from "@semoss/ui/next";
import { BrandLogo } from "@/components/common/brand";
import { useBrand } from "@/lib/brand";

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
 * as Microsoft), then sends the user back to where they were going.
 */
export const LoginPage = () => {
	const { name } = useBrand();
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
		<main className="flex min-h-svh items-center justify-center p-6">
			<div className="w-full max-w-xs space-y-6">
				<div className="flex justify-center">
					<BrandLogo className="h-9" />
					{/* the logo spells the name; the heading says it to a screen reader */}
					<H1 className="sr-only">{name}</H1>
				</div>
				<LoginForm returnUrl={returnUrl} />
			</div>
		</main>
	);
};
