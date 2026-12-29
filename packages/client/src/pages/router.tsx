import { createHashRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { useSession } from "@semoss/sdk/react";
import { routes } from "./routes";

const router = createHashRouter(routes);

export const Router = () => {
	const status = useSession((state) => state.status);

	if (status === "INITIALIZING") {
		return null;
	}

	return <RouterProvider router={router} />;
};
