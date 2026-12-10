// biome-ignore-all lint/correctness/useExhaustiveDependencies: TODO
/** biome-ignore-all lint/a11y/useKeyWithClickEvents: TODO */
/** biome-ignore-all lint/a11y/noStaticElementInteractions: TODO */

import { GitCompare, Search, Upload } from "lucide-react";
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
import {
	CATEGORY_DESCRIPTIONS,
	DATABASE_CONNECTION,
} from "./database.constants";
import { DatabaseCard } from "./database-card";
import { DatabaseForm } from "./database-form";

interface database {
	fields: [];
	advanced: [];
	name: string;
	icon: string;
	disable: boolean;
}

interface DatabasePageContentProps {
	/** The catalog the page opened from, named in the first breadcrumb, such as "Database". */
	name: string;
}

/**
 * The Connect to Database page: the database types to connect to or upload, by
 * tab, and the chosen one's form. An exported database can also be uploaded as
 * a zip.
 */
export const DatabasePageContent: React.FC<DatabasePageContentProps> = ({
	name,
}) => {
	const navigate = useNavigate();
	const { run: runPixel, upload } = useSessionInsight();
	const [loading, setLoading] = useState(false);
	const [search, setSearch] = useState("");
	const [selectedTab, setSelectedTab] = useState(0);
	const [selectedEngine, setSelectedEngine] = useState<database | null>(null);

	const [isFileUploadModalOpen, setIsFileUploadModalOpen] = useState(false);
	const [filedata, setFiledata] = useState<File | null>(null);
	const fileInputRef = useRef<HTMLInputElement>(null);

	const DatabaseOptions = DATABASE_CONNECTION;
	const CategoryDescription = CATEGORY_DESCRIPTIONS;

	const pageTitle = "Connect to Database";
	const pageDescription =
		"In an era fueled by information, the seamless interlinking of various databases stands as a cornerstone for unlocking the untapped potential of LLM applications. Whether you're a seasoned AI practitioner, a language aficionado, or an industry visionary, this page serves as your guiding star to grasp the spectrum of database options available within the LLM landscape.";

	const tabLabels = useMemo(() => ["Connections", "File Uploads"], []);
	const allDatabases = useMemo(() => {
		return [
			...(DatabaseOptions.Connections || []),
			...(DatabaseOptions["File Uploads"] || []),
		];
	}, [DatabaseOptions]);

	const DatabasesForTab = useMemo(() => {
		return DatabaseOptions[tabLabels[selectedTab]] || [];
	}, [selectedTab, tabLabels, DatabaseOptions, allDatabases]);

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
				(file) =>
					`UploadDatabase(filePath=["${file.fileLocation}"],space=[""])`,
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
					title: "Successfully Created Database",
				});
				navigate(
					`/database/${(output as { database_id?: string }).database_id}`,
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
							className="cursor-pointer"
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
							Connect To Database
						</BreadcrumbLink>
					</BreadcrumbItem>
					{selectedEngine && (
						<>
							<BreadcrumbSeparator />
							<BreadcrumbItem>
								<span
									data-testid="breadcrumb-selected-database"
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

	const renderDatabaseGrid = (Databases: database[]) => (
		<div
			className="flex flex-col gap-2 sm:flex-row sm:flex-wrap"
			data-testid="database-grid"
		>
			{Databases.filter((v) =>
				v.name.toLowerCase().includes(search.toLowerCase()),
			).map((v) => (
				<DatabaseCard
					key={v.name}
					database={v}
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
			<Dialog
				open={isFileUploadModalOpen}
				onOpenChange={setIsFileUploadModalOpen}
			>
				<DialogContent
					aria-describedby={undefined}
					className="sm:max-w-xl"
					data-testid="database-zip-upload-modal"
				>
					<div className="flex h-full w-full flex-col gap-4">
						<DialogTitle
							className="text-base"
							data-testid="database-zip-upload-title"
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
								data-testid="database-upload-close-button"
								className="w-full rounded-xl sm:w-auto"
							>
								Close
							</Button>
							<Button
								size="sm"
								variant="default"
								disabled={!filedata}
								onClick={() => onSubmit(filedata)}
								data-testid="database-upload-submit-button"
								className="w-full rounded-xl sm:w-auto"
							>
								Upload
							</Button>
						</div>
					</div>
				</DialogContent>
			</Dialog>
			{selectedEngine ? (
				<div data-testid="database-form-wrapper">
					<DatabaseForm
						selectedTab={tabLabels[selectedTab]}
						title={selectedEngine.name}
						description={`Fill out ${selectedEngine.name} details in order to add database to catalog`}
						icon={selectedEngine.icon}
						fields={selectedEngine.fields}
						advanced={selectedEngine.advanced}
						categoryDescription={CategoryDescription}
					/>
				</div>
			) : (
				<div
					className="flex flex-col gap-6"
					data-testid="database-page"
				>
					<div className="flex flex-col gap-3">
						<H4
							className="text-foreground font-semibold tracking-tight"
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

					<div className="flex w-full flex-col items-start gap-6">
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
								data-testid="database-upload-file-button"
								className="h-10 w-full rounded-lg leading-[0.75] sm:w-auto"
							>
								<Upload className="size-5" />
							</Button>
						</div>

						<div className="w-full">
							<Tabs
								value={selectedTab.toString()}
								onValueChange={(value) =>
									setSelectedTab(Number(value))
								}
								className="gap-6"
								data-testid="tabs"
							>
								<TabsList>
									{tabLabels.map((label, index) => (
										<TabsTrigger
											key={label}
											value={index.toString()}
											data-testid={`tab-${label.toLowerCase()}`}
										>
											{index === 0 && (
												<GitCompare
													className="h-4 w-4"
													aria-hidden="true"
												/>
											)}
											{index === 1 && (
												<Upload
													className="h-4 w-4"
													aria-hidden="true"
												/>
											)}
											{label}
										</TabsTrigger>
									))}
								</TabsList>
								{tabLabels.map((label, index) => (
									<TabsContent
										key={label}
										value={index.toString()}
										className="mt-0"
									>
										{renderDatabaseGrid(DatabasesForTab)}
									</TabsContent>
								))}
							</Tabs>
						</div>
					</div>
				</div>
			)}
		</div>
	);
};
