import { useId, useRef } from "react";
import { Button } from "@semoss/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import { FieldError } from "@semoss/ui/field";
import { Form, useFieldArray, useForm, z, zodResolver } from "@semoss/ui/form";
import type {
	DependencyOption,
	DependencyPick,
	DraftLink,
} from "./catalog-dependency-draft";
import { DependencyPickField } from "./dependency-pick-field";
import { DependencyTargetPicker } from "./dependency-target-picker";

/** The targets picked, each with what its link is for; one at least. */
const linkSchema = z.object({
	picks: z
		.array(
			z.object({
				// typed in and out, so the form's values keep the target required
				target: z.custom<DependencyOption>() as z.ZodType<
					DependencyOption,
					DependencyOption
				>,
				description: z.string().trim(),
			}),
		)
		.min(1, "Pick at least one engine or project"),
});

type LinkValues = z.infer<typeof linkSchema>;

/** Props for {@link DependencyLinkDialog}. */
export interface DependencyLinkDialogProps {
	/** The owner, which is never offered as a target */
	catalogId: string;
	/** The link to edit; left out to add links, picking their targets here */
	link?: DraftLink;
	/** The targets the draft already links to, which cannot be added again */
	linkedIds: ReadonlySet<string>;
	/**
	 * Puts the links in the draft: every target picked when adding, or the
	 * edited link's target alone, each with its description
	 */
	onSubmit: (picks: readonly DependencyPick[]) => void;
	/** Closes the dialog without a change */
	onClose: () => void;
}

/**
 * A manual dependency's form, in a dialog laid out as Add Access is. Adding
 * picks any number of engines and projects (`DependencyTargetPicker`) into a
 * list below, each row with its type and an optional description; editing
 * shows the link's target as one such row and changes its description. A link is named after its target, the
 * name a Code app reads the target's id by, so there is no name to type.
 * Submitting puts the links in the draft; the toolbar's Save sends the draft.
 */
export const DependencyLinkDialog = ({
	catalogId,
	link,
	linkedIds,
	onSubmit,
	onClose,
}: DependencyLinkDialogProps) => {
	const targetErrorId = useId();
	const listHeadingId = useId();
	const searchRef = useRef<HTMLInputElement>(null);
	const isEditing = link !== undefined;
	const form = useForm<LinkValues>({
		resolver: zodResolver(linkSchema),
		defaultValues: {
			picks: link
				? [
						{
							target: link as DependencyOption,
							description: link.dependency_description,
						},
					]
				: [],
		},
	});
	const { fields, append, remove } = useFieldArray({
		control: form.control,
		name: "picks",
	});
	const pickedIds = new Set(fields.map((field) => field.target.catalog_id));
	const picksError = form.formState.errors.picks;
	const picksMessage = picksError?.message ?? picksError?.root?.message;

	const handleSubmit = ({ picks }: LinkValues): void => {
		onSubmit(picks);
	};

	/**
	 * Picks a target, or unpicks it when it is picked already. Focus stays in
	 * the list, so several can be picked in a row.
	 */
	const handleToggle = (option: DependencyOption): void => {
		const index = fields.findIndex(
			(field) => field.target.catalog_id === option.catalog_id,
		);
		if (index === -1) {
			append({ target: option, description: "" }, { shouldFocus: false });
		} else {
			remove(index);
		}
	};

	const submitLabel = isEditing
		? "Update Dependency"
		: fields.length > 1
			? `Add ${fields.length} Dependencies`
			: "Add Dependency";

	return (
		<Dialog
			open={true}
			onOpenChange={(isOpen) => {
				if (!isOpen) {
					onClose();
				}
			}}
		>
			<DialogContent
				className="sm:max-w-2xl"
				// adding starts in the search, as a picker does; editing, in
				// the dialog's first field
				initialFocus={() => searchRef.current ?? true}
			>
				<Form
					form={form}
					onSubmit={handleSubmit}
					noValidate
					className="flex min-w-0 flex-col gap-4"
				>
					<DialogHeader>
						<DialogTitle className="text-base leading-6 font-medium">
							{isEditing ? "Edit Dependency" : "Add Dependencies"}
						</DialogTitle>
						<DialogDescription>
							{isEditing
								? "Change what it is for. Save in the toolbar to keep the change."
								: "Pick what this depends on, and say what each is for if you like. Save in the toolbar to keep them."}
						</DialogDescription>
					</DialogHeader>
					{isEditing ? (
						fields.map((field, index) => (
							<div
								key={field.id}
								className="border-border rounded-md border px-3 py-2"
							>
								<DependencyPickField
									target={field.target}
									descriptionName={`picks.${index}.description`}
								/>
							</div>
						))
					) : (
						<>
							<DependencyTargetPicker
								searchRef={searchRef}
								catalogId={catalogId}
								linkedIds={linkedIds}
								pickedIds={pickedIds}
								onToggle={handleToggle}
								isInvalid={picksMessage !== undefined}
								errorId={targetErrorId}
							/>
							{picksMessage ? (
								<FieldError
									id={targetErrorId}
									errors={[{ message: picksMessage }]}
								/>
							) : null}
							<section
								aria-labelledby={listHeadingId}
								className="flex flex-col gap-2"
							>
								<h3
									id={listHeadingId}
									className="text-sm font-medium"
								>
									Dependencies to Add ({fields.length})
								</h3>
								{fields.length === 0 ? (
									<p className="text-muted-foreground text-sm">
										Nothing picked yet
									</p>
								) : (
									<ul className="divide-border border-border flex max-h-80 flex-col divide-y overflow-y-auto rounded-md border">
										{fields.map((field, index) => (
											<li
												key={field.id}
												className="px-3 py-2"
											>
												<DependencyPickField
													target={field.target}
													descriptionName={`picks.${index}.description`}
													onRemove={() =>
														remove(index)
													}
												/>
											</li>
										))}
									</ul>
								)}
							</section>
						</>
					)}
					<DialogFooter>
						<Button
							type="button"
							variant="outline"
							onClick={onClose}
						>
							Cancel
						</Button>
						<Button type="submit">{submitLabel}</Button>
					</DialogFooter>
				</Form>
			</DialogContent>
		</Dialog>
	);
};
