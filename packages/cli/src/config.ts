import { readFileSync, writeFileSync } from "node:fs";

export interface SmssConfig {
	name: string;
	app: string;
	deploy?: {
		ignore?: string[];
	};
}

export function loadConfig(configPath = "smss.json"): SmssConfig | null {
	try {
		return JSON.parse(readFileSync(configPath, "utf8")) as SmssConfig;
	} catch {
		return null;
	}
}

export function saveConfig(config: SmssConfig, configPath = "smss.json"): void {
	writeFileSync(configPath, JSON.stringify(config, null, 2));
}
