import { Lock } from "lucide-react";
import { useId } from "react";
import {
	AccessEndDayField,
	ModelUsageLimitEditor,
	OWNERS_ONLY_LIMIT_REASON,
} from "@semoss/shared";
import { Field, FieldLabel } from "@semoss/ui/field";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@semoss/ui/select";
import type { GROUP_ACCESS_LEVELS } from "@/features/group-access/group-access-levels";
import type { NewAccessState } from "./use-new-access";

/** Props for {@link NewAccessFields}. */
export interface NewAccessFieldsProps {
	/** The levels the user can give */
	levels: typeof GROUP_ACCESS_LEVELS;
	/** The access chosen, from `useNewAccess` */
	access: NewAccessState;
}

/**
 * The access people are given together in Bulk Access Management: their level,
 * the day it ends when it is not for good and, on a model, the usage limit each
 * of them gets. A user who cannot set limits sees why in its place.
 */
export const NewAccessFields = ({ levels, access }: NewAccessFieldsProps) => {
	const levelId = useId();
	const { level, onLevelChange, endDayField, limit } = access;

	return (
		<div className="flex flex-col gap-3.5">
			<Field>
				<FieldLabel htmlFor={levelId}>Access Level</FieldLabel>
				<Select
					value={level}
					items={levels}
					onValueChange={(value) => {
						if (
							value === "OWNER" ||
							value === "EDIT" ||
							value === "READ_ONLY"
						) {
							onLevelChange(value);
						}
					}}
				>
					<SelectTrigger id={levelId} className="w-full">
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						{levels.map((option) => (
							<SelectItem key={option.value} value={option.value}>
								{option.label}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
			</Field>
			<AccessEndDayField {...endDayField.fieldProps} label="End Date" />
			{limit?.canGive ? (
				<ModelUsageLimitEditor
					ref={limit.editorRef}
					defaultValue={limit.value}
					onChange={limit.onChange}
					source="DIRECT"
					label="Usage Limit"
					isCostAvailable={limit.isCostAvailable}
					shouldShowProblems={limit.shouldShowProblems}
				/>
			) : null}
			{limit && !limit.canGive ? (
				<div className="flex flex-col gap-2">
					<span className="text-sm font-medium">Usage Limit</span>
					<p className="text-muted-foreground flex items-start gap-1.5 text-xs">
						<Lock
							className="mt-0.5 size-3.5 shrink-0"
							aria-hidden
						/>
						{OWNERS_ONLY_LIMIT_REASON}. People new to the model get
						No Limit Defined, and anyone who has access keeps their
						own limit.
					</p>
				</div>
			) : null}
		</div>
	);
};
