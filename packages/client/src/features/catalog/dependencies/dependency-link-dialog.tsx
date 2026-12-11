import { useId, useMemo, useRef } from "react";
import { useTranslation } from "@semoss/i18n";
import {
	Button,
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
	FieldError,
	Form,
	useFieldArray,
	useForm,
	z,
	zodResolver,
} from "@semoss/ui/next";
import {
	type DependencyOption,
	type DependencyPick,
	type DraftLink,
	NAME_LIMIT,
	NAME_LIMIT_MESSAGE,
	validateDependencyNames,
} from "./catalog-dependency-draft";
import { DependencyPickField } from "./dependency-pick-field";
import { DependencyTargetPicker } from "./dependency-target-picker";

/** The targets picked, each with its link's name and what it is for. */
interface LinkValues {
	picks: { target: DependencyOption; name: string; description: string }[];
}

/** Props for {@link DependencyLinkDialog}. */
export interface DependencyLinkDialogProps {
	/** The owner's id */
	catalogId: string;
	/** The link to edit; left out to add links, picking their targets here */
	link?: DraftLink;
	/** The draft's links, whose names a picked link's must differ from */
	draftLinks: readonly DraftLink[];
	/** The targets the draft already links to, which cannot be added again */
	linkedIds: ReadonlySet<string>;
	/**
	 * Puts the links in the draft: every target picked when adding, or the
	 * edited link's target alone, each with its name and description
	 */
	onSubmit: (picks: readonly DependencyPick[]) => void;
	/** Closes the dialog without a change */
	onClose: () => void;
}

/**
 * A manual dependency's form, in a dialog laid out as Add Access is. Adding
 * picks any number of engines and projects (`DependencyTargetPicker`) into a
 * list below, each row with its type, its link's name and an optional
 * description; editing shows the link's target as one such row. The name is
 * the alias a Code app reads the target's id by; a new link left without one
 * is named after its target (`addToDraft`). A name another link has, ignoring
 * case, is an inline error. Submitting puts the links in the draft; the
 * toolbar's Save sends the draft.
 */
export const DependencyLinkDialog = ({
	catalogId,
	link,
	draftLinks,
	linkedIds,
	onSubmit,
	onClose,
}: DependencyLinkDialogProps) => {
	const { t } = useTranslation("catalogDependencies");
	const targetErrorId = useId();
	const listHeadingId = useId();
	const searchRef = useRef<HTMLInputElement>(null);
	const isEditing = link !== undefined;
	// one pick at least, each name unique among the draft's other links and
	// the other picks
	const linkSchema = useMemo(
		() =>
			z.object({
				picks: z
					.array(
						z.object({
							target: z.custom<DependencyOption>(),
							name: z.string().trim(),
							description: z.string().trim(),
						}),
					)
					.min(1, "Pick at least one engine or project")
					.superRefine((picks, context) => {
						const pickedIds = new Set(
							picks.map((pick) => pick.target.catalog_id),
						);
						const problems = validateDependencyNames([
							...draftLinks.filter(
								(other) => !pickedIds.has(other.catalog_id),
							),
							...picks.map((pick) => ({
								catalog_id: pick.target.catalog_id,
								dependency_name: pick.name,
							})),
						]);
						picks.forEach((pick, index) => {
							const problem = problems.get(
								pick.target.catalog_id,
							);
							if (problem) {
								context.addIssue({
									code: "custom",
									path: [index, "name"],
									message:
										problem === NAME_LIMIT_MESSAGE
											? t("name.tooLong", {
													limit: NAME_LIMIT,
												})
											: t("name.taken"),
								});
							}
						});
					}),
			}),
		[draftLinks, t],
	);
	const form = useForm<LinkValues>({
		resolver: zodResolver(linkSchema),
		defaultValues: {
			picks: link
				? [
						{
							target: link,
							name: link.dependency_name,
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
			append(
				{ target: option, name: "", description: "" },
				{ shouldFocus: false },
			);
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
				onOpenAutoFocus={(event) => {
					if (searchRef.current) {
						event.preventDefault();
						searchRef.current.focus();
					}
				}}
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
								? t("linkDialog.editDescription")
								: t("linkDialog.addDescription")}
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
									nameName={`picks.${index}.name`}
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
													nameName={`picks.${index}.name`}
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
