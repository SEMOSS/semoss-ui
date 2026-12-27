import { ChevronRight, UploadIcon } from "lucide-react";
import { useId, useState } from "react";
import { Link } from "react-router";
import { useTranslation } from "@semoss/i18n";
import { getResourceNameError } from "@semoss/sdk";
import { useSessionInsight } from "@semoss/sdk/react";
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
import { MarkdownEditor } from "@/components/common/MarkdownEditor/markdown-editor";
import { UploadProjectDialog } from "@/components/project/upload-project-dialog";
import { NavbarHeader } from "@/components/shared/navbar-header";
import { NavbarLeft } from "@/components/shared/navbar-left";
import { useNavigate } from "@/hooks/useNavigate";

type CreateSkillForm = {
	name: string;
	description: string;
	tags: string[];
	agentDescription: string;
	skillContent: string;
};

/**
 * New Skill: create a skill from its name, instructions, tags and
 * description, or upload one, then open it in its editor.
 */
export const CreateSkillPage = () => {
	const { t } = useTranslation();
	const navigate = useNavigate();
	const { run: runPixel } = useSessionInsight();
	const [isUploadOpen, setIsUploadOpen] = useState(false);
	const [isLoading, setIsLoading] = useState(false);
	const [hasTriedCreate, setHasTriedCreate] = useState(false);
	const [form, setForm] = useState<CreateSkillForm>({
		name: "",
		description: "",
		tags: [],
		agentDescription: "",
		skillContent: "",
	});

	const nameId = useId();
	const descId = useId();
	const tagId = useId();
	const agentDescId = useId();
	const skillContentId = useId();

	const isValid =
		form.name.trim().length > 0 &&
		form.agentDescription.trim().length > 0 &&
		form.skillContent.trim().length > 0;
	const nameError = hasTriedCreate ? getResourceNameError(form.name) : null;

	const navigateSkill = (appId: string) => {
		if (!appId) return;
		navigate(`/skill/${appId}/edit`);
	};

	const onSubmit = async () => {
		try {
			setIsLoading(true);

			const { errors, pixelReturn } = await runPixel<
				{
					project_id: string;
				}[]
			>(
				`CreateSkill(skillContent=[${JSON.stringify(form.skillContent)}], catalogName=[${JSON.stringify(form.name)}], description=[${JSON.stringify(form.agentDescription)}]);`,
			);

			if (errors.length > 0) throw new Error(errors.join(","));

			const appId = pixelReturn[0].output.project_id;
			if (!appId) throw new Error("Error creating skill");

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

			navigateSkill(appId);
		} catch (e) {
			console.error(e);
			toast.add({
				title: (e as Error).message || "Error creating skill",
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
								Skill Catalog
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
					initials="SK"
					title={t("import.newSkill")}
					description={t("import.newSkillSubtitle")}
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
					description="How this skill appears in the catalog."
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
									placeholder="My Skill"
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
									placeholder="A short description shown in the catalog..."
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
									placeholder='Press "Enter" to add tag'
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
				<ImportSection
					title="Skill Definition"
					description="What agents see when deciding how to use this skill."
				>
					<ImportGrid>
						<ImportGridItem wide>
							<ImportField
								htmlFor={agentDescId}
								label="Use"
								required
							>
								<Textarea
									id={agentDescId}
									placeholder="What does this skill do and when should an agent use it?"
									rows={2}
									className="max-h-40"
									value={form.agentDescription}
									onChange={(e) =>
										setForm((prev) => ({
											...prev,
											agentDescription: e.target.value,
										}))
									}
								/>
							</ImportField>
						</ImportGridItem>
						<ImportGridItem wide>
							<ImportField
								htmlFor={skillContentId}
								label="Definition"
								required
							>
								<MarkdownEditor
									id={skillContentId}
									value={form.skillContent}
									className="h-[80vh]"
									onChange={(value) =>
										setForm((prev) => ({
											...prev,
											skillContent: value,
										}))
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
					type="SKILL"
					open={isUploadOpen}
					handleClose={(appId) => {
						if (appId) navigateSkill(appId);
						setIsUploadOpen(false);
					}}
				/>
			)}
		</>
	);
};
