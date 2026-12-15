import { createRoot } from "react-dom/client";
import { Session } from "@semoss/sdk/react";
import "./index.css";
import { App, i18nReady } from "./app";

// read the config, then the user; the routes wait on the session's status.
// Started after app.tsx set the module and before the first render, since the
// SDK's hooks would otherwise start it from their effects.
void Session.initialize();

const rootElement = document.getElementById("root");

if (!rootElement) {
	throw new Error("Root element not found");
}
const root = createRoot(rootElement);

const mount = async () => {
	// Wait for the active language's translations before the first render.
	await Promise.all([i18nReady]);

	// Read the config, then the user; the router waits on the session's
	// status. Started before the first render, after `app.tsx` has set the
	// module, so the SDK's hooks never read the server without it.
	void Session.initialize();

	root.render(<App />);
};

void mount();
