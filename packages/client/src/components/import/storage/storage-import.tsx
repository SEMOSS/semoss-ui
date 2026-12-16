// biome-ignore-all lint/correctness/useExhaustiveDependencies: TODO

import type React from "react";
import { useMemo, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { useSessionInsight } from "@semoss/sdk/react";
import {
	ImportGrid,
	ImportHeader,
	ImportSearch,
	ImportTile,
	ImportUploadDialog,
} from "@semoss/shared";
import { Badge } from "@semoss/ui/badge";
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
import { getImportInitials } from "../shared/import-form.utils";
import { STORAGE_CONNECTIONS, type Storage } from "./storage-import.constants";
import { StorageForm } from "./storage-import-form";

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
	const { t } = useTranslation();
	const { run: runPixel, upload } = useSessionInsight();
	const [loading, setLoading] = useState(false);
	const [search, setSearch] = useState("");
	const [selectedTab, setSelectedTab] = useState("0");
	const [selectedEngine, setSelectedEngine] = useState<Storage | null>(null);
	const [isFileUploadModalOpen, setIsFileUploadModalOpen] = useState(false);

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
					<div className="border-primary size-8 animate-spin rounded-full border-4 border-t-transparent" />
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
				() =>
					`UploadEngine(filePath=["${uploadedFiles[0].fileLocation}"], engineTypes=["STORAGE"])`,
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
		<ImportGrid variant="tiles">
			{Databases.filter((v) =>
				v.name.toLowerCase().includes(search.toLowerCase()),
			).map((v) => (
				<ImportTile
					key={v.id}
					title={v.name}
					icon={v.icon || undefined}
					initials={getImportInitials(v.name)}
					badge={
						v.disable ? (
							<Badge variant="secondary">Coming Soon</Badge>
						) : undefined
					}
					onSelect={() => setSelectedEngine(v)}
					disabled={v.disable}
					testId={`storage-card-${v.id}`}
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
				testIdPrefix="storage"
			/>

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
						testIdPrefix="storage"
					/>
					{hasMultipleTabs ? (
						<Tabs
							value={selectedTab}
							onValueChange={setSelectedTab}
							data-testid="tabs"
						>
							<TabsList className="w-full justify-start overflow-x-auto sm:w-auto">
								{tabLabels.map((label, index) => (
									<TabsTrigger
										key={label}
										value={index.toString()}
										className="shrink-0"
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
								>
									{renderDatabaseGrid(DatabasesForTab)}
								</TabsContent>
							))}
						</Tabs>
					) : (
						renderDatabaseGrid(DatabasesForTab)
					)}
				</div>
			)}
		</div>
	);
};
