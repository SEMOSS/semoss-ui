// biome-ignore-all lint/correctness/useExhaustiveDependencies: TODO

import { ChevronRight } from "lucide-react";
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
	BreadcrumbPage,
	BreadcrumbSeparator,
} from "@semoss/ui/breadcrumb";
import { Button } from "@semoss/ui/button";
import { Spinner } from "@semoss/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@semoss/ui/tabs";
import { toast } from "@semoss/ui/toast";
import { formatToDataTestId } from "@semoss/utility/text";
import { NavbarHeader } from "@/components/shared/navbar-header";
import { NavbarLeft } from "@/components/shared/navbar-left";
import { useNavigate } from "@/hooks/useNavigate";
import { getImportInitials } from "../shared/import-form.utils";
import { VECTOR_CONNECTIONS } from "./vector-import.constants";
import { VectorForm } from "./vector-import-form";

interface vector {
	fields: [];
	advanced: [];
	id: number;
	name: string;
	icon: string;
	disable: boolean;
	link?: string;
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
	const { t } = useTranslation();
	const { run: runPixel, upload } = useSessionInsight();
	const [loading, setLoading] = useState(false);
	const [search, setSearch] = useState("");
	const [selectedTab, setSelectedTab] = useState("Connections");
	const [selectedEngine, setSelectedEngine] = useState<vector | null>(null);

	const [isFileUploadModalOpen, setIsFileUploadModalOpen] = useState(false);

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
					`UploadEngine(filePath=["${uploadedFiles[0].fileLocation}"], engineTypes=["VECTOR"])`,
			);
			for (const pixelString of pixelExpressions) {
				const response = await runPixel(pixelString);
				const { output, operationType } = response.pixelReturn[0];
				if (operationType.includes("ERROR")) {
					toast.add({ type: "error", title: String(output) });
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

				<BreadcrumbSeparator />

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
		<div data-testid="vector-grid">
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
						footer={
							v.link && !v.disable ? (
								<Button
									type="button"
									variant="link"
									size="sm"
									className="h-auto p-0"
									onClick={() =>
										window.open(
											v.link,
											"_blank",
											"noopener,noreferrer",
										)
									}
									aria-label={`Open documentation for ${v.name}`}
								>
									Docs
								</Button>
							) : undefined
						}
						disabled={v.disable}
						onSelect={() => setSelectedEngine(v)}
						testId={formatToDataTestId(
							`importPageContent-connect-to-${v.name}-img`,
						)}
					/>
				))}
			</ImportGrid>
		</div>
	);

	return (
		<>
			<NavbarLeft>
				<NavbarHeader logo={null} />
				{renderBreadcrumbs()}
			</NavbarLeft>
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
				testIdPrefix="vector"
			/>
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
					<ImportHeader
						title={pageTitle}
						description={pageDescription}
					/>
					<ImportSearch
						value={search}
						onValueChange={setSearch}
						placeholder={t("buttons.search")}
						onUpload={() => handleFileUpload(true)}
						uploadLabel={t("import.uploadZip")}
						testIdPrefix="vector"
					/>
					{hasMultipleTabs ? (
						<Tabs
							value={activeTab}
							onValueChange={(value) => setSelectedTab(value)}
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
								<TabsContent key={label} value={label}>
									{renderDatabaseGrid(DatabasesForTab)}
								</TabsContent>
							))}
						</Tabs>
					) : (
						renderDatabaseGrid(DatabasesForTab)
					)}
				</div>
			)}
		</>
	);
};
