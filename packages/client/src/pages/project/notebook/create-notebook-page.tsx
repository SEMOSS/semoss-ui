import { ChevronRight, UploadIcon, X } from "lucide-react";
import { useId, useState } from "react";
import { Link, useNavigate } from "react-router";
import { getResourceNameError } from "@semoss/sdk";
import { runPixel } from "@semoss/sdk/react";
import { Badge } from "@semoss/ui/badge";
import {
	Breadcrumb,
	BreadcrumbItem,
	BreadcrumbLink,
	BreadcrumbList,
	BreadcrumbPage,
	BreadcrumbSeparator,
} from "@semoss/ui/breadcrumb";
import { Button } from "@semoss/ui/button";
import { Field, FieldError, FieldLabel } from "@semoss/ui/field";
import { Input } from "@semoss/ui/input";
import { Progress } from "@semoss/ui/progress";
import { Separator } from "@semoss/ui/separator";
import { Textarea } from "@semoss/ui/textarea";
import { toast } from "@semoss/ui/toast";
import { H4, Muted, P } from "@semoss/ui/typography";
import { UploadProjectDialog } from "@/components/project";
import { NavbarHeader, NavbarLeft } from "@/components/shared";

export const CreateNotebookPage = () => {
	const navigate = useNavigate();
	const [isUploadOpen, setIsUploadOpen] = useState(false);
	const [isLoading, setIsLoading] = useState(false);
	const [hasTriedCreate, setHasTriedCreate] = useState(false);
	const [tagInput, setTagInput] = useState("");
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
			<div className="flex flex-col gap-1">
				<div className="flex flex-row items-center justify-between gap-2">
					<H4>New Notebook</H4>
					<Button
						variant="outline"
						onClick={() => setIsUploadOpen(true)}
					>
						<UploadIcon />
						Upload
					</Button>
				</div>
				<P className="text-muted-foreground mb-3">
					Create and manage notebooks to build reusable data
					processing and analysis workflows. This page helps you
					define, organize, and publish notebooks that agents can
					leverage to perform complex computations and data tasks.
				</P>
				<form
					className="my-4 w-full"
					onSubmit={(e) => {
						e.preventDefault();
						if (!isValid || isLoading) return;
						setHasTriedCreate(true);
						if (getResourceNameError(form.name)) return;
						onSubmit();
					}}
					autoComplete="off"
				>
					<div className="mb-4 flex flex-col gap-4">
						<div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-4">
							<div className="flex flex-1 flex-col gap-1">
								<H4 className="text-base font-semibold tracking-tight">
									Details
								</H4>
								<Muted className="text-muted-foreground text-sm leading-6">
									How this notebook appears in the catalog
								</Muted>
							</div>
							<div className="flex flex-2 flex-col gap-3">
								<Field data-invalid={!!nameError || undefined}>
									<FieldLabel htmlFor={nameId}>
										Name{" "}
										<span className="text-destructive">
											*
										</span>
									</FieldLabel>
									<Input
										id={nameId}
										placeholder="My Notebook"
										value={form.name}
										aria-invalid={!!nameError || undefined}
										aria-describedby={
											nameError
												? `${nameId}-error`
												: undefined
										}
										onChange={(e) =>
											setForm((prev) => ({
												...prev,
												name: e.target.value,
											}))
										}
									/>
									{nameError ? (
										<FieldError id={`${nameId}-error`}>
											{nameError}
										</FieldError>
									) : null}
								</Field>
								<Field>
									<FieldLabel htmlFor={descId}>
										Description
									</FieldLabel>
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
								</Field>
								<Field>
									<FieldLabel htmlFor={tagId}>
										Tags
									</FieldLabel>
									<Input
										id={tagId}
										placeholder="e.g., data-processing, ml (press Enter)"
										value={tagInput}
										onChange={(e) =>
											setTagInput(e.target.value)
										}
										onKeyDown={(e) => {
											if (e.key === "Enter") {
												e.preventDefault();
												const trimmed = tagInput.trim();
												if (
													trimmed &&
													!form.tags.includes(trimmed)
												) {
													setForm((prev) => ({
														...prev,
														tags: [
															...prev.tags,
															trimmed,
														],
													}));
												}
												setTagInput("");
											}
										}}
									/>
									{form.tags.length > 0 && (
										<div className="flex flex-wrap gap-1">
											{form.tags.map((tag) => (
												<Badge
													key={tag}
													variant="secondary"
													className="gap-1"
												>
													{tag}
													<button
														type="button"
														onClick={() =>
															setForm((prev) => ({
																...prev,
																tags: prev.tags.filter(
																	(t) =>
																		t !==
																		tag,
																),
															}))
														}
														className="hover:text-destructive"
													>
														<X className="size-3" />
													</button>
												</Badge>
											))}
										</div>
									)}
								</Field>
							</div>
						</div>
						<Separator />
					</div>
					<div className="flex justify-end">
						<Button
							type="submit"
							disabled={!isValid || isLoading}
							className="w-full sm:w-auto"
						>
							Create
						</Button>
					</div>
					{isLoading && <Progress value={null} className="h-1" />}
				</form>
			</div>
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
