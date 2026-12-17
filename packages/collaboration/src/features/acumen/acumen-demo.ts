// ACUMEN-DEMO: a demo page. To remove it, delete this folder and the lines marked ACUMEN-DEMO in
// collaboration-navigation.tsx and pages/route-config.tsx.
import { Network } from "lucide-react";

/** Turns the whole Acumen demo on or off. */
export const ACUMEN_DEMO_ENABLED = true;
export const ACUMEN_PATH = "/acumen";

/** The left navigation entry. */
export const acumenNavLink = {
	to: ACUMEN_PATH,
	label: "Acumen",
	icon: Network,
	iconClassName: "text-chart-4",
	count: 0,
};
