import { observer } from "mobx-react-lite";
import { useEffect, useId, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { getResourceNameError } from "@semoss/sdk";
import { useSessionInsight } from "@semoss/sdk/react";
import { CatalogNewInput, type Engine, EngineSelect } from "@semoss/shared";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Field, FieldError, FieldGroup, FieldLabel } from "@semoss/ui/field";
import {
	Form,
	FormField,
	FormTextarea,
	useForm,
	z,
	zodResolver,
} from "@semoss/ui/form";
import { Input } from "@semoss/ui/input";
import { toast } from "@semoss/ui/toast";
import { FilePreviewGrid } from "@/components/common/file-preview-grid";
import { useRoot } from "@/hooks";
import type { MCPConfig } from "@/types";
import { throwOnPixelErrors } from "@/utility/pixel-errors";

interface NewKnowledgeFormBodyProps {
	/**
	 * Form id. An external submit button can target this form via
	 * `<button type="submit" form={formId}>` so the same body works inside
	 * a Dialog footer or inside a routed overlay view.
	 */
	formId: string;

	/** Fired after the knowledge store is created and embeddings have run. */
	onSuccess: (knowledge: MCPConfig) => void;

	/**
	 * Fired whenever the form's internal loading state changes. Parents use
	 * this to disable their close affordances and footer buttons while the
	 * pixel calls are in flight.
	 */
	onLoadingChange?: (loading: boolean) => void;
}

/**
 * Form fields + create flow for a new VECTOR knowledge store. Renders only the
 * field grid; chrome (title, footer buttons) is provided by the parent.
 */
export const NewKnowledgeFormBody = observer(
	({ formId, onSuccess, onLoadingChange }: NewKnowledgeFormBodyProps) => {
		const { run, upload } = useSessionInsight();
		const { root } = useRoot();
		const { t } = useTranslation([
			"knowledge",
			"validation",
			"notifications",
			"common",
		]);

		const showEmbeddingOptions =
			root.theme.featureFlags.allowEmbeddingOptions;
		const defaultEmbedderId = root.theme.knowledge.defaultEmbedderId ?? "";
		const runMCP = root.theme.featureFlags.enableKnowledgeMCP;

		const id = useId();
		const form = useForm({
			resolver: zodResolver(
				z.object({
					name: z
						.string()
						.trim()
						.min(1, t("validation:nameRequired"))
						// a new engine's name follows the backend's name rule
						.superRefine((name, ctx) => {
							const message = name
								? getResourceNameError(name)
								: null;
							if (message)
								ctx.addIssue({ code: "custom", message });
						}),
					description: z
						.string()
						.trim()
						.min(1, t("validation:descriptionRequired")),
				}),
			),
			defaultValues: { name: "", description: "" },
		});
		const isLoading = form.formState.isSubmitting;
		const [embeddingEngine, setEmbeddingEngine] = useState<Engine | null>(
			null,
		);
		const [files, setFiles] = useState<File[]>([]);

		useEffect(() => {
			onLoadingChange?.(isLoading);
		}, [isLoading, onLoadingChange]);

		const submitForm = async ({
			name,
			description,
		}: {
			name: string;
			description: string;
		}) => {
			form.clearErrors("root.server");
			let engineId: string;
			try {
				let embedderId = showEmbeddingOptions
					? embeddingEngine?.engine_id
					: defaultEmbedderId;
				if (!embedderId && !showEmbeddingOptions) {
					const res = await run<[Engine[]]>(
						`MyEngines(engineTypes=["MODEL"], metaFilters=[{"tag":"embeddings"}], limit=[1], offset=[0]);`,
					).then(throwOnPixelErrors);
					embedderId = res.pixelReturn[0].output[0]?.engine_id;
				}
				if (!embedderId) {
					form.setError("root.server", {
						message: t("validation:embeddingRequired"),
					});
					return;
				}

				if (files.length === 0) {
					form.setError("root.server", {
						message: t("validation:filesRequired"),
					});
					return;
				}

				const createVectorEngine = await run<
					[{ engine_id: string }]
				>(`CreateVectorDatabaseEngine(
				catalogName=["${name}"],
				conDetails=[{"VECTOR_TYPE": "FAISS", "EMBEDDER_ENGINE_ID": "${embedderId}","DESCRIPTION":"${description}","TAGS":""}]
			);`).then(throwOnPixelErrors);

				engineId = createVectorEngine.pixelReturn[0].output.engine_id;
				if (!engineId) {
					throw new Error(t("notifications:knowledge.createError"));
				}

				const uploaded = await upload(files);

				const filePaths = uploaded
					.map(({ fileLocation }) => `"${fileLocation}"`)
					.join(", ");

				await run<[{ engine_id: string }]>(
					`CreateEmbeddingsFromDocuments(
				engine=["${engineId}"],
				filePaths=[${filePaths}]
			);`,
				).then(throwOnPixelErrors);

				if (runMCP) {
					await run<[{ success: boolean }]>(
						`MakeEngineMCP("${engineId}");`,
					).then(throwOnPixelErrors);
				}
			} catch (e) {
				form.setError("root.server", {
					message:
						e instanceof Error
							? e.message
							: t("notifications:knowledge.createError"),
				});
				return;
			}
			toast.add({
				type: "success",
				title: t("notifications:knowledge.createSuccess", { name }),
			});
			onSuccess({ type: "VECTOR", id: engineId, name });
		};

		return (
			<Form
				form={form}
				id={formId}
				onSubmit={submitForm}
				noValidate
				aria-busy={isLoading}
			>
				{form.formState.errors.root?.server?.message && (
					<Alert variant="destructive">
						<AlertDescription>
							{form.formState.errors.root.server.message}
						</AlertDescription>
					</Alert>
				)}
				<FieldGroup>
					<FormField
						control={form.control}
						name="name"
						render={({ field, fieldState }) => (
							<Field data-invalid={!!fieldState.error}>
								<FieldLabel htmlFor={`${id}-name`}>
									{t("knowledge:form.nameLabel")}
								</FieldLabel>
								<CatalogNewInput
									kind="engine"
									value={field.value}
									checkValue={field.value.trim()}
									onChange={field.onChange}
									inputProps={{
										id: `${id}-name`,
										ref: field.ref,
										onBlur: field.onBlur,
										name: field.name,
										"aria-invalid": !!fieldState.error,
										"aria-describedby": fieldState.error
											? `${id}-name-error`
											: undefined,
									}}
									disabled={isLoading}
									required
								/>
								{fieldState.error?.message && (
									<FieldError id={`${id}-name-error`}>
										{fieldState.error.message}
									</FieldError>
								)}
							</Field>
						)}
					/>
					<FormTextarea
						name="description"
						label={t("knowledge:form.descriptionLabel")}
						placeholder={t("knowledge:form.descriptionPlaceholder")}
						disabled={isLoading}
						required
					/>
					{showEmbeddingOptions && (
						<Field>
							<FieldLabel htmlFor={`${id}-embedding`}>
								{t("knowledge:form.embeddingLabel")}
							</FieldLabel>
							<EngineSelect
								id={`${id}-embedding`}
								disabled={isLoading}
								name={
									embeddingEngine?.engine_display_name ||
									embeddingEngine?.engine_name ||
									""
								}
								value={embeddingEngine?.engine_id || ""}
								engineTypes={["MODEL"]}
								metaFilters={[{ tag: "embeddings" }]}
								onChange={(e) => setEmbeddingEngine(e)}
								popoverContentProps={{
									align: "start",
								}}
								showEngineId
							/>
						</Field>
					)}

					<Field>
						<FieldLabel htmlFor={`${id}-files`}>
							{t("knowledge:form.filesLabel")}
						</FieldLabel>
						<Input
							id={`${id}-files`}
							placeholder={t("common:placeholders.uploadFiles")}
							type="file"
							multiple
							accept=".pdf,.txt,.docx,.doc,.md"
							onChange={(e) => {
								const next = e.target.files;
								if (next) {
									setFiles(Array.from(next));
								}
							}}
							disabled={isLoading}
							required
						/>
						<FilePreviewGrid
							files={files}
							onRemoveFile={(index) => {
								if (!isLoading)
									setFiles((current) =>
										current.filter((_, i) => i !== index),
									);
							}}
						/>
					</Field>
				</FieldGroup>
			</Form>
		);
	},
);
