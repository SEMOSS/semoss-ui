import React from "react";
import ReactDOM from "react-dom/client";
import { InsightProvider } from "@semoss/sdk/react";
import { ThemeProvider } from "@semoss/ui/theme-provider";
import { Toaster } from "@semoss/ui/toast";
import { App } from "./App";
import "./index.css";

const root = document.getElementById("root");
if (!root) {
	throw new Error(
		"The root element is required to start Playwright Sockets.",
	);
}

ReactDOM.createRoot(root).render(
	<React.StrictMode>
		<InsightProvider>
			<ThemeProvider
				defaultTheme="dark"
				storageKey="playwright-sockets-theme"
			>
				<App />
				<Toaster />
			</ThemeProvider>
		</InsightProvider>
	</React.StrictMode>,
);
