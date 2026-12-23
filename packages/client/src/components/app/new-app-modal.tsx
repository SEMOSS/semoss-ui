import { X } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import type { SerializedState } from "@semoss/renderer";
import { getResourceNameError, readPixelMessages } from "@semoss/sdk";
import { useConfig, useSession, useSessionInsight } from "@semoss/sdk/react";
import { CatalogNewInput, type Project } from "@semoss/shared";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import {
	Dialog,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import { Input } from "@semoss/ui/input";
import { Label } from "@semoss/ui/label";
import { Progress } from "@semoss/ui/progress";
import { Switch } from "@semoss/ui/switch";
import { Textarea } from "@semoss/ui/textarea";
import { toast } from "@semoss/ui/toast";
import { getErrorMessage } from "@semoss/utility/error";
import { uploadImage } from "@/api/projects";

type NewAppForm = {
	APP_NAME: string;
	APP_DESCRIPTION: string;
	APP_TAGS: string[];
	APP_IMG: File[] | null;
	/** Whether a code app's MCP points at an external MCP server */
	MCP_CONNECT: boolean;
	/** The external MCP server's URL */
	MCP_ENDPOINT: string;
	/** The external MCP server's auth scheme, blank for the default */
	MCP_AUTH_SCHEME: string;
	/** The external MCP server's credential, blank for none */
	MCP_AUTH_TOKEN: string;
};

interface NewAppModalProps {
	/** Whether the dialog is open */
	open: boolean;
	/** The kind of app to create; a blocks app is created from its current state */
	options:
		| { type: "automation" }
		| { type: "blocks"; state: SerializedState }
		| { type: "code" };
	/** Called when the dialog closes: with the new app's id after a create, or nothing */
	onClose: (appId?: string) => void;
}

/**
 * Creates an automation, blocks or code app with a name, and an optional
 * description, tags and image. A code app starts with a placeholder index page,
 * and its MCP can point at an external MCP server from the start when the user
 * may set one.
 */
export const NewAppModal = (props: NewAppModalProps) => {
	const { open, options, onClose = () => null } = props;
	const { run: runPixel, insightId } = useSessionInsight();
	const [isLoading, setIsLoading] = useState(false);
	const [tagInput, setTagInput] = useState("");
	const nameId = useId();
	const descId = useId();
	const tagsId = useId();
	const imgId = useId();
	const mcpConnectId = useId();
	const mcpEndpointId = useId();
	const mcpSchemeId = useId();
	const mcpTokenId = useId();
	const isAdmin = useSession((state) => state.user?.isAdmin === true);
	const isExternalMcpAdminOnly = useConfig((state) =>
		state.isExternalMcpAdminOnly(),
	);
	const canSetExternalMcp =
		options.type === "code" && (isAdmin || !isExternalMcpAdminOnly);

	const {
		getValues,
		handleSubmit,
		control,
		watch,
		formState: { errors },
	} = useForm<NewAppForm>({
		defaultValues: {
			APP_NAME: "",
			APP_DESCRIPTION: "",
			APP_TAGS: [],
			APP_IMG: null,
			MCP_CONNECT: false,
			MCP_ENDPOINT: "",
			MCP_AUTH_SCHEME: "",
			MCP_AUTH_TOKEN: "",
		},
	});

	const watchAll = watch();
	// biome-ignore lint/correctness/useExhaustiveDependencies: watchAll triggers re-evaluation on any field change
	const isFormValid = useMemo(() => !!getValues("APP_NAME"), [watchAll]);

	const onSubmit = handleSubmit(async (data: NewAppForm) => {
		let appId = "";

		const saveMetadata = async (
			resolvedAppId: string,
			extraTags: string[] = [],
		): Promise<boolean> => {
			const tags = Array.from(new Set([...data.APP_TAGS, ...extraTags]));
			if (!tags.length && !data.APP_DESCRIPTION) return true;
			const { pixelReturn } = await runPixel(
				`SetProjectMetadata(project=["${resolvedAppId}"], meta=[${JSON.stringify(
					{ tag: tags, description: data.APP_DESCRIPTION },
				)}])`,
			);
			const operationType = pixelReturn[0].operationType[0];
			if (operationType.indexOf("ERROR") > -1) {
				toast.add({
					type: "error",
					title: String(pixelReturn[0].output),
				});
				return false;
			}
			return true;
		};

		try {
			setIsLoading(true);
			const { type } = options;

			if (type === "blocks") {
				const { state } = options;
				if (!state)
					throw new Error("State is missing from the blocks app");

				const { errors, pixelReturn } = await runPixel<[Project]>(
					`CreateAppFromBlocks ( catalogName = [ "${
						data.APP_NAME
					}" ] , json =[${JSON.stringify(state)}]  ) ;`,
				);

				if (errors.length > 0) throw new Error(errors.join(","));

				appId = pixelReturn[0].output.project_id;

				if (data.APP_IMG && appId) {
					await uploadImage(data.APP_IMG, appId, insightId);
				}

				if (!(await saveMetadata(appId))) return;
			} else if (type === "automation") {
				const pixel = `CreateAutomation(catalogName=${JSON.stringify([data.APP_NAME])});`;
				const { errors, pixelReturn } =
					await runPixel<[Project]>(pixel);

				if (errors.length > 0) throw new Error(errors.join(","));

				appId = pixelReturn[0].output.project_id;

				if (data.APP_IMG && appId) {
					await uploadImage(data.APP_IMG, appId, insightId);
				}

				if (!(await saveMetadata(appId, ["AUTOMATION"]))) return;
			} else if (type === "code") {
				// the external MCP is set by the same call that creates the app
				const mcpEndpoint =
					canSetExternalMcp && data.MCP_CONNECT
						? data.MCP_ENDPOINT.trim()
						: "";
				const mcpParams = mcpEndpoint
					? `, mcpEndpoint=${JSON.stringify([mcpEndpoint])}, mcpAuthScheme=${JSON.stringify(
							[data.MCP_AUTH_SCHEME.trim()],
						)}, mcpAuthToken=${JSON.stringify([data.MCP_AUTH_TOKEN.trim()])}`
					: "";
				const pixel = `CreateProject(catalogName=["${data.APP_NAME}"], portal=[true], projectType=["CODE"]${mcpParams});`;
				const { errors, pixelReturn } =
					await runPixel<[Project]>(pixel);

				if (errors.length > 0) throw new Error(errors.join(","));

				appId = pixelReturn[0].output.project_id;
				// the app is made even when its external MCP could not be saved
				for (const warning of readPixelMessages(pixelReturn[0])
					.warnings) {
					toast.add({ type: "warning", title: warning });
				}

				if (data.APP_IMG && appId) {
					await uploadImage(data.APP_IMG, appId, insightId);
				}

				const newIndexFilePath = "version/assets/portals/index.html";
				const newIndexFileContent = `<html><style>html {font-family: sans-serif; padding: 30px;}</style><h1>${data.APP_NAME}</h1><p>This is placeholder text for your new Application.</p><p>You can add new files and edit this text using the Code Editor.</p></html>`;

				const saveIndexFilePixel = `
                    SaveAsset(fileName=["${newIndexFilePath}"], content=["<encode>${newIndexFileContent}</encode>"], space=["${appId}"]);
                    CommitAsset(filePath=["${newIndexFilePath}"], comment=["Hardcoded comment from the App Page editor"], space=["${appId}"])
                `;

				const response = await runPixel(saveIndexFilePixel);

				let output = response.pixelReturn[0].output;
				let operationType = response.pixelReturn[0].operationType;

				if (operationType.indexOf("ERROR") > -1) {
					toast.add({ type: "error", title: String(output) });
					return;
				}

				output = response.pixelReturn[1].output;
				operationType = response.pixelReturn[1].operationType;

				if (operationType.indexOf("ERROR") > -1) {
					toast.add({ type: "error", title: String(output) });
					return;
				}

				if (!(await saveMetadata(appId))) return;
			} else {
				return;
			}

			if (!appId) throw new Error("Error creating app");
			onClose(appId);
		} catch (e) {
			toast.add({ type: "error", title: getErrorMessage(e) });
		} finally {
			setIsLoading(false);
		}
	});

	return (
		<Dialog open={open} onOpenChange={() => !isLoading && onClose()}>
			<DialogContent aria-describedby={undefined} className="sm:max-w-md">
				<DialogHeader>
					<DialogTitle className="text-base leading-6 font-medium">
						New App
					</DialogTitle>
				</DialogHeader>
				<form onSubmit={onSubmit}>
					<div className="flex flex-col gap-3 py-2">
						<Controller
							name="APP_NAME"
							control={control}
							rules={{
								validate: (value) =>
									getResourceNameError(value) ?? true,
							}}
							render={({ field }) => (
								<div className="flex flex-col gap-1.5">
									<Label htmlFor={nameId}>Name</Label>
									<CatalogNewInput
										kind="project"
										value={field.value ?? ""}
										disabled={isLoading}
										onChange={field.onChange}
										inputProps={{
											id: nameId,
											name: field.name,
											ref: field.ref,
											onBlur: field.onBlur,
											"aria-invalid": !!errors.APP_NAME,
											"aria-describedby": errors.APP_NAME
												? `${nameId}-error`
												: undefined,
											"data-testid":
												"newAppModal-textField-name",
										}}
									/>
									{errors.APP_NAME && (
										<p
											id={`${nameId}-error`}
											className="text-destructive text-xs"
										>
											{errors.APP_NAME.message}
										</p>
									)}
								</div>
							)}
						/>
						<Controller
							name="APP_DESCRIPTION"
							control={control}
							rules={{ required: false }}
							render={({ field }) => (
								<div className="flex flex-col gap-1.5">
									<Label htmlFor={descId}>Description</Label>
									<Textarea
										id={descId}
										value={field.value ?? ""}
										onChange={(e) =>
											field.onChange(e.target.value)
										}
										rows={3}
										data-testid="newAppModal-description-txt"
									/>
								</div>
							)}
						/>
						<Controller
							name="APP_TAGS"
							control={control}
							rules={{}}
							render={({ field }) => {
								const tags: string[] = field.value || [];
								const addTag = () => {
									const trimmed = tagInput.trim();
									if (trimmed && !tags.includes(trimmed)) {
										field.onChange([...tags, trimmed]);
									}
									setTagInput("");
								};
								return (
									<div className="flex flex-col gap-1.5">
										<Label htmlFor={tagsId}>Tags</Label>
										<Input
											id={tagsId}
											value={tagInput}
											placeholder='Press "Enter" to add tag'
											onChange={(e) =>
												setTagInput(e.target.value)
											}
											onKeyDown={(e) => {
												if (e.key === "Enter") {
													e.preventDefault();
													addTag();
												}
											}}
											data-testid="newAppModal-tag-txt"
										/>
										{tags.length > 0 && (
											<div className="flex flex-wrap gap-1">
												{tags.map((tag) => (
													<Badge
														key={tag}
														variant="secondary"
														className="gap-1"
													>
														{tag}
														<button
															type="button"
															onClick={() =>
																field.onChange(
																	tags.filter(
																		(t) =>
																			t !==
																			tag,
																	),
																)
															}
															className="hover:text-destructive"
														>
															<X className="size-3" />
														</button>
													</Badge>
												))}
											</div>
										)}
									</div>
								);
							}}
						/>
						<Controller
							name="APP_IMG"
							control={control}
							rules={{}}
							render={({ field }) => (
								<div className="flex flex-col gap-1.5">
									<Label htmlFor={imgId}>Image</Label>
									<Input
										id={imgId}
										type="file"
										accept="image/*"
										disabled={isLoading}
										onChange={(e) => {
											const value = (
												e.target as HTMLInputElement
											).files;
											if (value && value.length > 0) {
												field.onChange(value[0]);
											}
										}}
										data-testid="newAppModal-file-txt"
									/>
								</div>
							)}
						/>
						{canSetExternalMcp && (
							<Controller
								name="MCP_CONNECT"
								control={control}
								render={({ field }) => (
									<div className="flex items-center justify-between gap-3">
										<Label htmlFor={mcpConnectId}>
											Connect to an External MCP
										</Label>
										<Switch
											id={mcpConnectId}
											checked={field.value}
											disabled={isLoading}
											onCheckedChange={field.onChange}
											data-testid="newAppModal-mcp-switch"
										/>
									</div>
								)}
							/>
						)}
						{canSetExternalMcp && watchAll.MCP_CONNECT && (
							<>
								<Controller
									name="MCP_ENDPOINT"
									control={control}
									rules={{
										validate: (value, form) =>
											!form.MCP_CONNECT ||
											!!value.trim() ||
											"Enter the URL of the external MCP server.",
									}}
									render={({ field }) => (
										<div className="flex flex-col gap-1.5">
											<Label htmlFor={mcpEndpointId}>
												Server URL
											</Label>
											<Input
												id={mcpEndpointId}
												value={field.value}
												disabled={isLoading}
												placeholder="https://example.com/mcp"
												aria-invalid={
													!!errors.MCP_ENDPOINT
												}
												aria-describedby={
													errors.MCP_ENDPOINT
														? `${mcpEndpointId}-error`
														: undefined
												}
												onChange={(e) =>
													field.onChange(
														e.target.value,
													)
												}
												data-testid="newAppModal-mcp-endpoint"
											/>
											{errors.MCP_ENDPOINT && (
												<p
													id={`${mcpEndpointId}-error`}
													className="text-destructive text-xs"
												>
													{
														errors.MCP_ENDPOINT
															.message
													}
												</p>
											)}
										</div>
									)}
								/>
								<Controller
									name="MCP_AUTH_SCHEME"
									control={control}
									render={({ field }) => (
										<div className="flex flex-col gap-1.5">
											<Label htmlFor={mcpSchemeId}>
												Auth Scheme
											</Label>
											<Input
												id={mcpSchemeId}
												value={field.value}
												disabled={isLoading}
												placeholder="Bearer"
												onChange={(e) =>
													field.onChange(
														e.target.value,
													)
												}
												data-testid="newAppModal-mcp-auth-scheme"
											/>
											<p className="text-muted-foreground text-xs">
												Optional. Defaults to Bearer
												when a token is given.
											</p>
										</div>
									)}
								/>
								<Controller
									name="MCP_AUTH_TOKEN"
									control={control}
									render={({ field }) => (
										<div className="flex flex-col gap-1.5">
											<Label htmlFor={mcpTokenId}>
												Auth Token
											</Label>
											<Input
												id={mcpTokenId}
												type="password"
												value={field.value}
												disabled={isLoading}
												placeholder="Token sent on every request"
												onChange={(e) =>
													field.onChange(
														e.target.value,
													)
												}
												data-testid="newAppModal-mcp-auth-token"
											/>
											<p className="text-muted-foreground text-xs">
												Optional. Stored on the server
												and never returned to the
												browser.
											</p>
										</div>
									)}
								/>
							</>
						)}
					</div>
					<DialogFooter className="pt-2">
						<Button
							type="button"
							variant="ghost"
							disabled={isLoading}
							onClick={() => onClose()}
							data-testid="newAppModal-cancel-btn"
						>
							Cancel
						</Button>
						<Button
							type="submit"
							disabled={isLoading || !isFormValid}
							data-testid="newAppModal-create-btn"
						>
							Create
						</Button>
					</DialogFooter>
				</form>
				{isLoading && <Progress value={null} className="h-1" />}
			</DialogContent>
		</Dialog>
	);
};
