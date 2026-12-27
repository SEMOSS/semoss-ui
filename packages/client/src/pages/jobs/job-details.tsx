import { X } from "lucide-react";
import { useId, useState } from "react";
import { Badge } from "@semoss/ui/badge";
import {
	Field,
	FieldDescription,
	FieldError,
	FieldLabel,
} from "@semoss/ui/field";
import { FormField, FormInput, useFormContext } from "@semoss/ui/form";
import { Input } from "@semoss/ui/input";
import { Textarea } from "@semoss/ui/textarea";
import { getTagBadgeStyle } from "@/utility/tags";
import type { JobFormValues } from "./job-form.schema";
import { RequiredMark } from "./required-mark";

/** Props for {@link JobDetails}. */
export interface JobDetailsProps {
	/** Whether the form is saving, which locks the fields. */
	disabled: boolean;
}

/**
 * The job's name, pixel and tags, in the add and edit job form. A tag is added
 * on Enter, a comma or leaving the tag field.
 */
export const JobDetails = ({ disabled }: JobDetailsProps) => {
	const { control } = useFormContext<JobFormValues>();
	const recipeId = useId();
	const tagsId = useId();
	const [tagInput, setTagInput] = useState("");

	return (
		<div className="flex flex-col gap-6">
			<FormInput
				name="name"
				label={
					<>
						Name <RequiredMark />
					</>
				}
				placeholder="Enter the name"
				autoComplete="off"
				disabled={disabled}
			/>

			<FormField
				control={control}
				name="recipe"
				render={({ field, fieldState }) => (
					<Field data-invalid={!!fieldState.error}>
						<FieldLabel htmlFor={recipeId}>
							Pixel <RequiredMark />
						</FieldLabel>
						<Textarea
							{...field}
							id={recipeId}
							placeholder="Enter the pixel"
							rows={10}
							spellCheck={false}
							className="font-mono text-xs"
							aria-invalid={!!fieldState.error}
							aria-describedby={
								fieldState.error
									? `${recipeId}-description ${recipeId}-error`
									: `${recipeId}-description`
							}
							disabled={disabled}
						/>
						<FieldDescription id={`${recipeId}-description`}>
							Runs exactly as written, as the user who saves the
							job.
						</FieldDescription>
						{fieldState.error?.message && (
							<FieldError id={`${recipeId}-error`}>
								{fieldState.error.message}
							</FieldError>
						)}
					</Field>
				)}
			/>

			<FormField
				control={control}
				name="tags"
				render={({ field }) => {
					const addTag = () => {
						const tag = tagInput.trim();
						if (tag && !field.value.includes(tag)) {
							field.onChange([...field.value, tag]);
						}
						setTagInput("");
					};

					return (
						<Field>
							<FieldLabel htmlFor={tagsId}>Tags</FieldLabel>
							<Input
								id={tagsId}
								ref={field.ref}
								value={tagInput}
								placeholder='Press "Enter" to add a tag'
								autoComplete="off"
								disabled={disabled}
								onChange={(e) => setTagInput(e.target.value)}
								onBlur={() => {
									addTag();
									field.onBlur();
								}}
								onKeyDown={(e) => {
									if (e.key === "Enter" || e.key === ",") {
										e.preventDefault();
										addTag();
									}
								}}
							/>
							{field.value.length > 0 && (
								<div className="flex flex-wrap gap-1">
									{field.value.map((tag) => (
										<Badge
											key={tag}
											variant="secondary"
											className="gap-1"
											style={getTagBadgeStyle(tag)}
										>
											{tag}
											<button
												type="button"
												onClick={() =>
													field.onChange(
														field.value.filter(
															(value) =>
																value !== tag,
														),
													)
												}
												className="hover:text-destructive"
												aria-label={`Remove ${tag} tag`}
												disabled={disabled}
											>
												<X className="size-3" />
											</button>
										</Badge>
									))}
								</div>
							)}
						</Field>
					);
				}}
			/>
		</div>
	);
};
