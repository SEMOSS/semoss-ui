import { Button } from "@semoss/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import {
	Form,
	FormInput,
	FormTextarea,
	useForm,
	z,
	zodResolver,
} from "@semoss/ui/form";
import {
	getNewSmssKeyProblem,
	type SmssVariableRow,
} from "./smss-variables-model";

const createSchema = (row: SmssVariableRow | null, rows: SmssVariableRow[]) =>
	z.object({
		key: z
			.string()
			.trim()
			.superRefine((key, ctx) => {
				const problem = row ? null : getNewSmssKeyProblem(key, rows);
				if (problem) {
					ctx.addIssue({ code: "custom", message: problem });
				}
			}),
		value: row?.entry?.secret
			? z.string().trim().min(1, "Enter the new value")
			: z.string().trim(),
	});

type SmssVariableValues = z.infer<ReturnType<typeof createSchema>>;

/** Props for {@link SmssVariablesDialog}. */
export interface SmssVariablesDialogProps {
	/** The variable to edit, or null to add one */
	row: SmssVariableRow | null;
	/** Every row of the table, which a new key is checked against */
	rows: SmssVariableRow[];
	/** Called with the key and its new value to stage */
	onSubmit: (key: string, value: string) => void;
	/** Called when the dialog closes without a change */
	onClose: () => void;
}

/**
 * Adds a variable to an engine's smss, or gives one a new value. Nothing is
 * saved here: the value is staged in the table, which saves every staged
 * change at once. A secret's value is never sent to the page, so editing one
 * starts empty and replaces it. Mount it when it opens and unmount it when it
 * closes, so the fields start from the variable each time.
 */
export const SmssVariablesDialog = ({
	row,
	rows,
	onSubmit,
	onClose,
}: SmssVariablesDialogProps) => {
	const isSecret = row?.entry?.secret === true;
	const form = useForm<SmssVariableValues>({
		resolver: zodResolver(createSchema(row, rows)),
		defaultValues: {
			key: row?.key ?? "",
			value: isSecret ? "" : (row?.value ?? ""),
		},
	});

	const handleSubmit = (values: SmssVariableValues): void => {
		onSubmit(row ? row.key : values.key, values.value);
	};

	return (
		<Dialog
			open
			onOpenChange={(isOpen) => {
				if (!isOpen) {
					onClose();
				}
			}}
		>
			<DialogContent>
				<Form
					form={form}
					onSubmit={handleSubmit}
					noValidate
					className="flex flex-col gap-6"
				>
					<DialogHeader>
						<DialogTitle className="text-base leading-6 font-medium">
							{row ? "Edit Variable" : "Add Variable"}
						</DialogTitle>
						<DialogDescription>
							{row
								? "The engine reads the new value once you save the variables."
								: "The new variable goes at the end of the SMSS. The engine reads it once you save the variables."}
						</DialogDescription>
					</DialogHeader>
					<FormInput
						name="key"
						label="Key"
						required
						readOnly={row !== null}
						autoComplete="off"
						spellCheck={false}
						className="font-mono"
						data-testid="smssVariablesDialog-key-input"
					/>
					{isSecret ? (
						<FormInput
							name="value"
							label="New Value"
							description="The current value is hidden. Enter a value to replace it."
							type="password"
							required
							autoComplete="new-password"
							spellCheck={false}
							className="font-mono"
							data-testid="smssVariablesDialog-value-input"
						/>
					) : (
						<FormTextarea
							name="value"
							label="Value"
							rows={4}
							autoComplete="off"
							spellCheck={false}
							className="font-mono"
							data-testid="smssVariablesDialog-value-input"
						/>
					)}
					<DialogFooter>
						<Button
							type="button"
							variant="outline"
							onClick={onClose}
						>
							Cancel
						</Button>
						<Button
							type="submit"
							data-testid="smssVariablesDialog-submit-btn"
						>
							{row ? "Update Variable" : "Add Variable"}
						</Button>
					</DialogFooter>
				</Form>
			</DialogContent>
		</Dialog>
	);
};
