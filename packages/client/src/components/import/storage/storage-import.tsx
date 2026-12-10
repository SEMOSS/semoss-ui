/** biome-ignore-all lint/a11y/useKeyWithClickEvents: TODO */
/** biome-ignore-all lint/a11y/noStaticElementInteractions: TODO */
// biome-ignore-all lint/correctness/useExhaustiveDependencies: TODO

import { Search, Upload } from "lucide-react";
import type React from "react";
import { useMemo, useRef, useState } from "react";
import { useSessionInsight } from "@semoss/sdk/react";
import {
	Breadcrumb,
	BreadcrumbItem,
	BreadcrumbLink,
	BreadcrumbList,
	BreadcrumbSeparator,
} from "@semoss/ui/breadcrumb";
import { Button } from "@semoss/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@semoss/ui/dialog";
import { Input } from "@semoss/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@semoss/ui/tabs";
import { toast } from "@semoss/ui/toast";
import { H4, P } from "@semoss/ui/typography";
import { NavbarHeader } from "@/components/shared/navbar-header";
import { NavbarLeft } from "@/components/shared/navbar-left";
import { useNavigate } from "@/hooks/useNavigate";
import { STORAGE_CONNECTIONS, type Storage } from "./storage-import.constants";
import { StorageForm } from "./storage-import-form";
import { StorageTitleCard } from "./storage-title-card";

interface StorageImportProps {
	/** The catalog the page opened from, named in the first breadcrumb, such as "Storage". */
	name: string;
}

/**
 * The Connect to Storage Database page: the storage types to connect to, by
 * tab when there are several, and the chosen one's form. An exported storage
 * engine can also be uploaded as a zip.
 */
export const StorageImport: React.FC<StorageImportProps> = ({ name }) => {
	const navigate = useNavigate();
	const { run: runPixel, upload } = useSessionInsight();
	const [loading, setLoading] = useState(false);
	const [search, setSearch] = useState("");
	const [selectedTab, setSelectedTab] = useState("0");
	const [selectedEngine, setSelectedEngine] = useState<Storage | null>(null);
	const [isFileUploadModalOpen, setIsFileUploadModalOpen] = useState(false);
	const [filedata, setFiledata] = useState<File | null>(null);
	const fileInputRef = useRef<HTMLInputElement>(null);

	const StorageOptions = STORAGE_CONNECTIONS;
	const CategoryDescription = STORAGE_CONNECTIONS.description;

	const pageTitle = "Connect to Storage Database";
	const pageDescription =
		"In an era fueled by information, the seamless interlinking of various databases stands as a cornerstone for unlocking the untapped potential of LLM applications. Whether you're a seasoned AI practitioner, a language aficionado, or an industry visionary, this page serves as your guiding star to grasp the spectrum of storage options available within the LLM landscape.";

	const tabLabels = useMemo(() => {
		return Object.keys(StorageOptions).filter(
			(key) => key !== "description",
		);
	}, []);
	const hasMultipleTabs = tabLabels.length > 1;

	const DatabasesForTab = useMemo(() => {
		const currentTabIndex = Number.parseInt(selectedTab, 10);
		return StorageOptions[tabLabels[currentTabIndex]] || [];
	}, [selectedTab, tabLabels, StorageOptions]);

	if (loading) {
		return (
			<div className="flex h-screen items-center justify-center">
				<div className="flex flex-col items-center gap-4">
					<div className="border-primary h-8 w-8 animate-spin rounded-full border-4 border-t-transparent" />
					<P className="text-foreground">Loading...</P>
				</div>
			</div>
		);
	}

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
					`UploadEngine(filePath=["${uploadedFiles[0].fileLocation}"], engineTypes=["STORAGE"])`,
			);

			for (const pixelString of pixelExpressions) {
				const response = await runPixel(pixelString);
				const { output, operationType } = response.pixelReturn[0];
				if (operationType.includes("ERROR")) {
					toast.add({ type: "error", title: output as string });
					setFiledata(null);
					return;
				}
				toast.add({
					type: "success",
					title: "Successfully Created Storage Database",
				});
				navigate(
					`/storage/${(output as { database_id?: string }).database_id}`,
				);
			}
		} catch {
			toast.add({
				type: "error",
				title: "Upload failed or returned invalid response.",
			});
			setFiledata(null);
		} finally {
			setLoading(false);
			setIsFileUploadModalOpen(false);
		}
	};

	const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
		const files = e.target.files;
		if (files && files.length > 0) {
			setFiledata(files[0]);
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
			setFiledata(files[0]);
		}
	};

	const renderBreadcrumbs = () => (
		<NavbarLeft>
			<NavbarHeader logo={null} />
			<Breadcrumb data-testid="breadcrumbs">
				<BreadcrumbList>
					<BreadcrumbItem>
						<BreadcrumbLink
							onClick={() =>
								window.history.length > 1
									? navigate(-1)
									: navigate("/")
							}
							data-testid="breadcrumb-catalog"
							className="text-muted-foreground hover:text-foreground cursor-pointer"
						>
							{name} Catalog
						</BreadcrumbLink>
					</BreadcrumbItem>
					<BreadcrumbSeparator />
					<BreadcrumbItem>
						<BreadcrumbLink
							onClick={() => {
								if (selectedEngine) {
									setSelectedEngine(null);
								}
							}}
							data-testid="breadcrumb-page"
							className={
								selectedEngine
									? "text-muted-foreground hover:text-foreground cursor-pointer"
									: "text-foreground cursor-default"
							}
						>
							Connect to Storage Database
						</BreadcrumbLink>
					</BreadcrumbItem>
					{selectedEngine && (
						<>
							<BreadcrumbSeparator />
							<BreadcrumbItem>
								<span
									data-testid="breadcrumb-selected-storage"
									className="text-foreground"
								>
									{selectedEngine.name}
								</span>
							</BreadcrumbItem>
						</>
					)}
				</BreadcrumbList>
			</Breadcrumb>
		</NavbarLeft>
	);

	const renderDatabaseGrid = (Databases: Storage[]) => (
		<div
			className="flex flex-col gap-2 sm:flex-row sm:flex-wrap"
			data-testid="storage-grid"
		>
			{Databases.filter((v) =>
				v.name.toLowerCase().includes(search.toLowerCase()),
			).map((v) => (
				<StorageTitleCard
					key={v.id}
					storage={v}
					onSelect={() => setSelectedEngine(v)}
				/>
			))}
		</div>
	);

	const handleFileUpload = (flag: boolean) => {
		setIsFileUploadModalOpen(flag);
	};

	return (
		<div className="mx-auto w-full">
			{renderBreadcrumbs()}

			{/* File Upload Modal */}
			<Dialog
				open={isFileUploadModalOpen}
				onOpenChange={setIsFileUploadModalOpen}
			>
				<DialogContent
					aria-describedby={undefined}
					className="sm:max-w-xl"
					data-testid="storage-zip-upload-modal"
				>
					<div className="flex h-full w-full flex-col gap-4">
						<DialogTitle
							className="text-base font-medium"
							data-testid="storage-zip-upload-title"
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
								data-testid="storage-upload-close-button"
								className="w-full rounded-xl sm:w-auto"
							>
								Close
							</Button>
							<Button
								size="sm"
								variant="default"
								disabled={!filedata}
								onClick={() => onSubmit(filedata)}
								data-testid="storage-upload-submit-button"
								className="w-full rounded-xl sm:w-auto"
							>
								Upload
							</Button>
						</div>
					</div>
				</DialogContent>
			</Dialog>

			{selectedEngine ? (
				<div data-testid="storage-form-wrapper">
					<StorageForm
						title={selectedEngine.name}
						description={`Fill out ${selectedEngine.name} details in order to add storage to catalog`}
						icon={selectedEngine.icon}
						fields={selectedEngine.fields}
						advanced={selectedEngine.advanced}
						categoryDescription={CategoryDescription}
					/>
				</div>
			) : (
				<div className="flex flex-col gap-4" data-testid="storage-page">
					{/* Header Section */}
					<div className="flex flex-col gap-3">
						<H4
							className="text-foreground text-xl font-semibold tracking-tight"
							data-testid="page-title"
						>
							{pageTitle}
						</H4>
						<P
							className="text-muted-foreground max-w-5xl text-base leading-relaxed"
							data-testid="page-description"
						>
							{pageDescription}
						</P>
					</div>

					{/* Search Bar and Upload Button */}
					<div className="flex w-full flex-col items-stretch gap-3 sm:flex-row sm:items-center">
						<div className="relative flex-1">
							<Search className="text-muted-foreground absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2" />
							<Input
								type="text"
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
							onClick={() => handleFileUpload(true)}
							data-testid="storage-upload-file-button"
							className="h-10 w-full rounded-lg leading-[0.75] sm:w-auto"
						>
							<Upload className="size-5" />
						</Button>
					</div>

					{/* Tabs Section - Using shadcn Tabs component */}
					<div className="w-full">
						{hasMultipleTabs ? (
							<Tabs
								value={selectedTab}
								onValueChange={setSelectedTab}
								data-testid="tabs"
							>
								<TabsList className="bg-muted text-muted-foreground inline-flex w-full items-center justify-start overflow-x-auto rounded-lg p-1 sm:w-auto sm:justify-center">
									{tabLabels.map((label, index) => (
										<TabsTrigger
											key={label}
											value={index.toString()}
											className="ring-offset-background focus-visible:ring-ring data-active:bg-background data-active:text-foreground inline-flex shrink-0 items-center justify-center gap-2 rounded-md px-2.5 py-1 text-sm font-medium whitespace-nowrap transition-all focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50 data-active:shadow"
											data-testid={`tab-${label.toLowerCase()}`}
										>
											{label}
										</TabsTrigger>
									))}
								</TabsList>
								{tabLabels.map((label, index) => (
									<TabsContent
										key={label}
										value={index.toString()}
										className="mt-6"
									>
										{renderDatabaseGrid(DatabasesForTab)}
									</TabsContent>
								))}
							</Tabs>
						) : (
							<div className="mt-6">
								{renderDatabaseGrid(DatabasesForTab)}
							</div>
						)}
					</div>
				</div>
			)}
		</div>
	);
};
