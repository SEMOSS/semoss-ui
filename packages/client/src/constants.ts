import Logo from "@/assets/logo.svg";
import LogoLight from "@/assets/logo-light.svg";

const THEME_TITLE = import.meta.env.VITE_THEME_TITLE;

export const THEME = {
	name: THEME_TITLE || "SEMOSS",
	logo: Logo,
	logoLight: LogoLight,
};

export const TYPE_TO_ROUTE = {
	PROJECT: "/app",
	CODE: "/app",
	BLOCKS: "/app",
	INSIGHTS: "/app",
	SKILL: "/skill",
	NOTEBOOK: "/notebook",
	AUTOMATION: "/automation",
	WORKSPACE: "/agent",
	FUNCTION: "/function",
	MODEL: "/model",
	DATABASE: "/database",
	VECTOR: "/vector",
	STORAGE: "/storage",
	GUARDRAIL: "/guardrail",
} as const;
