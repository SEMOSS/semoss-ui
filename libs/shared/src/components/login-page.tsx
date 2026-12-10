import type { ReactNode } from "react";
import { useSession } from "@semoss/sdk/react";
import { Card, CardContent, CardHeader } from "@semoss/ui/card";
import { Spinner } from "@semoss/ui/spinner";
import { LoginForm } from "./form/login-form";

interface LoginPageProps {
	/**
	 * Branding to show at the top of the sign-in card (logo, app name).
	 * Optional — omit if you don't want the top branding row at all.
	 */
	branding?: ReactNode;

	/**
	 * @deprecated The backdrop scene that `@semoss/shared/globals.css` paints now sits behind
	 * the form, so the hero image is no longer drawn. Kept so existing callers keep compiling.
	 */
	imageSrc?: string;
	/** @deprecated See `imageSrc`. */
	imageSrcDark?: string;

	/**
	 * Content rendered once the user is signed in — i.e. the actual app.
	 * While signed out, or when the session could not be read, the login
	 * screen is shown instead.
	 */
	children: ReactNode;
}

/**
 * Drop-in auth gate. Wrap your app's root with this and the user will see the
 * shared login card, centred over the backdrop scene, until the SDK's session is `AUTHENTICATED`, at which point
 * the wrapped children render. It reads `useSession((state) => state.status)`:
 * a spinner while `INITIALIZING`, the form when `UNAUTHENTICATED` or `ERROR`.
 *
 * It needs no `<InsightProvider>`. Call `Session.initialize()` once from the
 * app's entry point, and mount the app's workspace `<InsightProvider>` inside
 * the gate so its insight is made after sign in.
 *
 * Example:
 *
 *     // main.tsx
 *     void Session.initialize();
 *     root.render(<App />);
 *
 *     // app.tsx
 *     <ThemeProvider defaultTheme="light" storageKey="...">
 *       <LoginPage branding={<AppLogo />} imageSrc={...}>
 *         <InsightProvider>
 *           <YourApp />
 *         </InsightProvider>
 *       </LoginPage>
 *     </ThemeProvider>
 */
export const LoginPage = ({ branding, children }: LoginPageProps) => {
	const status = useSession((state) => state.status);

	// While the session is still being read show a centered spinner so the
	// page doesn't flash login + then app.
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
		<div className="flex min-h-svh items-center justify-center p-6">
			<Card className="w-full max-w-sm">
				{branding && (
					<CardHeader>
						<div className="flex items-center justify-center gap-2 font-medium">
							{branding}
						</div>
					</CardHeader>
				)}
				<CardContent>
					<LoginForm />
				</CardContent>
			</Card>
		</div>
	);
};
