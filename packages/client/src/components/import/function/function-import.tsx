// biome-ignore-all lint/correctness/useExhaustiveDependencies: TODO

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
import { FUNCTION_CONNECTIONS } from "./function-import.constants";
import { FunctionForm } from "./function-import-form";

interface functionCatalog {
	fields: [];
	advanced: [];
	id: number;
	name: string;
	icon: string;
	disable: boolean;
	/** Optional documentation link, shown as the tile's Docs footer. */
	link?: string;
}

interface FunctionImportProps {
	/** The catalog the page opened from, named in the first breadcrumb, such as "Function". */
	name: string;
}

/**
 * The Connect to Function Database page: the function types to connect to, by
 * tab when there are several, and the chosen one's form. An exported function
 * can also be uploaded as a zip.
 */
export const FunctionImport = ({ name }: FunctionImportProps) => {
	const navigate = useNavigate();
	const { t } = useTranslation();
	const { run: runPixel, upload } = useSessionInsight();
	const [loading, setLoading] = useState(false);
	const [search, setSearch] = useState("");
	const [selectedTab, setSelectedTab] = useState("0");
	const [selectedEngine, setSelectedEngine] =
		useState<functionCatalog | null>(null);

	const [isFileUploadModalOpen, setIsFileUploadModalOpen] = useState(false);

	const FunctionOptions = FUNCTION_CONNECTIONS;
	const CategoryDescription = FUNCTION_CONNECTIONS.description;

	const pageTitle = "Connect to Function Database";
	const pageDescription =
		"In an era fueled by information, the seamless interlinking of various databases stands as a cornerstone for unlocking the untapped potential of LLM applications. Whether you're a seasoned AI practitioner, a language aficionado, or an industry visionary, this page serves as your guiding star to grasp the spectrum of function options available within the LLM landscape.";

	const tabLabels = useMemo(() => {
		return Object.keys(FunctionOptions).filter(
			(key) => key !== "description",
		);
	}, []);
	const hasMultipleTabs = tabLabels.length > 1;

	const DatabasesForTab = useMemo(() => {
		const selectedIndex = Number.parseInt(selectedTab, 10);
		return FunctionOptions[tabLabels[selectedIndex]] || [];
	}, [selectedTab, tabLabels, FunctionOptions]);

	if (loading) {
		return <Spinner />;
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
					`UploadEngine(filePath=["${uploadedFiles[0].fileLocation}"], engineTypes=["FUNCTION"])`,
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
					title: "Successfully Created Function Database",
				});
				navigate(
					`/function/${(output as { database_id?: string }).database_id}`,
				);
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
				<BreadcrumbSeparator />
				<BreadcrumbItem>
					{selectedEngine ? (
						<BreadcrumbLink
							className="cursor-pointer"
							onClick={() => {
								setSelectedEngine(null);
							}}
							data-testid="breadcrumb-page"
						>
							Connect to Function Database
						</BreadcrumbLink>
					) : (
						<BreadcrumbPage data-testid="breadcrumb-page">
							Connect to Function Database
						</BreadcrumbPage>
					)}
				</BreadcrumbItem>
				{selectedEngine && (
					<>
						<BreadcrumbSeparator />
						<BreadcrumbItem>
							<BreadcrumbPage data-testid="breadcrumb-selected-function">
								{selectedEngine.name}
							</BreadcrumbPage>
						</BreadcrumbItem>
					</>
				)}
			</BreadcrumbList>
		</Breadcrumb>
	);

	const renderDatabaseGrid = (Databases: functionCatalog[]) => (
		<ImportGrid variant="tiles">
			{Databases.filter((v) =>
				v.name.toLowerCase().includes(search.toLowerCase()),
			).map((v) => (
				<ImportTile
					key={v.name}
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
					onSelect={() => setSelectedEngine(v)}
					disabled={v.disable}
					testId={formatToDataTestId(
						`importPageContent-connect-to-${v.name}-img`,
					)}
				/>
			))}
		</ImportGrid>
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
				testIdPrefix="function"
			/>
			{selectedEngine ? (
				<div data-testid="function-form-wrapper">
					<FunctionForm
						title={selectedEngine.name}
						description={`Fill out ${selectedEngine.name} details in order to add function to catalog`}
						notice={(selectedEngine as { notice?: string }).notice}
						icon={(selectedEngine as { icon?: string }).icon}
						fields={selectedEngine.fields}
						advanced={selectedEngine.advanced}
						categoryDescription={CategoryDescription}
					/>
				</div>
			) : (
				<div
					className="flex flex-col gap-4"
					data-testid="function-page"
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
						testIdPrefix="function"
					/>
					{hasMultipleTabs ? (
						<Tabs
							value={selectedTab}
							onValueChange={setSelectedTab}
							data-testid="tabs"
						>
							<TabsList
								data-testid="tabs-list"
								className="w-full justify-start overflow-x-auto sm:w-auto"
							>
								{tabLabels.map((label, index) => (
									<TabsTrigger
										key={label}
										value={index.toString()}
										data-testid={`tab-${label.toLowerCase()}`}
										className="shrink-0"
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
		</>
	);
};
