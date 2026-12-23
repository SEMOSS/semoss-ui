import { Button } from "@semoss/ui/button";
import {
	Dialog,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import { Form, FormInput, useForm, z, zodResolver } from "@semoss/ui/form";
import { Spinner } from "@semoss/ui/spinner";
import { toast } from "@semoss/ui/toast";
import { getErrorMessage } from "@semoss/utility/error";

const branchSchema = z.object({
	name: z
		.string()
		.trim()
		.min(1, "Branch name is required")
		.refine(
			(name) =>
				name !== "@" &&
				!name.startsWith("/") &&
				!name.endsWith("/") &&
				!name.endsWith(".") &&
				!name.endsWith(".lock") &&
				!name.includes("..") &&
				!name.includes("@{") &&
				!/[\s~^:?*[\\\]]/.test(name),
			"Enter a valid Git branch name",
		),
});

type BranchFormValues = z.infer<typeof branchSchema>;

/** Props for the standalone create-branch dialog. */
interface GitCreateBranchDialogProps {
	/** Whether the dialog is open. */
	open: boolean;
	/** What a new branch starts from, when it is not checked out from HEAD. */
	description?: string;
	/** Create and check out a branch from the current HEAD. */
	onCreate: (branch: string) => Promise<void>;
	/** Complete with the branch name on success, or no value on cancel. */
	onSubmit: (branch?: string) => void;
}

/** Create and check out a Git branch from HEAD. */
export const GitCreateBranchDialog = ({
	open,
	description = "The branch will be created from the current HEAD and checked out.",
	onCreate,
	onSubmit,
}: GitCreateBranchDialogProps) => {
	const form = useForm<BranchFormValues>({
		resolver: zodResolver(branchSchema),
		defaultValues: { name: "" },
	});

	/** Run the injected branch mutation with validated form values. */
	const handleSubmit = async (values: BranchFormValues) => {
		try {
			await onCreate(values.name);
			toast.add({
				type: "success",
				title: `Created branch ${values.name}`,
			});
			form.reset();
			onSubmit(values.name);
		} catch (error) {
			console.error(error);
			toast.add({
				type: "error",
				title: getErrorMessage(error, "Failed to create branch"),
			});
		}
	};

	/** Reset transient form state before reporting cancellation. */
	const cancel = () => {
		form.reset();
		onSubmit();
	};

	return (
		<Dialog open={open} onOpenChange={(next) => !next && cancel()}>
			<DialogContent aria-describedby={undefined} className="sm:max-w-lg">
				<DialogHeader>
					<DialogTitle className="text-base leading-6 font-medium">
						Create branch
					</DialogTitle>
				</DialogHeader>
				<Form
					form={form}
					onSubmit={handleSubmit}
					className="flex flex-col gap-6"
				>
					<FormInput
						name="name"
						label="Branch name"
						placeholder="feature/my-branch"
						description={description}
						autoComplete="off"
						autoFocus
						disabled={form.formState.isSubmitting}
						data-testid="gitCreateBranchDialog-name-input"
					/>
					<DialogFooter>
						<Button
							type="button"
							variant="outline"
							disabled={form.formState.isSubmitting}
							onClick={cancel}
						>
							Cancel
						</Button>
						<Button
							type="submit"
							disabled={form.formState.isSubmitting}
						>
							{form.formState.isSubmitting ? (
								<Spinner className="size-4" />
							) : null}
							Create
						</Button>
					</DialogFooter>
				</Form>
			</DialogContent>
		</Dialog>
	);
};
