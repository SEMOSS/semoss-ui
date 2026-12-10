import { Copy, Play, Plus, RefreshCw, Trash2 } from "lucide-react";
import { type FormEvent, type ReactElement, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@semoss/ui/alert";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@semoss/ui/field";
import { Input } from "@semoss/ui/input";
import {
	Select,
	SelectContent,
	SelectGroup,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@semoss/ui/select";
import { Separator } from "@semoss/ui/separator";
import { Skeleton } from "@semoss/ui/skeleton";
import { Spinner } from "@semoss/ui/spinner";
import {
	Table,
	TableBody,
	TableCaption,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@semoss/ui/table";
import { toast } from "@semoss/ui/toast";
import { InlineCode, Muted, P } from "@semoss/ui/typography";
import { getErrorMessage } from "@semoss/utility/error";
import {
	createRunaiTemplate,
	deleteRunaiTemplate,
	type RunaiInferenceTemplate,
	type RunaiProject,
} from "@/api/runai-serving";
import {
	type RunaiCliImportFeedback,
	RunaiCliImportPanel,
} from "./runai-cli-import-panel";
import type { ParsedRunaiCliCommand } from "./runai-inference-cli";
import {
	buildRunaiInferenceSpec,
	createDefaultRunaiSpecForm,
	parseRunaiInferenceSpec,
	type RunaiSpecFormState,
} from "./runai-inference-spec";
import { RunaiInferenceSpecEditor } from "./runai-inference-spec-editor";
import { formatGpuCount } from "./runai-serving-labels";

/** Props for {@link RunaiTemplatesTable}. */
export interface RunaiTemplatesTableProps {
	templates: RunaiInferenceTemplate[] | null;
	error: string | null;
	isLoading: boolean;
	projects: readonly RunaiProject[];
	defaultProjectId?: string;
	defaultClusterId?: string;
	onRefresh: () => void;
	onDeploy: (templateId: string) => void;
}

/** The Run:ai templates table. */
export function RunaiTemplatesTable({
	templates,
	error,
	isLoading,
	projects,
	defaultProjectId,
	defaultClusterId,
	onRefresh,
	onDeploy,
}: RunaiTemplatesTableProps): ReactElement {
	const [createOpen, setCreateOpen] = useState(false);
	const [deleting, setDeleting] = useState<RunaiInferenceTemplate | null>(
		null,
	);
	const [isDeleting, setIsDeleting] = useState(false);
	const [deleteError, setDeleteError] = useState<string | null>(null);

	const confirmDelete = async (): Promise<void> => {
		if (!deleting) return;
		setIsDeleting(true);
		setDeleteError(null);
		try {
			await deleteRunaiTemplate(deleting.templateId);
			toast.add({
				type: "success",
				title: `Deleted template ${deleting.name}.`,
			});
			setDeleting(null);
			onRefresh();
		} catch (cause: unknown) {
			setDeleteError(
				getErrorMessage(
					cause,
					`Could not delete template ${deleting.name}.`,
				),
			);
		} finally {
			setIsDeleting(false);
		}
	};

	return (
		<div className="flex flex-col gap-4">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<Muted className="max-w-prose text-sm">
					Reusable Run:ai inference templates act as your approved
					model catalog. Deploy from a template with one click and
					override GPU count or replicas as needed.
				</Muted>
				<Button
					size="sm"
					variant="outline"
					onClick={() => setCreateOpen(true)}
				>
					<Plus className="size-4" aria-hidden />
					New Template
				</Button>
			</div>

			{isLoading ? (
				<div className="flex flex-col gap-2">
					<Skeleton className="h-12 w-full" />
					<Skeleton className="h-12 w-full" />
				</div>
			) : error && !templates ? (
				<Alert variant="destructive">
					<AlertTitle>
						Run:ai inference templates could not be read
					</AlertTitle>
					<AlertDescription className="flex flex-col items-start gap-2 break-words">
						{error}
						<Button size="sm" variant="outline" onClick={onRefresh}>
							<RefreshCw className="size-4" aria-hidden />
							Try Again
						</Button>
					</AlertDescription>
				</Alert>
			) : !templates || templates.length === 0 ? (
				<div className="flex flex-col items-start gap-2 rounded-lg border border-dashed p-6">
					<P className="font-medium">No inference templates yet</P>
					<Muted className="text-sm">
						Save reusable vLLM, TGI, or NIM inference templates in
						Run:ai to deploy models consistently without re-entering
						container flags.
					</Muted>
					<Button
						size="sm"
						variant="outline"
						onClick={() => setCreateOpen(true)}
					>
						<Plus className="size-4" aria-hidden />
						Create Template
					</Button>
				</div>
			) : (
				<Table>
					<TableCaption className="sr-only">
						NVIDIA Run:ai inference templates
					</TableCaption>
					<TableHeader>
						<TableRow>
							<TableHead>Template</TableHead>
							<TableHead>Image</TableHead>
							<TableHead>GPUs</TableHead>
							<TableHead>Scope</TableHead>
							<TableHead className="text-right">
								Actions
							</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{templates.map((tpl) => (
							<TableRow
								key={tpl.templateId}
								className="align-top"
							>
								<TableCell className="max-w-64 whitespace-normal">
									<div className="flex flex-col gap-0.5">
										<span className="font-medium">
											{tpl.name}
										</span>
										{tpl.description ? (
											<Muted className="text-xs">
												{tpl.description}
											</Muted>
										) : null}
									</div>
								</TableCell>
								<TableCell className="max-w-72 whitespace-normal">
									{tpl.image ? (
										<InlineCode className="text-xs break-all">
											{tpl.image}
										</InlineCode>
									) : (
										<Muted className="text-xs">—</Muted>
									)}
								</TableCell>
								<TableCell className="tabular-nums">
									{tpl.requestedGpus !== null
										? `${formatGpuCount(tpl.requestedGpus)} GPU`
										: "—"}
								</TableCell>
								<TableCell>
									<Badge
										variant="secondary"
										className="capitalize"
									>
										{tpl.scope ?? "project"}
									</Badge>
								</TableCell>
								<TableCell>
									<div className="flex items-center justify-end gap-1">
										<Button
											size="sm"
											variant="outline"
											onClick={() =>
												onDeploy(tpl.templateId)
											}
										>
											<Play
												className="size-4"
												aria-hidden
											/>
											Deploy
										</Button>
										<Button
											size="icon-sm"
											variant="ghost"
											aria-label={`Delete template ${tpl.name}`}
											onClick={() => {
												setDeleteError(null);
												setDeleting(tpl);
											}}
										>
											<Trash2
												className="size-4"
												aria-hidden
											/>
										</Button>
									</div>
								</TableCell>
							</TableRow>
						))}
					</TableBody>
				</Table>
			)}

			<CreateRunaiTemplateDialog
				key={createOpen ? "create-tpl-open" : "create-tpl-closed"}
				open={createOpen}
				projects={projects}
				defaultProjectId={defaultProjectId}
				defaultClusterId={defaultClusterId}
				onClose={() => setCreateOpen(false)}
				onCreated={() => {
					setCreateOpen(false);
					onRefresh();
				}}
			/>

			<Dialog
				open={deleting !== null}
				onOpenChange={(next) => {
					if (!next && !isDeleting) setDeleting(null);
				}}
			>
				<DialogContent className="sm:max-w-md">
					<DialogHeader>
						<DialogTitle>
							Delete template {deleting?.name}?
						</DialogTitle>
						<DialogDescription>
							Existing workloads deployed from this template keep
							running, but it will no longer appear in the Run:ai
							template catalog.
						</DialogDescription>
					</DialogHeader>
					{deleteError ? (
						<Alert variant="destructive">
							<AlertDescription>{deleteError}</AlertDescription>
						</Alert>
					) : null}
					<DialogFooter>
						<Button
							type="button"
							variant="outline"
							onClick={() => setDeleting(null)}
							disabled={isDeleting}
						>
							Cancel
						</Button>
						<Button
							type="button"
							variant="destructive"
							onClick={confirmDelete}
							disabled={isDeleting}
						>
							{isDeleting ? <Spinner className="size-4" /> : null}
							Delete Template
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</div>
	);
}

/** Props for {@link CreateRunaiTemplateDialog}. */
export interface CreateRunaiTemplateDialogProps {
	open: boolean;
	projects: readonly RunaiProject[];
	defaultProjectId?: string;
	defaultClusterId?: string;
	initialName?: string;
	initialDescription?: string;
	initialSpec?: Record<string, unknown> | null;
	sourceWorkloadName?: string | null;
	onClose: () => void;
	onCreated: () => void;
}

/** The create Run:ai template dialog. */
export function CreateRunaiTemplateDialog({
	open,
	projects,
	defaultProjectId,
	defaultClusterId,
	initialName,
	initialDescription,
	initialSpec,
	sourceWorkloadName,
	onClose,
	onCreated,
}: CreateRunaiTemplateDialogProps): ReactElement {
	const [name, setName] = useState(initialName ?? "");
	const [description, setDescription] = useState(initialDescription ?? "");
	const [scope, setScope] = useState(
		defaultProjectId || projects.length > 0 ? "project" : "tenant",
	);
	const [projectId, setProjectId] = useState(
		defaultProjectId ?? projects[0]?.projectId ?? "",
	);
	const [specForm, setSpecForm] = useState<RunaiSpecFormState>(() =>
		initialSpec
			? parseRunaiInferenceSpec(initialSpec)
			: createDefaultRunaiSpecForm(),
	);
	const [specEditorKey, setSpecEditorKey] = useState(0);
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const handleCliImport = (
		parsed: ParsedRunaiCliCommand,
	): RunaiCliImportFeedback => {
		const warnings = [...parsed.warnings];
		if (parsed.name && !name.trim()) {
			setName(`${parsed.name}-template`);
		}
		if (parsed.project) {
			const match = projects.find(
				(p) =>
					p.projectId === parsed.project ||
					p.name.toLowerCase() === parsed.project?.toLowerCase(),
			);
			if (match) {
				setScope("project");
				setProjectId(match.projectId);
			} else if (projects.length > 0) {
				warnings.push(
					`Project "${parsed.project}" was not found in the dropdown; verify the template scope and project.`,
				);
			}
		}
		setSpecForm(parsed.specForm);
		setSpecEditorKey((k) => k + 1);
		setError(null);
		return {
			title: parsed.name
				? `Imported spec for "${parsed.name}" from runai CLI.`
				: "Imported spec from runai CLI.",
			summary: parsed.summary,
			warnings,
		};
	};

	const handleSubmit = async (event: FormEvent): Promise<void> => {
		event.preventDefault();
		if (!name.trim()) {
			setError("Enter a template name.");
			return;
		}
		const built = buildRunaiInferenceSpec(specForm, { requireImage: true });
		if (!built.ok || !built.spec) {
			setError(built.error ?? "Invalid Run:ai inference spec.");
			return;
		}

		setIsSubmitting(true);
		setError(null);
		try {
			await createRunaiTemplate({
				name: name.trim(),
				description: description.trim() || undefined,
				scope,
				projectId:
					scope === "project" ? projectId || undefined : undefined,
				clusterId: defaultClusterId || undefined,
				spec: built.spec,
			});
			toast.add({
				type: "success",
				title: `Created inference template ${name.trim()}.`,
			});
			onCreated();
		} catch (cause: unknown) {
			setError(
				getErrorMessage(cause, "Could not create Run:ai template."),
			);
		} finally {
			setIsSubmitting(false);
		}
	};

	return (
		<Dialog
			open={open}
			onOpenChange={(next) => {
				if (!next && !isSubmitting) onClose();
			}}
		>
			<DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
				<DialogHeader>
					<DialogTitle>New Run:ai Inference Template</DialogTitle>
					<DialogDescription>
						Save a reusable serving container, model parameters,
						compute sizing, storage mounts, and environment
						variables in Run:ai.
					</DialogDescription>
				</DialogHeader>

				{sourceWorkloadName ? (
					<Alert>
						<Copy aria-hidden />
						<AlertDescription>
							Pre-filled from running workload{" "}
							<span className="font-medium">
								{sourceWorkloadName}
							</span>
							. Review the template name, scope, and spec before
							saving.
						</AlertDescription>
					</Alert>
				) : null}

				<RunaiCliImportPanel onImport={handleCliImport} />

				<form onSubmit={handleSubmit} className="flex flex-col gap-5">
					<FieldGroup>
						<div className="grid gap-3 sm:grid-cols-2">
							<Field>
								<FieldLabel htmlFor="runai-tpl-name">
									Template name
								</FieldLabel>
								<Input
									id="runai-tpl-name"
									value={name}
									onChange={(e) => setName(e.target.value)}
									placeholder="vllm-llama-3-8b"
								/>
							</Field>
							<Field>
								<FieldLabel htmlFor="runai-tpl-desc">
									Description (optional)
								</FieldLabel>
								<Input
									id="runai-tpl-desc"
									value={description}
									onChange={(e) =>
										setDescription(e.target.value)
									}
									placeholder="4-GPU vLLM serving template"
								/>
							</Field>
						</div>

						<div className="grid gap-3 sm:grid-cols-2">
							<Field>
								<FieldLabel htmlFor="runai-tpl-scope">
									Scope
								</FieldLabel>
								<Select
									value={scope}
									onValueChange={setScope}
									items={[
										{ value: "project", label: "Project" },
										{ value: "tenant", label: "Tenant" },
									]}
								>
									<SelectTrigger id="runai-tpl-scope">
										<SelectValue />
									</SelectTrigger>
									<SelectContent>
										<SelectGroup>
											<SelectItem value="project">
												Project
											</SelectItem>
											<SelectItem value="tenant">
												Tenant
											</SelectItem>
										</SelectGroup>
									</SelectContent>
								</Select>
							</Field>

							{scope === "project" && projects.length > 0 ? (
								<Field>
									<FieldLabel htmlFor="runai-tpl-project">
										Project
									</FieldLabel>
									<Select
										value={projectId}
										onValueChange={setProjectId}
										items={projects.map((p) => ({
											value: p.projectId,
											label: p.name,
										}))}
									>
										<SelectTrigger id="runai-tpl-project">
											<SelectValue />
										</SelectTrigger>
										<SelectContent>
											<SelectGroup>
												{projects.map((p) => (
													<SelectItem
														key={p.projectId}
														value={p.projectId}
													>
														{p.name}
													</SelectItem>
												))}
											</SelectGroup>
										</SelectContent>
									</Select>
								</Field>
							) : null}
						</div>
					</FieldGroup>

					<Separator />

					<RunaiInferenceSpecEditor
						key={`tpl-spec-editor-${specEditorKey}`}
						value={specForm}
						onChange={setSpecForm}
						context="template"
					/>

					{error ? (
						<Alert variant="destructive">
							<AlertDescription className="break-words">
								{error}
							</AlertDescription>
						</Alert>
					) : null}

					<DialogFooter>
						<Button
							type="button"
							variant="outline"
							onClick={onClose}
							disabled={isSubmitting}
						>
							Cancel
						</Button>
						<Button type="submit" disabled={isSubmitting}>
							{isSubmitting ? (
								<Spinner className="size-4" />
							) : null}
							Create Template
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}
