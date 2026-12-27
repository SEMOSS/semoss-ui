import { ChevronDown } from "lucide-react";
import { useId, useState } from "react";
import { usePixel } from "@semoss/sdk/react";
import { getLoginTypeName } from "@semoss/shared";
import { Button } from "@semoss/ui/button";
import { Field, FieldError, FieldLabel } from "@semoss/ui/field";
import { FormField, useFormContext } from "@semoss/ui/form";
import { Popover, PopoverContent, PopoverTrigger } from "@semoss/ui/popover";
import { Muted } from "@semoss/ui/typography";
import { getErrorMessage } from "@semoss/utility/error";
import { parseUsageFilterOptions } from "@/api/enterprise-usage";
import { usageFilterOptionsPixel } from "@/api/enterprise-usage-requests";
import type {
	UsageEntity,
	UsageFilterDimension,
	UsageFilters,
} from "./usage.types";
import { UsageEntityChoices } from "./usage-entity-choices";
import { UsageEntityImage } from "./usage-entity-image";

interface UsageEntityPickerProps {
	/** Exact identity filter owned by the surrounding report form. */
	dimension: UsageFilterDimension;
}
const labels = { user: "User", app: "App", engine: "Engine" };

/** An entity filter with searchable, scrolling choices; a choice joins the date filter draft until Apply Filters. */
export function UsageEntityPicker({ dimension }: UsageEntityPickerProps) {
	const form = useFormContext<UsageFilters>();
	const value = form.watch(dimension);
	const id = value.startsWith("=") ? value.slice(1) : value;
	const label = labels[dimension];
	const triggerId = useId();
	const popupId = useId();
	const [isOpen, setIsOpen] = useState(false);
	let selectedPixel = "";
	try {
		if (id) selectedPixel = usageFilterOptionsPixel(dimension, "", 0, id);
	} catch {
		/* The form reports unsupported identity characters on apply. */
	}
	const selected = usePixel<unknown>(selectedPixel);
	let selectedEntity: UsageEntity = { id, name: id, type: "", subtype: "" };
	let selectedLabel = id;
	let selectedError = selected.error?.message || "";
	try {
		if (selected.status === "SUCCESS") {
			const matches = parseUsageFilterOptions(selected.data).rows;
			if (matches.length) {
				selectedEntity = matches[0];
				selectedLabel = `${matches[0].name} | ${id}`;
				if (dimension === "user") {
					const types = [
						...new Set(matches.map((match) => match.type)),
					].filter(Boolean);
					// one avatar holds one login's logo, so several logins of an id
					// are named in words instead
					if (types.length > 1) {
						selectedEntity = { ...matches[0], type: "" };
						selectedLabel += ` | ${types.map(getLoginTypeName).join(", ")}`;
					}
				}
			}
		}
	} catch (failure) {
		selectedError = getErrorMessage(failure, "Unable To Resolve Selection");
	}
	return (
		<FormField
			control={form.control}
			name={dimension}
			render={({ field, fieldState }) => (
				<Field
					className="min-w-0"
					data-invalid={Boolean(fieldState.error)}
				>
					<FieldLabel htmlFor={triggerId}>{label}</FieldLabel>
					<Popover open={isOpen} onOpenChange={setIsOpen}>
						<PopoverTrigger
							render={
								<Button
									ref={field.ref}
									id={triggerId}
									type="button"
									variant="outline"
									role="combobox"
									aria-expanded={isOpen}
									aria-controls={popupId}
									aria-invalid={Boolean(fieldState.error)}
									onBlur={field.onBlur}
									className="border-input bg-control w-full min-w-0 justify-between font-normal shadow-xs"
								/>
							}
						>
							<span className="flex min-w-0 flex-1 items-center gap-2">
								{id && (
									<UsageEntityImage
										dimension={dimension}
										entity={selectedEntity}
									/>
								)}
								<span
									className="truncate"
									title={id ? selectedLabel : undefined}
								>
									{id ? selectedLabel : `All ${label}s`}
								</span>
							</span>
							<ChevronDown
								className="text-muted-foreground shrink-0"
								aria-hidden="true"
							/>
						</PopoverTrigger>
						<PopoverContent
							align="start"
							className="w-96 max-w-[calc(100vw-2rem)] p-0"
						>
							<UsageEntityChoices
								dimension={dimension}
								label={label}
								popupId={popupId}
								selectedId={id}
								onSelect={(next) => {
									field.onChange(next && `=${next}`);
									setIsOpen(false);
								}}
							/>
						</PopoverContent>
					</Popover>
					{selectedError && id && (
						<Muted className="text-xs">
							Name Unavailable; Filtering By ID.
						</Muted>
					)}
					{fieldState.error && (
						<FieldError>{fieldState.error.message}</FieldError>
					)}
				</Field>
			)}
		/>
	);
}
