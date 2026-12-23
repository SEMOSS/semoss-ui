import { ChevronRight } from "lucide-react";
import { useId, useState } from "react";
import { Link, Navigate } from "react-router";
import { useTranslation } from "@semoss/i18n";
import { getResourceNameError } from "@semoss/sdk";
import { useSession, useSessionInsight } from "@semoss/sdk/react";
import {
	CatalogNewInput,
	ImportActions,
	ImportField,
	ImportGrid,
	ImportGridItem,
	ImportHeader,
	ImportSection,
	ImportTagsField,
	type Project,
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
import { FileDropzone } from "@semoss/ui/file-dropzone";
import { Progress } from "@semoss/ui/progress";
import { Textarea } from "@semoss/ui/textarea";
import { toast } from "@semoss/ui/toast";
import { getErrorMessage } from "@semoss/utility/error";
import { uploadImage } from "@/api/projects";
import { NavbarHeader } from "@/components/shared/navbar-header";
import { NavbarLeft } from "@/components/shared/navbar-left";
import { useNavigate } from "@/hooks/useNavigate";

/** Image types the project image upload takes. */
const IMAGE_EXTENSIONS = [".png", ".jpg", ".jpeg", ".gif", ".svg", ".webp"];

/**
 * New Automation: name the automation, with an optional description, tags and
 * image, then open it in its editor. Users who cannot add projects go home.
 * The form is inline, like the other create pages; every automation is also
 * tagged AUTOMATION so the catalog can find it.
 */
export const CreateAutomationPage = () => {
	const { t } = useTranslation();
	const navigate = useNavigate();
	const canPerform = useSession((state) => state.canPerform);
	const { run: runPixel, insightId } = useSessionInsight();
	const [isLoading, setIsLoading] = useState(false);
	const [hasTriedCreate, setHasTriedCreate] = useState(false);
	const [name, setName] = useState("");
	const [description, setDescription] = useState("");
	const [tags, setTags] = useState<string[]>([]);
	const [image, setImage] = useState<File | null>(null);

	const nameId = useId();
	const descId = useId();
	const tagId = useId();
	const imageId = useId();

	const isValid = name.trim().length > 0;
	const nameError = hasTriedCreate ? getResourceNameError(name) : null;

	if (!canPerform("PROJECT", "add")) {
		return <Navigate to="/" replace />;
	}

	const onSubmit = async () => {
		try {
			setIsLoading(true);
			const { errors, pixelReturn } = await runPixel<[Project]>(
				`CreateAutomation(catalogName=${JSON.stringify([name])});`,
			);
			if (errors.length > 0) throw new Error(errors.join(","));

			const appId = pixelReturn[0].output.project_id;
			if (!appId) throw new Error("Error creating automation");

			if (image) await uploadImage([image], appId, insightId);

			const allTags = Array.from(new Set([...tags, "AUTOMATION"]));
			const { pixelReturn: metaReturn } = await runPixel(
				`SetProjectMetadata(project=[${JSON.stringify(appId)}], meta=[${JSON.stringify(
					{ tag: allTags, description },
				)}])`,
			);
			if (metaReturn[0].operationType[0].indexOf("ERROR") > -1) {
				toast.add({
					type: "error",
					title: String(metaReturn[0].output),
				});
				return;
			}

			navigate(`/automation/${appId}/edit`);
		} catch (e) {
			toast.add({ type: "error", title: getErrorMessage(e) });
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
							<BreadcrumbLink render={<Link to="/automation" />}>
								Automation Catalog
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
					if (getResourceNameError(name)) return;
					onSubmit();
				}}
				autoComplete="off"
			>
				<ImportHeader
					initials="AU"
					title={t("import.newAutomation")}
					description={t("import.newAutomationSubtitle")}
				/>
				<ImportSection
					title="Details"
					description="How this automation appears in the catalog."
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
									placeholder="My Automation"
									value={name}
									disabled={isLoading}
									onChange={setName}
									inputProps={{
										id: nameId,
										"aria-invalid":
											!!nameError || undefined,
										"aria-describedby": nameError
											? `${nameId}-error`
											: undefined,
									}}
								/>
							</ImportField>
						</ImportGridItem>
						<ImportGridItem wide>
							<ImportField htmlFor={descId} label="Description">
								<Textarea
									id={descId}
									placeholder="Describe what this automation does..."
									rows={3}
									className="max-h-40"
									value={description}
									disabled={isLoading}
									onChange={(e) =>
										setDescription(e.target.value)
									}
								/>
							</ImportField>
						</ImportGridItem>
						<ImportGridItem wide>
							<ImportField htmlFor={tagId} label="Tags">
								<ImportTagsField
									id={tagId}
									placeholder='Press "Enter" to add tag'
									value={tags}
									onChange={setTags}
									disabled={isLoading}
									removeLabel={(tag) =>
										t("import.removeTag", { tag })
									}
								/>
							</ImportField>
						</ImportGridItem>
						<ImportGridItem wide>
							<ImportField
								htmlFor={imageId}
								label={t("import.image")}
							>
								<FileDropzone
									id={imageId}
									value={image}
									onChange={(value) =>
										setImage(
											Array.isArray(value)
												? (value[0] ?? null)
												: value,
										)
									}
									extensions={IMAGE_EXTENSIONS}
									disabled={isLoading}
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
		</>
	);
};
