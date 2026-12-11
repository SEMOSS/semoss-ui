import type { ReactNode } from "react";
import { useSession } from "@semoss/sdk/react";
import { LoginForm } from "@semoss/shared";
import { Card, CardContent } from "@semoss/ui/card";
import { Spinner } from "@semoss/ui/spinner";

interface LoginGateProps {
	/** The terminal's name, shown top-left of the sign-in screen. */
	branding: ReactNode;
	/** The terminal itself, rendered once the session is signed in. */
	children: ReactNode;
}

/**
 * The terminal has no router, so sign in is a gate around the app: a spinner while the SDK reads
 * the session, the app once it is `AUTHENTICATED`, and otherwise the sign-in screen every app
 * shows (branding top-left, the shared `LoginForm` in a card centered at `max-w-sm`, no fill so
 * the backdrop shows). `main.tsx` starts the session; mount the insight inside the gate so it is
 * made after sign in.
 */
export const LoginGate = ({ branding, children }: LoginGateProps) => {
	const status = useSession((state) => state.status);

	// a spinner while the session is read, so the page does not flash the form and then the app
	if (status === "INITIALIZING") {
		return (
			<div className="flex h-svh w-full items-center justify-center">
				<Spinner />
			</div>
		);
	}

	if (status === "AUTHENTICATED") {
		return <>{children}</>;
	}

	return (
		<main className="flex min-h-svh flex-col gap-4 p-6 md:p-10">
			<div className="flex justify-center md:justify-start">
				<div className="flex items-center gap-2 font-medium">
					{branding}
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
