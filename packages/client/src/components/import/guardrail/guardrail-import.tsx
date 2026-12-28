// biome-ignore-all lint/correctness/useExhaustiveDependencies: TODO

import { ChevronRight } from "lucide-react";
import type React from "react";
import { useEffect, useMemo, useState } from "react";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@semoss/ui/tabs";
import { toast } from "@semoss/ui/toast";
import { P } from "@semoss/ui/typography";
import { formatToDataTestId } from "@semoss/utility/text";
import { NavbarHeader } from "@/components/shared/navbar-header";
import { NavbarLeft } from "@/components/shared/navbar-left";
import { useNavigate } from "@/hooks/useNavigate";
import { getImportInitials } from "../shared/import-form.utils";
import { GUARDRAIL_CONNECTION } from "./guardrail-import.constants";
import { GuardrailForm } from "./guardrail-import-form";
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
	const { t } = useTranslation();
	const { run: runPixel, upload } = useSessionInsight();
	const [loading, setLoading] = useState(false);
	const [search, setSearch] = useState("");
	const [selectedTab, setSelectedTab] = useState("");
	const [selectedDatabase, setSelectedDatabase] =
		useState<GuardrailOption | null>(null);

	const [isFileUploadModalOpen, setIsFileUploadModalOpen] = useState(false);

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
		} finally {
			setLoading(false);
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
		<div data-testid="guardrail-grid">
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
						disabled={v.disable}
						onSelect={() => setSelectedDatabase(v)}
						testId={formatToDataTestId(
							`importPageContent-connect-to-${v.name}-img`,
						)}
					/>
				))}
			</ImportGrid>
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
				testIdPrefix="guardrail"
			/>
			{selectedDatabase ? (
				<div data-testid="guardrail-form-wrapper">
					{renderGuardrailForm(selectedDatabase)}
				</div>
			) : (
				<div
					className="flex flex-col gap-4"
					data-testid="guardrail-page"
				>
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
						testIdPrefix="guardrail"
					/>
					{hasMultipleTabs ? (
						<Tabs
							value={activeTab}
							onValueChange={(newValue) =>
								setSelectedTab(newValue)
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
		</div>
	);
};
