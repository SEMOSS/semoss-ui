/** biome-ignore-all lint/a11y/useKeyWithClickEvents: TODO */
/** biome-ignore-all lint/a11y/noStaticElementInteractions: TODO */
// biome-ignore-all lint/correctness/useExhaustiveDependencies: TODO

import { ChevronRight, SearchIcon, UploadIcon } from "lucide-react";
import type React from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSessionInsight } from "@semoss/sdk/react";
import {
	Breadcrumb,
	BreadcrumbItem,
	BreadcrumbLink,
	BreadcrumbList,
	BreadcrumbPage,
	BreadcrumbSeparator,
} from "@semoss/ui/breadcrumb";
import { Button } from "@semoss/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@semoss/ui/dialog";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupInput,
} from "@semoss/ui/input-group";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@semoss/ui/tabs";
import { toast } from "@semoss/ui/toast";
import { H4, P } from "@semoss/ui/typography";
import { NavbarHeader } from "@/components/shared/navbar-header";
import { NavbarLeft } from "@/components/shared/navbar-left";
import { useNavigate } from "@/hooks/useNavigate";
import { GUARDRAIL_CONNECTION } from "./guardrail-import.constants";
import { GuardrailForm } from "./guardrail-import-form";
import { GuardrailTitleCard } from "./guardrail-title-card";
import { JevPolicyGuardrailForm } from "./jev-policy-guardrail-form";
import { SqlQueryGuardrailForm } from "./sql-query-guardrail-form";

interface GuardrailOption {
	fields: [];
	advanced?: [];
	name: string;
	icon: string;
	disable: boolean;
	notice?: string;
	/** A guardrail type with a form of its own, instead of the generic one. */
	form?: "sql-query-policy" | "jev-policy";
}

interface GuardrailImportProps {
	/** The catalog the page opened from, named in the first breadcrumb, such as "Guardrail". */
	name: string;
}

/**
 * The Connect to Guardrail page: the guardrail types to add, by tab when there
 * are several, and the chosen one's form. The SQL query and Jev policy
 * guardrails have forms of their own; the rest share the generic one. An
 * exported guardrail can also be uploaded as a zip.
 */
export const GuardrailImport: React.FC<GuardrailImportProps> = ({ name }) => {
	const navigate = useNavigate();
	const { run: runPixel, upload } = useSessionInsight();
	const [loading, setLoading] = useState(false);
	const [search, setSearch] = useState("");
	const [selectedTab, setSelectedTab] = useState("");
	const [selectedDatabase, setSelectedDatabase] =
		useState<GuardrailOption | null>(null);

	const [isFileUploadModalOpen, setIsFileUploadModalOpen] = useState(false);
	const [filedata, setFiledata] = useState<File | null>(null);
	const fileInputRef = useRef<HTMLInputElement>(null);

	const GuardrailOptions = GUARDRAIL_CONNECTION;
	const CategoryDescription = GUARDRAIL_CONNECTION.description;

	const pageTitle = "Connect to Guardrail Database";
	const pageDescription =
		"In a platform where safe and reliable interactions are critical, connecting to guardrails allows you to seamlessly integrate predefined or custom safety rules into your workflows. Whether you're a developer, data engineer, or product owner, this page helps you explore, configure, and apply guardrails to maintain controlled and secure platform operations.";

	const tabLabels = useMemo(() => {
		return Object.keys(GuardrailOptions).filter(
			(key) => key !== "description",
		);
	}, []);
	const hasMultipleTabs = tabLabels.length > 1;
	const activeTab = selectedTab || tabLabels[0] || "";

	const DatabasesForTab = useMemo(() => {
		return GuardrailOptions[activeTab] || [];
	}, [activeTab, GuardrailOptions]);

	// Set initial tab
	useEffect(() => {
		if (tabLabels.length > 0 && !selectedTab) {
			setSelectedTab(tabLabels[0]);
		}
	}, [tabLabels]);

	const onSubmit = async (data: File) => {
		setLoading(true);
		try {
			const uploadedFiles = await upload([data]);

			if (!uploadedFiles || !Array.isArray(uploadedFiles)) {
				toast.add({
					type: "error",
					title: "Upload failed or returned invalid response.",
				});
				setFiledata(null);
				return;
			}
			const pixelExpressions = uploadedFiles.map(
				() =>
					`UploadEngine(filePath=["${uploadedFiles[0].fileLocation}"], engineTypes=["GUARDRAIL"])`,
			);
			for (const pixelString of pixelExpressions) {
				const response = await runPixel(pixelString);
				const { output, operationType } = response.pixelReturn[0];
				if (operationType.includes("ERROR")) {
					toast.add({ type: "error", title: String(output) });
					setFiledata(null);
					return;
				}
				const uploadOutput = output as {
					engine_id?: string;
					database_id?: string;
				};
				const engineId =
					uploadOutput.engine_id ?? uploadOutput.database_id;
				if (!engineId) {
					toast.add({
						type: "error",
						title: "Upload did not return a guardrail identifier",
					});
					setFiledata(null);
					return;
				}
				toast.add({
					type: "success",
					title: "Successfully Created Guardrail Database",
				});
				navigate(`/guardrail/${engineId}`);
			}
		} catch {
			toast.add({
				type: "error",
				title: "Upload failed or returned invalid response.",
			});
			setFiledata(null);
		} finally {
			setLoading(false);
		}
	};

	const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
		e.preventDefault();
		e.stopPropagation();
	};

	const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
		e.preventDefault();
		e.stopPropagation();
		const files = e.dataTransfer.files;
		if (files && files.length > 0) {
			const file = files[0];
			if (file.name.endsWith(".zip")) {
				setFiledata(file);
			} else {
				toast.add({ type: "error", title: "Please upload a ZIP file" });
			}
		}
	};

	const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
		const files = e.target.files;
		if (files && files.length > 0) {
			setFiledata(files[0]);
		}
	};

	const renderBreadcrumbs = () => (
		<Breadcrumb>
			<BreadcrumbList>
				<BreadcrumbItem>
					<BreadcrumbLink
						className="cursor-pointer"
						onClick={() =>
							window.history.length > 1
								? navigate(-1)
								: navigate("/")
						}
						data-testid="breadcrumb-catalog"
					>
						{name} Catalog
					</BreadcrumbLink>
				</BreadcrumbItem>
				<BreadcrumbSeparator>
					<ChevronRight />
				</BreadcrumbSeparator>
				<BreadcrumbItem>
					{selectedDatabase ? (
						<BreadcrumbLink
							className="cursor-pointer"
							onClick={() => {
								setSelectedDatabase(null);
							}}
							data-testid="breadcrumb-page"
						>
							Connect to Guardrail
						</BreadcrumbLink>
					) : (
						<BreadcrumbPage data-testid="breadcrumb-page">
							Connect to Guardrail
						</BreadcrumbPage>
					)}
				</BreadcrumbItem>
				{selectedDatabase && (
					<>
						<BreadcrumbSeparator>
							<ChevronRight />
						</BreadcrumbSeparator>
						<BreadcrumbItem>
							<BreadcrumbPage data-testid="breadcrumb-selected-storage">
								{selectedDatabase.name}
							</BreadcrumbPage>
						</BreadcrumbItem>
					</>
				)}
			</BreadcrumbList>
		</Breadcrumb>
	);

	const renderDatabaseGrid = (Databases: GuardrailOption[]) => (
		<div
			className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap"
			data-testid="guardrail-grid"
		>
			{Databases.filter((v) =>
				v.name.toLowerCase().includes(search.toLowerCase()),
			).map((v) => (
				<GuardrailTitleCard
					key={v.name}
					guardrail={{
						...v,
						display: v.name,
					}}
					onGuardrailSelect={() => {
						setSelectedDatabase(v);
					}}
				/>
			))}
		</div>
	);

	const handleFileUpload = (flag: boolean) => {
		// Open or close the file upload modal based on the provided flag
		setIsFileUploadModalOpen(flag);
	};

	// a form of its own opens the new guardrail, or goes back to the list on cancel
	const handleGuardrailFormSubmit = (engineId?: string) => {
		if (engineId) {
			navigate(`/guardrail/${engineId}`);
			return;
		}
		setSelectedDatabase(null);
	};

	const renderGuardrailForm = (option: GuardrailOption) => {
		if (option.form === "sql-query-policy") {
			return (
				<SqlQueryGuardrailForm
					icon={option.icon}
					onSubmit={handleGuardrailFormSubmit}
				/>
			);
		}
		if (option.form === "jev-policy") {
			return (
				<JevPolicyGuardrailForm
					icon={option.icon}
					onSubmit={handleGuardrailFormSubmit}
				/>
			);
		}
		return (
			<GuardrailForm
				title={option.name}
				description={`Fill out ${option.name} details in order to add guardrail to catalog`}
				notice={option.notice}
				icon={option.icon}
				fields={option.fields}
				advanced={option.advanced}
				categoryDescription={CategoryDescription}
			/>
		);
	};

	if (loading) {
		return (
			<div className="flex min-h-screen items-center justify-center">
				<div className="flex flex-col items-center gap-2">
					<div className="border-primary h-8 w-8 animate-spin rounded-full border-4 border-t-transparent" />
					<P className="text-muted-foreground">Loading...</P>
				</div>
			</div>
		);
	}

	return (
		<div>
			<NavbarLeft>
				<NavbarHeader logo={null} />
				{renderBreadcrumbs()}
			</NavbarLeft>
			{/* File Upload Modal */}
			<Dialog
				open={isFileUploadModalOpen}
				onOpenChange={setIsFileUploadModalOpen}
			>
				<DialogContent
					aria-describedby={undefined}
					className="sm:max-w-xl"
					data-testid="guardrail-zip-upload-modal"
				>
					<div className="flex h-full w-full flex-col gap-4">
						<DialogTitle
							className="text-base"
							data-testid="guardrail-zip-upload-title"
						>
							Zip File
						</DialogTitle>
						<div
							className="border-input bg-secondary hover:border-primary hover:bg-accent flex min-h-[200px] cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed p-6 transition-colors"
							onClick={() => fileInputRef.current?.click()}
							onDragOver={handleDragOver}
							onDrop={handleDrop}
						>
							<input
								ref={fileInputRef}
								type="file"
								accept=".zip"
								className="hidden"
								onChange={handleFileChange}
								multiple={false}
							/>
							{filedata ? (
								<div className="text-center">
									<P className="text-foreground font-medium">
										{filedata.name}
									</P>
									<P className="text-muted-foreground text-sm">
										Click or drag to replace
									</P>
								</div>
							) : (
								<div className="text-center">
									<UploadIcon className="text-muted-foreground mb-2 h-12 w-12" />
									<P className="text-foreground font-medium">
										Drop your file here or click to browse
									</P>
									<P className="text-muted-foreground text-sm">
										Supports ZIP files only
									</P>
								</div>
							)}
						</div>
						<div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
							<Button
								size="sm"
								variant="ghost"
								onClick={() => setIsFileUploadModalOpen(false)}
								data-testid="guardrail-upload-close-button"
								className="w-full rounded-xl sm:w-auto"
							>
								Close
							</Button>
							<Button
								size="sm"
								variant="default"
								disabled={!filedata || loading}
								onClick={() => onSubmit(filedata)}
								data-testid="guardrail-upload-submit-button"
								className="w-full rounded-xl sm:w-auto"
							>
								Upload
							</Button>
						</div>
					</div>
				</DialogContent>
			</Dialog>
			{selectedDatabase ? (
				<div data-testid="guardrail-form-wrapper">
					{renderGuardrailForm(selectedDatabase)}
				</div>
			) : (
				<div
					className="flex flex-col gap-2"
					data-testid="guardrail-page"
				>
					<div className="flex flex-col gap-1">
						<H4 className="font-medium" data-testid="page-title">
							{pageTitle}
						</H4>
						<P
							className="text-muted-foreground"
							data-testid="page-description"
						>
							{pageDescription}
						</P>
					</div>

					<div className="flex w-full flex-col items-start">
						<div className="mt-3 mb-4 flex w-full flex-col items-stretch gap-2 sm:flex-row sm:items-start">
							<InputGroup className="flex-1 border-b-2 border-none">
								<InputGroupAddon>
									<SearchIcon className="text-muted-foreground size-4" />
								</InputGroupAddon>
								<InputGroupInput
									placeholder="Search"
									value={search}
									onChange={(e) => setSearch(e.target.value)}
									data-testid="search-box"
								/>
							</InputGroup>
							<Button
								size="sm"
								variant="outline"
								onClick={() => handleFileUpload(true)}
								data-testid="guardrail-upload-file-button"
								className="w-full rounded-md sm:w-auto"
							>
								<UploadIcon className="size-5" />
							</Button>
						</div>

						<div className="w-full">
							{hasMultipleTabs ? (
								<Tabs
									value={activeTab}
									onValueChange={(newValue) =>
										setSelectedTab(newValue)
									}
									className="mt-1"
								>
									<TabsList
										data-testid="tabs"
										className="w-full justify-start overflow-x-auto sm:w-auto"
									>
										{tabLabels.map((label) => (
											<TabsTrigger
												key={label}
												value={label}
												data-testid={`tab-${label.toLowerCase()}`}
												className="shrink-0 text-sm"
											>
												{label}
											</TabsTrigger>
										))}
									</TabsList>

									{tabLabels.map((label) => (
										<TabsContent key={label} value={label}>
											{renderDatabaseGrid(
												DatabasesForTab,
											)}
										</TabsContent>
									))}
								</Tabs>
							) : (
								<div className="mt-1">
									{renderDatabaseGrid(DatabasesForTab)}
								</div>
							)}
						</div>
					</div>
				</div>
			)}
		</div>
	);
};
