import { ChevronRight, UploadIcon } from "lucide-react";
import { useId, useState } from "react";
import { Link, useNavigate } from "react-router";
import { useTranslation } from "@semoss/i18n";
import { getResourceNameError } from "@semoss/sdk";
import { runPixel } from "@semoss/sdk/react";
import {
	CatalogNewInput,
	ImportActions,
	ImportField,
	ImportGrid,
	ImportGridItem,
	ImportHeader,
	ImportSection,
	ImportTagsField,
} from "@semoss/shared";
import {
	Breadcrumb,
	BreadcrumbItem,
	BreadcrumbLink,
	BreadcrumbList,
	BreadcrumbPage,
	BreadcrumbSeparator,
} from "@semoss/ui/breadcrumb";
import { Button } from "@semoss/ui/button";
import { Progress } from "@semoss/ui/progress";
import { Textarea } from "@semoss/ui/textarea";
import { toast } from "@semoss/ui/toast";
import { UploadProjectDialog } from "@/components/project";
import { NavbarHeader, NavbarLeft } from "@/components/shared";

/**
 * New Notebook: create a notebook from its name, description and tags, or
 * upload one, then open it in its editor.
 */
export const CreateNotebookPage = () => {
	const { t } = useTranslation();
	const navigate = useNavigate();
	const [isUploadOpen, setIsUploadOpen] = useState(false);
	const [isLoading, setIsLoading] = useState(false);
	const [hasTriedCreate, setHasTriedCreate] = useState(false);
	const [form, setForm] = useState<{
		name: string;
		description: string;
		tags: string[];
	}>({
		name: "",
		description: "",
		tags: [],
	});

	const nameId = useId();
	const descId = useId();
	const tagId = useId();

	const isValid = form.name.trim().length > 0;
	const nameError = hasTriedCreate ? getResourceNameError(form.name) : null;

	const navigateNotebook = (appId: string) => {
		if (!appId) {
			return;
		}

		navigate(`/notebook/${appId}/edit`);
	};

	const onSubmit = async () => {
		try {
			setIsLoading(true);

			const { errors, pixelReturn } = await runPixel<
				{
					project_id: string;
				}[]
			>(`CreateNotebook(catalogName=[${JSON.stringify(form.name)}]);`);

			if (errors.length > 0) throw new Error(errors.join(","));

			const appId = pixelReturn[0].output.project_id;
			if (!appId) throw new Error("Error creating notebook");

			const hasMeta = form.tags.length > 0 || !!form.description;
			if (hasMeta) {
				const { pixelReturn: metaReturn } = await runPixel(
					`SetProjectMetadata(project=["${appId}"], meta=[${JSON.stringify(
						{ tag: form.tags, description: form.description },
					)}])`,
				);

				const operationType = metaReturn[0].operationType[0];
				if (operationType.indexOf("ERROR") > -1) {
					toast.add({
						title: String(metaReturn[0].output),
						type: "error",
					});
					return;
				}
			}

			navigateNotebook(appId);
		} catch (e) {
			console.error(e);
			toast.add({
				title: (e as Error).message || "Error creating notebook",
				type: "error",
			});
		} finally {
			setIsLoading(false);
		}
	};

	return (
		<>
			<NavbarLeft>
				<NavbarHeader logo={null} />
				<Breadcrumb>
					<BreadcrumbList>
						<BreadcrumbItem>
							<BreadcrumbLink render={<Link to="../" />}>
								Notebook Catalog
							</BreadcrumbLink>
						</BreadcrumbItem>
						<BreadcrumbSeparator>
							<ChevronRight />
						</BreadcrumbSeparator>
						<BreadcrumbItem>
							<BreadcrumbPage>New</BreadcrumbPage>
						</BreadcrumbItem>
					</BreadcrumbList>
				</Breadcrumb>
			</NavbarLeft>
			<form
				className="flex flex-col gap-4"
				onSubmit={(e) => {
					e.preventDefault();
					if (!isValid || isLoading) return;
					setHasTriedCreate(true);
					if (getResourceNameError(form.name)) return;
					onSubmit();
				}}
				autoComplete="off"
			>
				<ImportHeader
					initials="NB"
					title={t("import.newNotebook")}
					description={t("import.newNotebookSubtitle")}
					action={
						<Button
							type="button"
							variant="outline"
							size="sm"
							onClick={() => setIsUploadOpen(true)}
						>
							<UploadIcon />
							{t("buttons.upload")}
						</Button>
					}
				/>
				<ImportSection
					title="Details"
					description="How this notebook appears in the catalog."
				>
					<ImportGrid>
						<ImportGridItem wide>
							<ImportField
								htmlFor={nameId}
								label="Name"
								required
								error={nameError}
							>
								<CatalogNewInput
									kind="project"
									placeholder="My Notebook"
									value={form.name}
									inputProps={{
										id: nameId,
										"aria-invalid":
											!!nameError || undefined,
										"aria-describedby": nameError
											? `${nameId}-error`
											: undefined,
									}}
									onChange={(name) =>
										setForm((prev) => ({
											...prev,
											name,
										}))
									}
								/>
							</ImportField>
						</ImportGridItem>
						<ImportGridItem wide>
							<ImportField htmlFor={descId} label="Description">
								<Textarea
									id={descId}
									placeholder="Describe what this notebook does..."
									rows={3}
									className="max-h-40"
									value={form.description}
									onChange={(e) =>
										setForm((prev) => ({
											...prev,
											description: e.target.value,
										}))
									}
								/>
							</ImportField>
						</ImportGridItem>
						<ImportGridItem wide>
							<ImportField htmlFor={tagId} label="Tags">
								<ImportTagsField
									id={tagId}
									placeholder="e.g., data-processing, ml (press Enter)"
									value={form.tags}
									onChange={(tags) =>
										setForm((prev) => ({ ...prev, tags }))
									}
									removeLabel={(tag) =>
										t("import.removeTag", { tag })
									}
								/>
							</ImportField>
						</ImportGridItem>
					</ImportGrid>
				</ImportSection>
				<ImportActions>
					<Button type="submit" disabled={!isValid || isLoading}>
						{t("buttons.create")}
					</Button>
				</ImportActions>
				{isLoading && <Progress value={null} className="h-1" />}
			</form>
			{isUploadOpen && (
				<UploadProjectDialog
					type="NOTEBOOK"
					open={isUploadOpen}
					handleClose={(appId) => {
						if (appId) {
							navigateNotebook(appId);
						}
						setIsUploadOpen(false);
					}}
				/>
			)}
		</>
	);
};
