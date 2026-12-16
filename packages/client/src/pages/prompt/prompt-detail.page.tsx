import {
	ChevronRight,
	Copy,
	CopyPlus,
	Info,
	Pencil,
	Trash2,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import { useSessionInsight } from "@semoss/sdk/react";
import { useIsCurrentLogin } from "@semoss/shared";
import { Alert, AlertDescription } from "@semoss/ui/alert";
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
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "@semoss/ui/collapsible";
import { Markdown } from "@semoss/ui/markdown";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@semoss/ui/select";
import { Spinner } from "@semoss/ui/spinner";
import { Textarea } from "@semoss/ui/textarea";
import { toast } from "@semoss/ui/toast";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { P } from "@semoss/ui/typography";
import { getErrorMessage } from "@semoss/utility/error";
import { buildInitials, hashString } from "@semoss/utility/text";
import { NavbarHeader } from "@/components/shared/navbar-header";
import { NavbarLeft } from "@/components/shared/navbar-left";
import { useNavigate } from "@/hooks/useNavigate";
import type { Prompt } from "../../components/prompt/prompt.types";
import { PromptDeleteModal } from "../../components/prompt/prompt-delete-modal";
import { PromptModal } from "./prompt-modal";

const generateGradient = (name: string): string => {
	const base = hashString(name) % 360;
	return `hsl(${base}, 22%, 72%)`;
};

const generateInitialsColor = (name: string): string => {
	const base = hashString(name) % 360;
	return `hsl(${base}, 28%, 28%)`;
};

/**
 * Format a date string to a human-readable "X days/months ago" string
 */
const formatTimeAgo = (dateString: string) => {
	if (!dateString) return "";
	const date = new Date(dateString);
	const now = new Date();
	const diffMs = now.getTime() - date.getTime();
	const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
	if (diffDays < 1) return "today";
	if (diffDays === 1) return "1 day ago";
	if (diffDays < 30) return `${diffDays} days ago`;
	const diffMonths = Math.floor(diffDays / 30);
	if (diffMonths === 1) return "a month ago";
	if (diffMonths < 12) return `${diffMonths} months ago`;
	const diffYears = Math.floor(diffDays / 365);
	if (diffYears === 1) return "a year ago";
	return `${diffYears} years ago`;
};

interface LlmModelOption {
	id: string;
	label: string;
}

const normalizeModelOption = (value: unknown): LlmModelOption | null => {
	if (!value || typeof value !== "object") {
		return null;
	}

	const candidate = value as Record<string, unknown>;
	const id =
		typeof candidate.engine_id === "string" ? candidate.engine_id : "";
	const label =
		(typeof candidate.engine_display_name === "string" &&
			candidate.engine_display_name) ||
		(typeof candidate.engine_name === "string" && candidate.engine_name) ||
		id;

	if (!id) {
		return null;
	}

	return { id, label };
};

/**
 * A prompt's page: its versions, a tester that runs it against an LLM, and, for
 * its owner, editing, saving the tested context as a new version, making a
 * version active and deleting it. Anyone can duplicate it.
 */
export const PromptDetailPage = () => {
	const { promptId } = useParams<{ promptId: string }>();
	// the user owns the prompt when one of the session's logins saved it
	const isCurrentLogin = useIsCurrentLogin();
	const { run: runPixel } = useSessionInsight();
	const navigate = useNavigate();

	const [versions, setVersions] = useState<Prompt[]>([]);
	const [selectedVersionIndex, setSelectedVersionIndex] = useState(0);
	const [showVersions, setShowVersions] = useState(true);
	const [isEditModalOpen, setIsEditModalOpen] = useState(false);
	const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
	const [isDuplicateModalOpen, setIsDuplicateModalOpen] = useState(false);
	const [isSettingActive, setIsSettingActive] = useState(false);
	const [isTesterOpen, setIsTesterOpen] = useState(false);
	const [modelOptions, setModelOptions] = useState<LlmModelOption[]>([]);
	const [selectedModelId, setSelectedModelId] = useState("");
	const [testerInput, setTesterInput] = useState("");
	const [testerOutput, setTesterOutput] = useState("");
	const [testerError, setTesterError] = useState("");
	const [modelLoadError, setModelLoadError] = useState("");
	const [isTesterRunning, setIsTesterRunning] = useState(false);
	const [isTesterSaving, setIsTesterSaving] = useState(false);

	const currentVersion = versions[selectedVersionIndex] ?? null;
	const latestVersion = versions[0] ?? null;

	const isOwner = useMemo(() => {
		if (!latestVersion) return false;
		return isCurrentLogin(
			latestVersion.created_by_type,
			latestVersion.created_by,
		);
	}, [latestVersion, isCurrentLogin]);

	const loadPrompt = () => {
		if (!promptId) return;
		runPixel(`GetPromptWithVersions(promptId='${promptId}')`).then(
			(response) => {
				const output = response.pixelReturn[0].output as Prompt[];
				if (output && output.length > 0) {
					setVersions(output);
					setSelectedVersionIndex(0);
				}
			},
		);
	};

	// biome-ignore lint/correctness/useExhaustiveDependencies: intentional — reruns on promptId change only
	useEffect(() => {
		loadPrompt();
	}, [promptId]);

	useEffect(() => {
		setTesterInput(currentVersion?.context || "");
		setTesterOutput("");
		setTesterError("");
	}, [currentVersion?.context]);

	useEffect(() => {
		let isMounted = true;
		const pixel =
			'META | MyEngines(metaKeys=[], metaFilters=[{"tag":"text-generation"}], engineTypes=["MODEL"]);';

		runPixel(pixel)
			.then((response) => {
				if (!isMounted) return;

				const { output, operationType } = response.pixelReturn[0];
				if (operationType.indexOf("ERROR") > -1) {
					setModelLoadError("Failed to load LLM models.");
					setModelOptions([]);
					return;
				}

				const models = (Array.isArray(output) ? output : [])
					.map((item) => normalizeModelOption(item))
					.filter((item): item is LlmModelOption => item !== null)
					.filter(
						(model, index, all) =>
							all.findIndex((entry) => entry.id === model.id) ===
							index,
					);

				setModelOptions(models);
				setModelLoadError(
					models.length === 0
						? "No text-generation models are available."
						: "",
				);
				setSelectedModelId((current) => current || models[0]?.id || "");
			})
			.catch(() => {
				if (!isMounted) return;
				setModelLoadError("Failed to load LLM models.");
				setModelOptions([]);
			});

		return () => {
			isMounted = false;
		};
	}, [runPixel]);

	const selectVersion = (index: number) => {
		setSelectedVersionIndex(index);
	};

	const handleSetAsActive = () => {
		if (!currentVersion || !promptId) return;
		setIsSettingActive(true);
		const promptMap = {
			context: currentVersion.context || "",
			title: currentVersion.title || "",
			intent: currentVersion.intent || "",
			tags: currentVersion.tags || [],
			id: promptId,
		};
		const stringified = `UpdatePrompt ( map = [${JSON.stringify(promptMap)} ])`;
		runPixel(stringified)
			.then(() => {
				loadPrompt();
			})
			.finally(() => {
				setIsSettingActive(false);
			});
	};

	const handleRunTester = async () => {
		if (!selectedModelId) {
			setTesterError("Select an LLM model before running the test.");
			return;
		}

		const promptInput = testerInput.trim();

		if (!promptInput) {
			setTesterError("This prompt has no content to test.");
			return;
		}

		setIsTesterRunning(true);
		setTesterError("");
		setTesterOutput("");

		try {
			const pixel = `LLM(engine="${selectedModelId}", command=["<encode>${promptInput}</encode>"])`;
			const response = await runPixel(pixel);
			const { output, operationType } = response.pixelReturn[0];

			if (operationType.indexOf("ERROR") > -1) {
				const errorMessage =
					typeof output === "object" &&
					output !== null &&
					"response" in output &&
					typeof output.response === "string"
						? output.response
						: "Failed to run prompt test.";
				throw new Error(errorMessage);
			}

			const result =
				typeof output === "object" &&
				output !== null &&
				"response" in output &&
				typeof output.response === "string"
					? output.response
					: typeof output === "string"
						? output
						: JSON.stringify(output, null, 2);

			setTesterOutput(result || "No response received.");
		} catch (error) {
			setTesterError(
				getErrorMessage(error, "Failed to run prompt test."),
			);
		} finally {
			setIsTesterRunning(false);
		}
	};

	const handleSaveTesterContext = async () => {
		if (!isOwner || !promptId || !currentVersion) return;

		setIsTesterSaving(true);
		setTesterError("");

		const promptMap = {
			context: testerInput,
			title: currentVersion.title || "",
			intent: currentVersion.intent || "",
			tags: currentVersion.tags || [],
			global: currentVersion.global ?? true,
			id: promptId,
		};

		const stringified = `UpdatePrompt ( map = [${JSON.stringify(promptMap)} ])`;

		try {
			const response = await runPixel(stringified);
			const { operationType, output } = response.pixelReturn[0];

			if (operationType.indexOf("ERROR") > -1) {
				const errorMessage =
					typeof output === "object" &&
					output !== null &&
					"response" in output &&
					typeof output.response === "string"
						? output.response
						: "Failed to save prompt context.";
				throw new Error(errorMessage);
			}

			toast.add({
				title: "Prompt context saved as a new version",
				type: "success",
			});
			loadPrompt();
		} catch (error) {
			const message = getErrorMessage(
				error,
				"Failed to save prompt context.",
			);
			setTesterError(message);
			toast.add({ title: message, type: "error" });
		} finally {
			setIsTesterSaving(false);
		}
	};

	if (!currentVersion) {
		return (
			<div className="flex flex-col gap-6">
				<P className="text-muted-foreground">Loading prompt...</P>
			</div>
		);
	}

	const promptTitle = latestVersion.title || "Prompt";
	const avatarBackground = generateGradient(promptTitle);
	const initialsColor = generateInitialsColor(promptTitle);
	const selectedModel =
		modelOptions.find((model) => model.id === selectedModelId) || null;
	const hasUnsavedTesterChanges =
		testerInput !== (currentVersion.context || "");

	return (
		<div className="flex h-full w-full flex-col gap-3 pb-12">
			<NavbarLeft>
				<NavbarHeader logo={null} />
				<Breadcrumb>
					<BreadcrumbList>
						<BreadcrumbItem>
							<BreadcrumbLink
								render={
									<Link
										to="/prompt"
										className="text-inherit"
									/>
								}
							>
								Prompts
							</BreadcrumbLink>
						</BreadcrumbItem>
						<BreadcrumbSeparator>
							<ChevronRight className="size-3.5" />
						</BreadcrumbSeparator>
						<BreadcrumbItem>
							<BreadcrumbPage>
								{latestVersion.title}
							</BreadcrumbPage>
						</BreadcrumbItem>
					</BreadcrumbList>
				</Breadcrumb>
			</NavbarLeft>

			{/* Avatar + Title + ID + Action Buttons */}
			<div className="flex w-full flex-col gap-4 md:flex-row md:items-center">
				{/* Avatar */}
				<div
					className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg"
					style={{
						backgroundColor: avatarBackground,
					}}
				>
					<span
						className="text-2xl font-semibold"
						style={{ color: initialsColor }}
					>
						{buildInitials(promptTitle, 3)}
					</span>
				</div>

				{/* Title + ID */}
				<div className="flex min-w-0 flex-1 flex-col gap-1">
					<h1
						className="text-foreground text-2xl leading-normal font-semibold md:overflow-hidden md:text-3xl md:text-ellipsis md:whitespace-nowrap"
						title={latestVersion.title}
					>
						{latestVersion.title}
					</h1>
					{promptId && (
						<div className="text-muted-foreground flex items-center gap-1 text-sm">
							<span>{promptId}</span>
							<Tooltip>
								<TooltipTrigger
									render={
										<Button
											variant="ghost"
											size="icon-sm"
											aria-label="Copy Prompt ID"
											onClick={() => {
												navigator.clipboard.writeText(
													promptId ?? "",
												);
											}}
										/>
									}
								>
									<Copy className="size-4" />
								</TooltipTrigger>
								<TooltipContent>Copy Prompt ID</TooltipContent>
							</Tooltip>
						</div>
					)}
				</div>

				{/* Action Buttons */}
				<div className="flex w-full flex-wrap gap-2 md:w-auto md:flex-nowrap md:justify-end">
					{isOwner && (
						<Button
							variant="ghost"
							className="text-destructive hover:text-destructive gap-2 hover:bg-transparent"
							onClick={() => setIsDeleteModalOpen(true)}
						>
							<Trash2 className="size-4" />
							Delete
						</Button>
					)}
					<Button
						variant="outline"
						className="gap-2"
						onClick={() => setIsDuplicateModalOpen(true)}
					>
						<CopyPlus className="size-4" />
						Duplicate
					</Button>
					{isOwner && (
						<Button
							variant="default"
							className="gap-2"
							onClick={() => setIsEditModalOpen(true)}
						>
							<Pencil className="size-4" />
							Edit
						</Button>
					)}
				</div>
			</div>

			{/* Tags (left) | Published by + Updated (right) */}
			<div className="mt-4 flex w-full flex-col gap-4 md:flex-row md:justify-between">
				<div className="flex flex-1 flex-col gap-4">
					{currentVersion.tags?.length > 0 ? (
						<div className="flex flex-row flex-wrap gap-2 pb-2">
							{currentVersion.tags.map((tag) => (
								<Badge
									key={tag}
									variant="outline"
									className="border-primary text-primary"
								>
									{tag}
								</Badge>
							))}
						</div>
					) : null}
				</div>
				<div className="text-muted-foreground flex flex-col items-start gap-1 text-left text-sm md:items-end md:text-right">
					<span>
						Published by: {latestVersion.created_by || "Unknown"}
					</span>
					<span>
						Updated{" "}
						{latestVersion.date_created
							? new Date(
									latestVersion.date_created,
								).toLocaleString("en-US", {
									month: "long",
									day: "2-digit",
									year: "numeric",
									hour: "numeric",
									minute: "2-digit",
									hour12: true,
								})
							: "N/A"}
					</span>
				</div>
			</div>

			{/* Main Content */}
			<div className="flex gap-6">
				{/* Version Timeline */}
				{versions.length >= 1 && (
					<div className="w-[280px] shrink-0">
						<Collapsible
							open={showVersions}
							onOpenChange={setShowVersions}
						>
							<div className="bg-card rounded-lg border shadow-sm">
								<div className="flex items-center justify-between px-4 py-3">
									<span className="text-sm font-semibold">
										Template Versions
									</span>
									<CollapsibleTrigger
										render={
											<Button variant="ghost" size="sm" />
										}
									>
										{showVersions ? "Hide" : "Show"}
									</CollapsibleTrigger>
								</div>
								<CollapsibleContent>
									<div className="border-t" />
									<div className="max-h-[500px] overflow-y-auto px-4 py-3">
										<div className="flex flex-col">
											{versions.map((version, index) => (
												<button
													key={`${version.id}-${version.version ?? index}`}
													type="button"
													className="hover:bg-muted/40 flex w-full cursor-pointer gap-3 text-left"
													onClick={() =>
														selectVersion(index)
													}
												>
													{/* Timeline dot + line */}
													<div className="flex flex-col items-center pt-1">
														<div
															className={`size-3.5 shrink-0 rounded-full border-2 ${
																selectedVersionIndex ===
																index
																	? "border-primary bg-primary"
																	: "border-muted-foreground/40 bg-transparent"
															}`}
														/>
														{index <
															versions.length -
																1 && (
															<div
																className="bg-border w-0.5 flex-1"
																style={{
																	minHeight: 40,
																}}
															/>
														)}
													</div>
													{/* Version info */}
													<div className="pb-4">
														<span
															className={`text-sm ${
																selectedVersionIndex ===
																index
																	? "font-semibold"
																	: "font-medium"
															}`}
														>
															Version{" "}
															{(version.version ??
																versions.length -
																	index) + 1}
														</span>
														<div className="text-muted-foreground text-xs">
															{formatTimeAgo(
																version.date_created,
															)}
															{version.created_by
																? ` · ${version.created_by}`
																: ""}
														</div>
														{version.intent && (
															<div className="text-muted-foreground text-xs">
																{version.intent}
															</div>
														)}
														{version.tags?.length >
															0 && (
															<div className="mt-1 flex flex-wrap gap-1">
																{version.tags.map(
																	(tag) => (
																		<Badge
																			key={
																				tag
																			}
																			variant="outline"
																			className="text-xs"
																		>
																			{
																				tag
																			}
																		</Badge>
																	),
																)}
															</div>
														)}
													</div>
												</button>
											))}
										</div>
									</div>
								</CollapsibleContent>
							</div>
						</Collapsible>
					</div>
				)}

				{/* Prompt Content */}
				<div className="flex flex-1 flex-col gap-4">
					{/* Description */}
					<div className="bg-card rounded-lg border p-6 shadow-sm">
						<div className="mb-3">
							<span className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
								Description
							</span>
						</div>
						<P className="text-sm leading-relaxed whitespace-pre-wrap">
							{currentVersion.intent || "No description"}
						</P>
					</div>

					{/* System Prompt */}
					<div className="bg-card flex-1 rounded-lg border p-6 shadow-sm">
						<div className="mb-3 flex items-center justify-between">
							<span className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
								Prompt Context
							</span>
						</div>
						<P className="text-sm leading-relaxed whitespace-pre-wrap">
							{currentVersion.context || "No context provided"}
						</P>
					</div>

					{/* LLM Tester */}
					<Collapsible
						open={isTesterOpen}
						onOpenChange={setIsTesterOpen}
						className="bg-card rounded-lg border shadow-sm"
					>
						<CollapsibleTrigger className="flex w-full items-center justify-between px-6 py-4 text-left">
							<div className="flex items-center gap-2">
								<span className="text-sm font-semibold">
									Test Prompt
								</span>
							</div>
							<ChevronRight
								className={`text-muted-foreground size-4 transition-transform duration-200 ${
									isTesterOpen ? "rotate-90" : ""
								}`}
							/>
						</CollapsibleTrigger>
						<CollapsibleContent>
							<div className="border-t px-6 pt-4 pb-6">
								<P className="text-muted-foreground mb-5 text-sm">
									Run this prompt against a model and inspect
									the output inline.
								</P>

								<div className="grid gap-4 md:grid-cols-[minmax(220px,32%)_minmax(0,1fr)]">
									<div className="flex flex-col gap-2">
										<span className="text-sm font-medium">
											Model
										</span>
										<Select
											items={modelOptions.map(
												(model) => ({
													value: model.id,
													label: model.label,
												}),
											)}
											value={selectedModelId}
											onValueChange={setSelectedModelId}
										>
											<SelectTrigger className="w-full min-w-0">
												<SelectValue
													placeholder="Select an LLM model"
													className="block max-w-full truncate"
												/>
											</SelectTrigger>
											<SelectContent className="max-w-[320px]">
												{modelOptions.map((model) => {
													if (!model.id) {
														return null;
													}

													return (
														<SelectItem
															key={model.id}
															value={model.id}
														>
															<span
																className="block max-w-full truncate"
																title={
																	model.label
																}
															>
																{model.label}
															</span>
														</SelectItem>
													);
												})}
											</SelectContent>
										</Select>
										{selectedModel ? (
											<P className="text-muted-foreground text-xs">
												Using {selectedModel.label}
											</P>
										) : null}
										{modelLoadError ? (
											<Alert variant="destructive">
												<AlertDescription>
													{modelLoadError}
												</AlertDescription>
											</Alert>
										) : null}
									</div>

									<div className="flex flex-col gap-4">
										<div className="flex flex-col gap-2">
											<span className="text-sm font-medium">
												Test input
											</span>
											<Textarea
												value={testerInput}
												onChange={(e) =>
													setTesterInput(
														e.target.value,
													)
												}
												rows={6}
												placeholder="Prompt content to send to the selected model"
											/>
											<P className="text-muted-foreground text-xs">
												This starts with the selected
												version's context. You can edit
												it before running the test.
											</P>
										</div>

										{testerError ? (
											<Alert variant="destructive">
												<AlertDescription>
													{testerError}
												</AlertDescription>
											</Alert>
										) : null}

										<div className="flex flex-col gap-2">
											<span className="text-sm font-medium">
												Output
											</span>
											<div className="bg-muted/20 max-h-96 min-h-40 overflow-y-auto rounded-md border p-4 text-sm">
												{isTesterRunning ? (
													<div className="text-muted-foreground flex h-full min-h-32 items-center justify-center gap-2">
														<Spinner className="size-4" />
														<span>
															Running prompt
															test...
														</span>
													</div>
												) : testerOutput ? (
													<Markdown>
														{testerOutput}
													</Markdown>
												) : (
													<span className="text-muted-foreground">
														Run the tester to see
														model output.
													</span>
												)}
											</div>
										</div>

										<div className="flex items-center justify-end gap-2">
											{isOwner &&
											hasUnsavedTesterChanges ? (
												<div className="flex items-start gap-1.5">
													<Button
														variant="secondary"
														onClick={
															handleSaveTesterContext
														}
														disabled={
															isTesterSaving
														}
													>
														{isTesterSaving ? (
															<>
																<Spinner className="mr-2 size-4" />
																Saving
															</>
														) : (
															"Save Context"
														)}
													</Button>
													<Tooltip>
														<TooltipTrigger
															render={
																<Info className="text-muted-foreground size-4" />
															}
														/>
														<TooltipContent>
															Creates a new
															version with current
															version info and the
															updated context.
														</TooltipContent>
													</Tooltip>
												</div>
											) : null}
											<Button
												variant="outline"
												onClick={handleRunTester}
												disabled={
													isTesterRunning ||
													isTesterSaving ||
													!selectedModelId
												}
											>
												{isTesterRunning ? (
													<>
														<Spinner className="mr-2 size-4" />
														Running
													</>
												) : (
													"Run Test"
												)}
											</Button>
										</div>
									</div>
								</div>
							</div>
						</CollapsibleContent>
					</Collapsible>

					{/* Metadata */}
					<div className="bg-card rounded-lg border p-4 shadow-sm">
						<span className="text-muted-foreground mb-3 block text-xs font-semibold tracking-wider uppercase">
							Metadata
						</span>
						<div className="grid grid-cols-2 gap-4 text-sm">
							<div className="flex flex-col gap-0.5">
								<span className="text-muted-foreground">
									Created by
								</span>
								<span>
									{currentVersion.created_by || "Unknown"}
								</span>
							</div>
							<div className="flex flex-col gap-0.5">
								<span className="text-muted-foreground">
									Date created
								</span>
								<span>
									{currentVersion.date_created || "Unknown"}
								</span>
							</div>
							<div className="flex flex-col gap-0.5">
								<span className="text-muted-foreground">
									Visibility
								</span>
								<span>
									{currentVersion.global
										? "Global"
										: "Private"}
								</span>
							</div>
							<div className="flex flex-col gap-0.5">
								<span className="text-muted-foreground">
									Version
								</span>
								<span>
									{(currentVersion.version ??
										versions.length -
											selectedVersionIndex) + 1}
									{selectedVersionIndex === 0
										? " (Latest)"
										: ""}
								</span>
							</div>
						</div>
					</div>

					{/* Set as Active */}
					{isOwner && selectedVersionIndex > 0 && (
						<div className="flex items-start justify-end gap-2">
							<Button
								variant="default"
								onClick={handleSetAsActive}
								disabled={isSettingActive}
							>
								{isSettingActive
									? "Setting..."
									: "Set as Active"}
							</Button>
							<Tooltip>
								<TooltipTrigger
									render={
										<Info className="text-muted-foreground size-4" />
									}
								/>
								<TooltipContent>
									Creates a new version with this version's
									data as the latest
								</TooltipContent>
							</Tooltip>
						</div>
					)}
				</div>
			</div>

			<PromptDeleteModal
				isOpen={isDeleteModalOpen}
				onClose={() => setIsDeleteModalOpen(false)}
				promptId={promptId || ""}
				onDelete={() => navigate("/prompt")}
			/>

			{/* Edit Modal */}
			<PromptModal
				isOpen={isEditModalOpen}
				prompt={promptId || ""}
				onClose={(reload) => {
					setIsEditModalOpen(false);
					if (reload) {
						loadPrompt();
					}
				}}
				mode="Edit"
				initialData={{
					title: currentVersion.title || "",
					context: currentVersion.context || "",
					intent: currentVersion.intent || "",
					tags: currentVersion.tags || [],
					global: currentVersion.global ?? true,
					version:
						currentVersion.version ??
						versions.length - selectedVersionIndex,
				}}
			/>

			{/* Duplicate Modal */}
			<PromptModal
				isOpen={isDuplicateModalOpen}
				onClose={(reload) => {
					setIsDuplicateModalOpen(false);
					if (reload) {
						navigate("/prompt");
					}
				}}
				mode="Add"
				initialData={{
					title: currentVersion.title
						? `${currentVersion.title} (Copy)`
						: "",
					context: currentVersion.context || "",
					intent: currentVersion.intent || "",
					tags: currentVersion.tags || [],
					global: currentVersion.global ?? true,
				}}
			/>
		</div>
	);
};
