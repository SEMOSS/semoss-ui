import {
	Code,
	FileText,
	GitCommitHorizontal,
	type LucideIcon,
	ScrollText,
	Webhook,
} from "lucide-react";
import { useCallback } from "react";
import { useTranslation } from "@semoss/i18n";
import type { AgentLimitConfig } from "./agent-form-model";

/**
 * Translated helpers for execution limits: validation messages, readable
 * durations, and view-mode values such as "30 turns (default)".
 */
export const useAgentLimitFormat = () => {
	const { t } = useTranslation("agent");

	/** Error message when `value` is set but not a whole number >= `min`. */
	const validate = useCallback(
		(value: string, min: number): string | undefined => {
			if (value === "" || value == null) return undefined;
			const parsed = Number(value);
			if (!Number.isInteger(parsed))
				return t("limits.errors.wholeNumber");
			if (parsed < min) return t("limits.errors.min", { min });
			return undefined;
		},
		[t],
	);

	/** A seconds value as e.g. "15 min"; undefined for blank or under a minute. */
	const formatDuration = useCallback(
		(value: string): string | undefined => {
			const seconds = Number(value);
			if (!Number.isInteger(seconds) || seconds < 60) return undefined;
			const hours = Math.floor(seconds / 3600);
			const minutes = Math.floor((seconds % 3600) / 60);
			const rest = seconds % 60;
			return [
				hours ? t("limits.duration.hours", { count: hours }) : "",
				minutes ? t("limits.duration.minutes", { count: minutes }) : "",
				rest ? t("limits.duration.seconds", { count: rest }) : "",
			]
				.filter(Boolean)
				.join(" ");
		},
		[t],
	);

	/** A limit for view mode, e.g. "30 turns (default)" or "No limit". */
	const formatValue = useCallback(
		(value: string, config: AgentLimitConfig): string => {
			const isDefault = value === "" || value == null;
			const raw = isDefault ? config.defaultValue : value;
			let text: string;
			if (config.name === "maxSeconds" && Number(raw) === 0) {
				text = t("limits.noLimit");
			} else if (config.name === "maxSeconds") {
				text =
					formatDuration(raw) ??
					t("limits.count.seconds", { count: Number(raw) });
			} else {
				text = t(`limits.count.${config.unit}`, { count: Number(raw) });
			}
			return isDefault ? t("limits.isDefault", { value: text }) : text;
		},
		[t, formatDuration],
	);

	return { t, validate, formatDuration, formatValue };
};

const HOOK_KIND_ICONS: Record<string, LucideIcon> = {
	pixel: Code,
	git_commit: GitCommitHorizontal,
	log_tools: ScrollText,
	ppt_to_pdf: FileText,
};

/** Icon for a hook kind; unknown kinds get a generic hook icon. */
export const getAgentHookIcon = (kind: string): LucideIcon =>
	HOOK_KIND_ICONS[kind] ?? Webhook;

/**
 * Translated name and description for a hook kind. Unknown kinds (new
 * backend kinds the UI does not know yet) fall back to their raw id and no
 * description.
 */
export const useAgentHookCopy = () => {
	const { t } = useTranslation("agent");
	return {
		getLabel: (kind: string) =>
			t(`hooks.kinds.${kind}.label`, { defaultValue: kind }),
		getDescription: (kind: string) =>
			t(`hooks.kinds.${kind}.description`, { defaultValue: "" }),
	};
};
