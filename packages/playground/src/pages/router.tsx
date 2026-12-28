import { createHashRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { useSession } from "@semoss/sdk/react";
import { routes } from "./routes";

const router = createHashRouter(routes);

/**
 * The main router for the application. It handles the routing logic and renders the appropriate components based on the current URL.
 */
export const Router = () => {
	const status = useSession((state) => state.status);

	if (status === "INITIALIZING") {
		return null;
	}

	return <RouterProvider router={router} />;
};
