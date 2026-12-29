import { Download } from "lucide-react";
import { useState } from "react";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Button } from "@semoss/ui/button";
import {
	CodeBlock,
	CodeBlockActions,
	CodeBlockContent,
	CodeBlockCopyButton,
	CodeBlockHeader,
	CodeBlockTitle,
} from "@semoss/ui/code-block";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "@semoss/ui/collapsible";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import { Form, FormInput, useForm, z, zodResolver } from "@semoss/ui/form";
import { Spinner } from "@semoss/ui/spinner";
import { toast } from "@semoss/ui/toast";
import { downloadBlob } from "@semoss/utility/browser";
import { getErrorMessage } from "@semoss/utility/error";
import { sanitizeFileNameStem } from "@semoss/utility/file";
import { createUserAccessKey } from "@/api/auth";
import { getSDKSnippet } from "@/utility/general";

const schema = z.object({
	name: z
		.string()
		.trim()
		.min(1, "Name is required")
		.max(255, "Use 255 characters or fewer"),
	description: z.string().trim().max(500, "Use 500 characters or fewer"),
});

type AccessKeyFormValues = z.infer<typeof schema>;

/** The credentials the backend returns once, when the key is created */
interface CreatedKey {
	accessKey: string;
	secretKey: string;
}

interface ProfileAccessKeyDialogProps {
	/** Whether the dialog is open */
	open: boolean;
	/** Called when the dialog closes; `created` says whether a key was made, so the list can refresh */
	onClose: (created: boolean) => void;
}

/** A labelled, copyable block for one value or snippet. */
const KeyBlock = ({
	title,
	value,
	testId,
}: {
	title: string;
	value: string;
	testId: string;
}) => (
	<CodeBlock>
		<CodeBlockHeader>
			<CodeBlockTitle>{title}</CodeBlockTitle>
			<CodeBlockActions>
				<CodeBlockCopyButton value={value} data-testid={testId} />
			</CodeBlockActions>
		</CodeBlockHeader>
		<CodeBlockContent>{value}</CodeBlockContent>
	</CodeBlock>
);

/** An SDK snippet that starts collapsed, with the new key filled in. */
const ExampleBlock = ({
	title,
	language,
	value,
	toggleTestId,
	copyTestId,
}: {
	title: string;
	language: string;
	value: string;
	toggleTestId: string;
	copyTestId: string;
}) => (
	<Collapsible className="flex flex-col gap-2">
		<CollapsibleTrigger
			showIndicator
			className="flex items-center justify-between text-sm font-medium"
			data-testid={toggleTestId}
		>
			{title}
		</CollapsibleTrigger>
		<CollapsibleContent>
			<KeyBlock title={language} value={value} testId={copyTestId} />
		</CollapsibleContent>
	</Collapsible>
);

/**
 * Creates a personal access key. The backend returns the secret once, so after
 * a successful create the dialog swaps the fields for the credentials, SDK
 * examples and a JSON download. A failed create keeps the values and shows the
 * error inline.
 */
export const ProfileAccessKeyDialog = ({
	open,
	onClose,
}: ProfileAccessKeyDialogProps) => {
	const [created, setCreated] = useState<CreatedKey | null>(null);
	const form = useForm<AccessKeyFormValues>({
		resolver: zodResolver(schema),
		defaultValues: { name: "", description: "" },
	});
	const { errors, isSubmitting } = form.formState;

	const close = () => {
		const wasCreated = created !== null;
		form.reset();
		setCreated(null);
		onClose(wasCreated);
	};

	const handleSubmit = async (values: AccessKeyFormValues): Promise<void> => {
		let output: Awaited<ReturnType<typeof createUserAccessKey>>;
		try {
			output = await createUserAccessKey(values.name, values.description);
		} catch (e: unknown) {
			form.setError("root.server", {
				type: "server",
				message: getErrorMessage(e, "Could not create the key"),
			});
			return;
		}
		setCreated({
			accessKey: output.ACCESSKEY,
			secretKey: output.SECRETKEY,
		});
		toast.add({ title: "Successfully created key", type: "success" });
	};

	const downloadCredentials = () => {
		if (!created) {
			return;
		}
		const slug =
			sanitizeFileNameStem(form.getValues("name")) || "access-key";
		const blob = new Blob(
			[
				JSON.stringify(
					{
						ACCESSKEY: created.accessKey,
						SECRETKEY: created.secretKey,
					},
					null,
					2,
				),
			],
			{ type: "application/json" },
		);
		downloadBlob(blob, `${slug}-credentials.json`);
	};

	return (
		<Dialog
			open={open}
			onOpenChange={(isOpen) => {
				if (!isOpen && !isSubmitting) {
					close();
				}
			}}
		>
			<DialogContent>
				<Form
					form={form}
					onSubmit={handleSubmit}
					noValidate
					aria-busy={isSubmitting}
					className="flex flex-col gap-6"
				>
					<DialogHeader>
						<DialogTitle className="text-base leading-6 font-medium">
							Generate Key
						</DialogTitle>
						<DialogDescription>
							Create a user key for API access. Do not share
							tokens with other users.
						</DialogDescription>
					</DialogHeader>

					<div className="flex flex-col gap-4">
						<FormInput
							name="name"
							label="Name"
							required
							maxLength={255}
							autoComplete="off"
							disabled={created !== null}
							data-testid="myProfilePage-generate-key-name-txt"
						/>
						<FormInput
							name="description"
							label="Description"
							maxLength={500}
							autoComplete="off"
							disabled={created !== null}
							data-testid="myProfilePage-generate-key-description-txt"
						/>
					</div>

					{created ? (
						<div className="flex flex-col gap-4">
							<Alert variant="warning">
								<AlertDescription>
									Your secret key is shown only once. Copy and
									store it now.
								</AlertDescription>
							</Alert>
							<KeyBlock
								title="Access Key"
								value={created.accessKey}
								testId="myProfilePage-created-access-copy-btn"
							/>
							<KeyBlock
								title="Secret Key"
								value={created.secretKey}
								testId="myProfilePage-secret-key-copy-btn"
							/>
							<ExampleBlock
								title="Javascript Example"
								language="javascript"
								value={getSDKSnippet(
									"js",
									created.accessKey,
									created.secretKey,
								)}
								toggleTestId="myProfilePage-js-toggle-btn"
								copyTestId="myProfilePage-js-sdk-copy-btn"
							/>
							<ExampleBlock
								title="Python Example"
								language="python"
								value={getSDKSnippet(
									"py",
									created.accessKey,
									created.secretKey,
								)}
								toggleTestId="myProfilePage-py-toggle-btn"
								copyTestId="myProfilePage-py-sdk-copy-btn"
							/>
						</div>
					) : (
						<Alert variant="info">
							<AlertDescription>
								Your secret key is generated once, after you
								create the key.
							</AlertDescription>
						</Alert>
					)}

					{errors.root?.server?.message ? (
						<Alert variant="destructive">
							<AlertDescription>
								{errors.root.server.message}
							</AlertDescription>
						</Alert>
					) : null}

					<DialogFooter>
						<Button
							type="button"
							variant="outline"
							disabled={isSubmitting}
							onClick={close}
						>
							{created ? "Close" : "Cancel"}
						</Button>
						{created ? (
							<Button
								type="button"
								onClick={downloadCredentials}
								data-testid="myProfilePage-download-key-btn"
							>
								<Download />
								Download JSON
							</Button>
						) : (
							<Button
								type="submit"
								disabled={isSubmitting}
								data-testid="myProfilePage-generate-btn"
							>
								{isSubmitting ? <Spinner /> : null}
								{isSubmitting ? "Creating..." : "Create"}
							</Button>
						)}
					</DialogFooter>
				</Form>
			</DialogContent>
		</Dialog>
	);
};
