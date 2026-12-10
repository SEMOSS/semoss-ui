// biome-ignore-all lint/correctness/useExhaustiveDependencies: TODO

import { ChevronRight, Search, Upload } from "lucide-react";
import type React from "react";
import { useMemo, useRef, useState } from "react";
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
import { Input } from "@semoss/ui/input";
import { Spinner } from "@semoss/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@semoss/ui/tabs";
import { toast } from "@semoss/ui/toast";
import { H4, P } from "@semoss/ui/typography";
import { NavbarHeader } from "@/components/shared/navbar-header";
import { NavbarLeft } from "@/components/shared/navbar-left";
import { useNavigate } from "@/hooks/useNavigate";
import { VECTOR_CONNECTIONS } from "./vector-import.constants";
import { VectorForm } from "./vector-import-form";
import { VectorTitleCard } from "./vector-title-card";

interface vector {
	fields: [];
	advanced: [];
	id: number;
	name: string;
	icon: string;
	disable: boolean;
}

interface VectorImportProps {
	/** The catalog the page opened from, named in the first breadcrumb, such as "Vector". */
	name: string;
}

/**
 * The Connect to Vector Database page: the vector database types to connect
 * to, by tab when there are several, and the chosen one's form. An exported
 * vector database can also be uploaded as a zip.
 */
export const VectorImport: React.FC<VectorImportProps> = ({ name }) => {
	const navigate = useNavigate();
	const { run: runPixel, upload } = useSessionInsight();
	const [loading, setLoading] = useState(false);
	const [search, setSearch] = useState("");
	const [selectedTab, setSelectedTab] = useState("Connections");
	const [selectedEngine, setSelectedEngine] = useState<vector | null>(null);

	const [isFileUploadModalOpen, setIsFileUploadModalOpen] = useState(false);
	const [filedata, setFiledata] = useState<File | null>(null);
	const fileInputRef = useRef<HTMLInputElement>(null);

	const VectorOptions = VECTOR_CONNECTIONS;
	const CategoryDescription = VECTOR_CONNECTIONS.description;

	const pageTitle = "Connect to Vector Database";
	const pageDescription =
		"In an era fueled by information, the seamless interlinking of various databases stands as a cornerstone for unlocking the untapped potential of LLM applications. Whether you're a seasoned AI practitioner, a language aficionado, or an industry visionary, this page serves as your guiding star to grasp the spectrum of vector options available within the LLM landscape.";

	const tabLabels = useMemo(() => {
		return Object.keys(VectorOptions).filter(
			(key) => key !== "description",
		);
	}, []);
	const hasMultipleTabs = tabLabels.length > 1;
	const activeTab = selectedTab || tabLabels[0] || "";

	const DatabasesForTab = useMemo(() => {
		return VectorOptions[activeTab] || [];
	}, [activeTab, VectorOptions]);

	if (loading) {
		return <Spinner />;
	}

	const handleFileUpload = (flag: boolean) => {
		// Open or close the file upload modal based on the provided flag
		setIsFileUploadModalOpen(flag);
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
					`UploadEngine(filePath=["${uploadedFiles[0].fileLocation}"], engineTypes=["VECTOR"])`,
			);
			for (const pixelString of pixelExpressions) {
				const response = await runPixel(pixelString);
				const { output, operationType } = response.pixelReturn[0];
				if (operationType.includes("ERROR")) {
					toast.add({ type: "error", title: String(output) });
					setFiledata(null);
					return;
				}
				toast.add({
					type: "success",
					title: "Successfully Created Vector Database",
				});
				const databaseId = (output as { database_id?: string })
					.database_id;
				navigate(`/vector/${databaseId}`);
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

	const renderBreadcrumbs = () => (
		<Breadcrumb data-testid="breadcrumbs">
			<BreadcrumbList>
				<BreadcrumbItem>
					<BreadcrumbLink
						onClick={() =>
							window.history.length > 1
								? navigate(-1)
								: navigate("/")
						}
						className="cursor-pointer"
						data-testid="breadcrumb-catalog"
					>
						{name} Catalog
					</BreadcrumbLink>
				</BreadcrumbItem>

				<BreadcrumbSeparator>/</BreadcrumbSeparator>

				<BreadcrumbItem>
					{selectedEngine === null ? (
						<BreadcrumbPage>
							Connect to Vector Database
						</BreadcrumbPage>
					) : (
						<BreadcrumbLink
							className="cursor-pointer"
							onClick={() => {
								setSelectedEngine(null);
							}}
						>
							Connect to Vector Database
						</BreadcrumbLink>
					)}
				</BreadcrumbItem>

				{selectedEngine && (
					<>
						<BreadcrumbSeparator>
							<ChevronRight />
						</BreadcrumbSeparator>
						<BreadcrumbItem>
							<BreadcrumbPage>
								{selectedEngine.name}
							</BreadcrumbPage>
						</BreadcrumbItem>
					</>
				)}
			</BreadcrumbList>
		</Breadcrumb>
	);

	const renderDatabaseGrid = (Databases: vector[]) => (
		<div
			className="mt-1 flex flex-col gap-2 sm:flex-row sm:flex-wrap"
			data-testid="vector-grid"
		>
			{Databases.filter((v) =>
				v.name.toLowerCase().includes(search.toLowerCase()),
			).map((v) => (
				<VectorTitleCard
					key={v.id}
					vector={{
						...v,
						display: v.name,
					}}
					onModelSelect={() => {
						setSelectedEngine(v);
					}}
				/>
			))}
		</div>
	);

	return (
		<>
			<NavbarLeft>
				<NavbarHeader logo={null} />
				{renderBreadcrumbs()}
			</NavbarLeft>
			<Dialog
				open={isFileUploadModalOpen}
				onOpenChange={(isOpen) => setIsFileUploadModalOpen(isOpen)}
			>
				<DialogContent
					aria-describedby={undefined}
					className="sm:max-w-xl"
					data-testid="vector-zip-upload-modal"
				>
					<div className="flex h-full w-full flex-col gap-4">
						<DialogTitle
							className="text-base"
							data-testid="vector-zip-upload-title"
						>
							Zip File
						</DialogTitle>
						{/* biome-ignore lint/a11y/useKeyWithClickEvents: drag-and-drop area */}
						{/* biome-ignore lint/a11y/noStaticElementInteractions: drag-and-drop area */}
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
									<Upload className="text-muted-foreground mb-2 h-12 w-12" />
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
								data-testid="vector-upload-close-button"
								className="w-full rounded-xl sm:w-auto"
							>
								Close
							</Button>
							<Button
								size="sm"
								variant="default"
								disabled={!filedata || loading}
								onClick={() => onSubmit(filedata)}
								data-testid="vector-upload-submit-button"
								className="w-full rounded-xl sm:w-auto"
							>
								Upload
							</Button>
						</div>
					</div>
				</DialogContent>
			</Dialog>
			{selectedEngine ? (
				<div data-testid="vector-form-wrapper">
					<VectorForm
						title={selectedEngine.name}
						description={`Fill out ${selectedEngine.name} details in order to add vector to catalog`}
						icon={selectedEngine.icon}
						fields={selectedEngine.fields}
						advanced={selectedEngine.advanced}
						categoryDescription={CategoryDescription}
					/>
				</div>
			) : (
				<div className="flex flex-col gap-4" data-testid="vector-page">
					<div className="flex flex-col gap-2">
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
						<div className="flex w-full flex-col items-stretch gap-3 sm:flex-row sm:items-start sm:gap-4">
							<div className="relative flex-1">
								<Search className="text-muted-foreground absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2" />
								<Input
									placeholder="Search"
									value={search}
									onChange={(e) => setSearch(e.target.value)}
									className="h-10 w-full pl-10"
									data-testid="search-box"
								/>
							</div>
							<Button
								size="lg"
								variant="outline"
								className="w-full rounded-xl sm:w-auto"
								onClick={() => handleFileUpload(true)}
								data-testid="vector-upload-file-button"
							>
								<Upload className="size-5" />
							</Button>
						</div>

						<div className="mt-4 w-full">
							{hasMultipleTabs ? (
								<Tabs
									value={activeTab}
									onValueChange={(value) =>
										setSelectedTab(value)
									}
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
												className="shrink-0"
											>
												{label}
											</TabsTrigger>
										))}
									</TabsList>
									{tabLabels.map((label) => (
										<TabsContent
											key={label}
											value={label}
											className="mt-8"
										>
											{renderDatabaseGrid(
												DatabasesForTab,
											)}
										</TabsContent>
									))}
								</Tabs>
							) : (
								<div className="mt-8">
									{renderDatabaseGrid(DatabasesForTab)}
								</div>
							)}
						</div>
					</div>
				</div>
			)}
		</>
	);
};
