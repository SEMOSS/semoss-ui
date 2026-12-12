import { Outlet } from "react-router";

/**
 * Renders the base layout. The routes below wait on the SDK's session
 * themselves: `AuthorizedLayout` and the login page read `useSession`.
 */
export const RootLayout = () => {
	return (
		<div className="flex h-dvh flex-col">
			<div className="h-full overflow-auto">
				<Outlet />
			</div>
		</div>
	);
};
