import { describe, expect, it } from "vitest";
import type { PlaygroundTheme } from "@semoss/shared";
import {
	canChooseAgentMode,
	isAgentModeOnly,
	newChatModes,
	offersAgentMode,
	offersDefaultAgent,
} from "./agent-mode-choice";

describe("agent mode choice", () => {
	it.each<{
		mode: PlaygroundTheme["chat"]["agentMode"];
		modes: string[];
		offers: boolean;
		choose: boolean;
		only: boolean;
		defaultAgent: boolean;
	}>([
		{
			mode: "off",
			modes: ["chat"],
			offers: false,
			choose: false,
			only: false,
			defaultAgent: false,
		},
		{
			mode: "choice",
			modes: ["chat", "agent"],
			offers: true,
			choose: true,
			only: false,
			defaultAgent: true,
		},
		{
			mode: "followsAgent",
			modes: ["chat", "agent"],
			offers: true,
			choose: false,
			only: false,
			defaultAgent: false,
		},
		{
			mode: "agentOnly",
			modes: ["agent"],
			offers: true,
			choose: false,
			only: true,
			defaultAgent: true,
		},
	])("$mode", ({ mode, modes, offers, choose, only, defaultAgent }) => {
		expect(newChatModes(mode)).toEqual(modes);
		expect(offersAgentMode(mode)).toBe(offers);
		expect(canChooseAgentMode(mode)).toBe(choose);
		expect(isAgentModeOnly(mode)).toBe(only);
		expect(offersDefaultAgent(mode)).toBe(defaultAgent);
	});
});
