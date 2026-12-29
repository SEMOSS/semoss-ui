import type { ModelUsageLimit, PermissionBatch } from "@semoss/sdk";
import type { ModelLimitCategory } from "@/features/bulk-access-management/permission-batch";

/** What the model total is, said where it is edited */
export const MODEL_TOTAL_DESCRIPTION =
	"A cap on everyone's calls to this model, added together. When it runs out, every call is refused until it resets, even for people with an Unlimited limit.";

/** What the public use limit is, on a public model */
export const PUBLIC_USE_DESCRIPTION =
	"The limit of everyone using this model with no limit defined anywhere more specific: their own grant or a team's.";

/** What the public use limit is, on a model that is not public */
export const PUBLIC_USE_NOT_PUBLIC_DESCRIPTION =
	"Applies while this model is public. This model is not public now.";

/** What the model's two limits are, and how their rules add up, in the card's info */
export const MODEL_LIMITS_OVERVIEW =
	"Caps on the whole model, on top of each person's and team's own limit. Every rule in a limit applies: a call must be within all of them.";

/** What each model-wide limit covers, in the card's info */
export const MODEL_LIMIT_INFO: Readonly<Record<ModelLimitCategory, string>> = {
	MODEL: "Every call to this model, by anyone, counts toward it.",
	PUBLIC: "While this model is public, applies to everyone with no limit from their own grant or a team.",
};

/** What each model-wide limit is called */
export const MODEL_LIMIT_NAMES: Readonly<Record<ModelLimitCategory, string>> = {
	MODEL: "Model Total",
	PUBLIC: "Public Use Limit",
};

/**
 * The permission batch that changes a model's total or its public use limit.
 *
 * @param engineId - the model
 * @param category - MODEL for the model total, PUBLIC for the public use limit
 * @param usageLimit - the new limit, or null for no limit defined
 * @returns the batch to save
 */
export const toModelLimitBatch = (
	engineId: string,
	category: ModelLimitCategory,
	usageLimit: ModelUsageLimit | null,
): PermissionBatch => ({
	target: { resourceType: "ENGINE", id: engineId },
	changes: [{ action: "CHANGE", subject: { category }, to: { usageLimit } }],
});
