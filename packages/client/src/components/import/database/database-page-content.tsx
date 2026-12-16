// biome-ignore-all lint/correctness/useExhaustiveDependencies: TODO

import { GitCompare, Upload } from "lucide-react";
import type React from "react";
import { useMemo, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { useSessionInsight } from "@semoss/sdk/react";
import {
	ImportGrid,
	ImportHeader,
	ImportSearch,
	ImportUploadDialog,
} from "@semoss/shared";
import {
	Breadcrumb,
	BreadcrumbItem,
	BreadcrumbLink,
	BreadcrumbList,
	BreadcrumbSeparator,
} from "@semoss/ui/breadcrumb";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@semoss/ui/tabs";
import { toast } from "@semoss/ui/toast";
import { P } from "@semoss/ui/typography";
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
	const { t } = useTranslation();
	const navigate = useNavigate();
	const { run: runPixel, upload } = useSessionInsight();
	const [loading, setLoading] = useState(false);
	const [search, setSearch] = useState("");
	const [selectedTab, setSelectedTab] = useState(0);
	const [selectedEngine, setSelectedEngine] = useState<database | null>(null);

	const [isFileUploadModalOpen, setIsFileUploadModalOpen] = useState(false);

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
		} finally {
			setLoading(false);
			setIsFileUploadModalOpen(false);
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
		<ImportGrid variant="tiles">
			{Databases.filter((v) =>
				v.name.toLowerCase().includes(search.toLowerCase()),
			).map((v) => (
				<DatabaseCard
					key={v.name}
					database={v}
					onSelect={() => setSelectedEngine(v)}
				/>
			))}
		</ImportGrid>
	);

	return (
		<div className="mx-auto w-full">
			{renderBreadcrumbs()}
			<ImportUploadDialog
				open={isFileUploadModalOpen}
				onOpenChange={setIsFileUploadModalOpen}
				onUpload={(file) => onSubmit(file)}
				loading={loading}
				title={t("import.zipFile")}
				dropLabel={t("import.dropFile")}
				dropHint={t("import.zipOnly")}
				closeLabel={t("buttons.close")}
				uploadLabel={t("buttons.upload")}
				testIdPrefix="database"
			/>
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
					<ImportHeader
						title={pageTitle}
						description={pageDescription}
					/>
					<ImportSearch
						value={search}
						onValueChange={setSearch}
						placeholder={t("buttons.search")}
						onUpload={() => setIsFileUploadModalOpen(true)}
						uploadLabel={t("import.uploadZip")}
						testIdPrefix="database"
					/>
					<Tabs
						value={selectedTab.toString()}
						onValueChange={(value) => setSelectedTab(Number(value))}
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
			)}
		</div>
	);
};
