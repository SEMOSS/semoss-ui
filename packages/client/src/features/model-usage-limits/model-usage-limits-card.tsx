import { useState } from "react";
import { type ModelUsageLimit, savePermissionBatches } from "@semoss/sdk";
import { OWNERS_ONLY_LIMIT_REASON } from "@semoss/shared";
import { Badge } from "@semoss/ui/badge";
import { toast } from "@semoss/ui/toast";
import { cn } from "@semoss/ui/utils";
import type { ModelLimitCategory } from "@/features/bulk-access-management/permission-batch";
import { UsageLimitDialog } from "@/features/bulk-access-management/usage-limit-dialog";
import { UsageLimitBar } from "@/features/usage-limit-bar/usage-limit-bar";
import { UsageLimitBarValue } from "@/features/usage-limit-bar/usage-limit-bar-value";
import {
	MODEL_LIMIT_INFO,
	MODEL_LIMIT_NAMES,
	MODEL_LIMITS_OVERVIEW,
	MODEL_TOTAL_DESCRIPTION,
	PUBLIC_USE_DESCRIPTION,
	PUBLIC_USE_NOT_PUBLIC_DESCRIPTION,
	toModelLimitBatch,
} from "./model-usage-limits";
import { useModelUsageLimits } from "./use-model-usage-limits";

/** The model's limits, in the order they show */
const MODEL_LIMIT_CATEGORIES = ["MODEL", "PUBLIC"] as const;

/** Props for the model usage limits card. */
export interface ModelUsageLimitsCardProps {
	/** The model */
	engineId: string;
	/** Whether to read and save in admin mode */
	admin?: boolean;
	/**
	 * Whether the viewer is one of the model's owners, as the page knows it.
	 * Until the limits are read it decides whether the card says why they cannot
	 * be changed, so the card keeps its height; then the backend's answer does.
	 */
	isOwner?: boolean;
	/** Whether the model is public, as the page knows it, until the limits are read */
	isPublicModel?: boolean;
}

/**
 * A model's total and its public use limit on the model's Access Control tab,
 * in a {@link UsageLimitBar}. The model's owners, and admins in admin mode,
 * press a value to change it in a dialog, which saves it at once as one
 * permission batch; everyone else sees the values with the reason they cannot
 * change them.
 */
export const ModelUsageLimitsCard = ({
	engineId,
	admin = false,
	isOwner = true,
	isPublicModel = true,
}: ModelUsageLimitsCardProps) => {
	const limits = useModelUsageLimits(engineId, admin);
	const [editing, setEditing] = useState<ModelLimitCategory | null>(null);
	const [dialogKey, setDialogKey] = useState(0);
	const isRead = limits.modelTotal !== null && limits.publicUse !== null;
	const isPublic = limits.publicUse?.isPublic ?? isPublicModel;
	const canChange = isRead ? limits.canChangeModelLimits : isOwner;

	const limitOf = (category: ModelLimitCategory): ModelUsageLimit | null =>
		(category === "MODEL"
			? limits.modelTotal?.usageLimit
			: limits.publicUse?.usageLimit) ?? null;

	const handleOpen = (category: ModelLimitCategory) => {
		setDialogKey((key) => key + 1);
		setEditing(category);
	};

	const handleSave = async (usageLimit: ModelUsageLimit | null) => {
		if (!editing) {
			return;
		}
		// a refused change rejects, and the dialog shows the backend's reason
		await savePermissionBatches(
			[toModelLimitBatch(engineId, editing, usageLimit)],
			admin,
		);
		const name = editing === "MODEL" ? "model total" : "public use limit";
		setEditing(null);
		toast.add({ type: "success", title: `The ${name} was saved` });
		limits.refresh();
	};

	return (
		<>
			<UsageLimitBar
				title="Model Usage Limits"
				info={
					<>
						<p>{MODEL_LIMITS_OVERVIEW}</p>
						<dl className="flex flex-col gap-2">
							{MODEL_LIMIT_CATEGORIES.map((category) => (
								<div key={category}>
									<dt className="font-medium">
										{MODEL_LIMIT_NAMES[category]}
									</dt>
									<dd className="text-muted-foreground">
										{MODEL_LIMIT_INFO[category]}
									</dd>
								</div>
							))}
						</dl>
					</>
				}
				readOnlyNote={canChange ? null : `${OWNERS_ONLY_LIMIT_REASON}.`}
				error={
					limits.error === null
						? null
						: `The limits could not be read. ${limits.error}`
				}
				onRetry={limits.refresh}
			>
				<dl className="flex flex-col gap-x-8 gap-y-1 @xl:flex-row">
					{MODEL_LIMIT_CATEGORIES.map((category) => (
						<div
							key={category}
							className={cn(
								// the first line of a value lines up with its name and the bar's title, however many rules follow
								"flex min-h-7 min-w-0 flex-wrap items-baseline gap-x-3 py-1",
								// the public use limit gets more of the row, for its badge
								category === "PUBLIC"
									? "@xl:flex-3"
									: "@xl:flex-2",
							)}
						>
							<dt className="flex flex-wrap items-baseline gap-x-2 text-sm">
								<span className="text-muted-foreground">
									{MODEL_LIMIT_NAMES[category]}
								</span>
								{category === "PUBLIC" && !isPublic ? (
									<Badge variant="secondary">
										Model Not Public
									</Badge>
								) : null}
							</dt>
							<dd className="min-w-0 text-xs">
								<UsageLimitBarValue
									name={MODEL_LIMIT_NAMES[category]}
									limit={limitOf(category)}
									source={
										category === "MODEL"
											? "MODEL_TOTAL"
											: "PUBLIC"
									}
									isRead={isRead}
									isLoading={limits.isLoading}
									onEdit={
										canChange
											? () => handleOpen(category)
											: null
									}
								/>
							</dd>
						</div>
					))}
				</dl>
			</UsageLimitBar>
			{editing ? (
				<UsageLimitDialog
					// a new key per open starts from the limit saved now, with no problems shown
					key={dialogKey}
					open
					title={MODEL_LIMIT_NAMES[editing]}
					description={
						editing === "MODEL"
							? MODEL_TOTAL_DESCRIPTION
							: isPublic
								? PUBLIC_USE_DESCRIPTION
								: PUBLIC_USE_NOT_PUBLIC_DESCRIPTION
					}
					source={editing === "MODEL" ? "MODEL_TOTAL" : "PUBLIC"}
					defaultValue={limitOf(editing)}
					isCostAvailable={limits.costLimitsAvailable}
					saveLabel="Save Limit"
					onSave={handleSave}
					onClose={() => setEditing(null)}
				/>
			) : null}
		</>
	);
};
