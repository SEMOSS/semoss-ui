import { Navigate, Outlet, type RouteObject } from "react-router";
import { ImportLayout } from "../import/import-layout";
import { DatabaseWorkbenchPage } from "./database-workbench-page";
import { EngineLayout } from "./engine.layout";
import { EngineActivityPage } from "./engine-activity-page";
import { EngineAuditPage } from "./engine-audit.page";
import { EngineDependenciesPage } from "./engine-dependencies.page";
import { EngineIndexPage } from "./engine-index.page";
import { EngineMcpUsagePage } from "./engine-mcp-usage.page";
import { EngineMetadataPage } from "./engine-metadata.page";
import { EngineOverviewPage } from "./engine-overview-page";
import { EngineSettingsPage } from "./engine-settings.page";
import { EngineSettingsLayout } from "./engine-settings-layout";
import { ENGINE_SETTINGS_SECTIONS } from "./engine-settings-sections";
import { EngineSmssPage } from "./engine-smss-page";
import { EngineTabsLayout } from "./engine-tabs.layout";
import { EngineUsagePage } from "./engine-usage-page";
import { FunctionWorkbenchPage } from "./function-workbench-page";
import { GuardrailWorkbenchPage } from "./guardrail-workbench-page";
import { ModelWorkbenchPage } from "./model-workbench-page";
import { StorageWorkbenchPage } from "./storage-workbench-page";
import { VectorWorkbenchPage } from "./vector-workbench-page";

/** One engine route. */
interface EngineRoute {
	/** Name of the specific path (omitted for pathless layout routes) */
	path: string;

	/** Element to render (omit when `lazy` loads the page) */
	element?: React.ReactNode;

	/** Loads the page's chunk on first visit, for pages heavy enough to leave out of the main bundle */
	lazy?: RouteObject["lazy"];

	/** Child routes */
	children?: EngineRoute[];
}

/**
 * The Settings tab every engine type shares: each section at its own path, in
 * the left-menu layout, which shows the sections the viewer has on the engine
 * and sends any other path, the tab's own included, to the first of them.
 *
 * @returns The route.
 */
const buildEngineSettingsRoute = (): EngineRoute => ({
	path: "settings",
	element: <EngineSettingsLayout />,
	children: [
		...ENGINE_SETTINGS_SECTIONS.map(({ path, element }) => ({
			path,
			element,
		})),
		{ path: "*", element: null },
	],
});

/**
 * Every engine type's routes: its catalog, its import page, and each engine's
 * workbench and tabs.
 */
export const ENGINE_ROUTES: EngineRoute[] = [
	// FUNCTION
	{
		path: "function",
		element: <Outlet />,
		children: [
			{
				path: "",
				element: (
					<EngineIndexPage
						name="Function"
						path="function"
						type="FUNCTION"
						description="Expose and reuse LLM functionality in the form of functions to promote efficiency across app development. These functions include LLM Guard scanners to ensure the secure use of LLMs. "
					/>
				),
			},
			{
				path: "new",
				lazy: async () => {
					const { FunctionImport } = await import(
						"@/components/import/function/function-import"
					);
					return { element: <FunctionImport name="Function" /> };
				},
			},
			{
				element: (
					<EngineLayout
						catalog={{
							name: "Function",
							path: "/function",
						}}
					/>
				),
				path: ":engineId",
				children: [
					{
						path: "workbench",
						element: <FunctionWorkbenchPage />,
					},
					{
						path: "*",
						element: (
							<EngineTabsLayout
								tabs={[
									{
										name: "Overview",
										path: "",
										restrict: [
											"READ_ONLY",
											"EDIT",
											"OWNER",
											"DISCOVERABLE",
										],
									},
									{
										name: "Usage",
										path: "usage",
										restrict: [
											"READ_ONLY",
											"EDIT",
											"OWNER",
										],
									},
									{
										name: "Ontology",
										path: "ontology",
										restrict: [
											"READ_ONLY",
											"EDIT",
											"OWNER",
										],
									},
									{
										name: "MCP",
										path: "mcp-usage",
										restrict: [
											"READ_ONLY",
											"EDIT",
											"OWNER",
										],
									},
									{
										name: "Activity Log",
										path: "activity",
										restrict: [
											"READ_ONLY",
											"EDIT",
											"OWNER",
										],
									},
									{
										name: "Access Control",
										path: "access-control",
										restrict: ["EDIT", "OWNER"],
									},
									{
										name: "Audit Trail",
										path: "audit",
										restrict: ["OWNER"],
									},
									{
										name: "Settings",
										path: "settings",
										restrict: ["OWNER", "EDIT"],
									},
									{
										name: "SMSS",
										path: "smss",
										restrict: ["OWNER"],
									},
								]}
							/>
						),
						children: [
							{ path: "", element: <EngineOverviewPage /> },
							{ path: "usage", element: <EngineUsagePage /> },
							{
								path: "ontology",
								element: <EngineDependenciesPage />,
							},
							// the tab was at dependencies; old links still land on it
							{
								path: "dependencies",
								element: (
									<Navigate
										to="../ontology"
										relative="path"
										replace
									/>
								),
							},
							{
								path: "mcp-usage",
								element: <EngineMcpUsagePage />,
							},
							{
								path: "activity",
								element: <EngineActivityPage />,
							},
							{
								path: "access-control",
								element: <EngineSettingsPage />,
							},
							{
								path: "access-control/bulk-access-management",
								element: (
									<EngineSettingsPage view="BULK_ACCESS_MANAGEMENT" />
								),
							},
							{
								path: "access-control/effective-permissions",
								element: (
									<EngineSettingsPage view="EFFECTIVE" />
								),
							},
							buildEngineSettingsRoute(),
							{ path: "audit", element: <EngineAuditPage /> },
							{ path: "smss", element: <EngineSmssPage /> },
							{ path: "*", element: <Navigate to="." replace /> },
						],
					},
				],
			},
			{ path: "*", element: <Navigate to="." replace /> },
		],
	},
	// MODEL
	{
		path: "model",
		element: <Outlet />,
		children: [
			{
				path: "",
				element: (
					<EngineIndexPage
						name="Model"
						path="model"
						type="MODEL"
						description="Models are diverse, with particular strengths and weaknesses specific to each use case. Our model catalog exposes these models in an abstracted fashion, allowing data scientists to hand-select and/or swap models as desired."
					/>
				),
			},
			{
				path: "new",
				lazy: async () => {
					const { ModelImportPage } = await import(
						"../import/model-import.page"
					);
					return {
						element: (
							<ImportLayout>
								<ModelImportPage />
							</ImportLayout>
						),
					};
				},
			},
			{
				element: (
					<EngineLayout
						catalog={{
							name: "Model",
							path: "/model",
						}}
					/>
				),
				path: ":engineId",
				children: [
					{
						path: "workbench",
						element: <ModelWorkbenchPage />,
					},
					{
						path: "*",
						element: (
							<EngineTabsLayout
								tabs={[
									{
										name: "Overview",
										path: "",
										restrict: [
											"READ_ONLY",
											"EDIT",
											"OWNER",
											"DISCOVERABLE",
										],
									},
									{
										name: "Usage",
										path: "usage",
										restrict: [
											"READ_ONLY",
											"EDIT",
											"OWNER",
										],
									},
									{
										name: "Ontology",
										path: "ontology",
										restrict: [
											"READ_ONLY",
											"EDIT",
											"OWNER",
										],
									},
									{
										name: "MCP",
										path: "mcp-usage",
										restrict: [
											"READ_ONLY",
											"EDIT",
											"OWNER",
										],
									},
									{
										name: "Activity Log",
										path: "activity",
										restrict: [
											"READ_ONLY",
											"EDIT",
											"OWNER",
										],
									},
									{
										name: "Access Control",
										path: "access-control",
										restrict: ["EDIT", "OWNER"],
									},
									{
										name: "Audit Trail",
										path: "audit",
										restrict: ["OWNER"],
									},
									{
										name: "Settings",
										path: "settings",
										restrict: ["EDIT", "OWNER"],
									},
									{
										name: "SMSS",
										path: "smss",
										restrict: ["OWNER"],
									},
								]}
							/>
						),
						children: [
							{ path: "", element: <EngineOverviewPage /> },
							{ path: "usage", element: <EngineUsagePage /> },
							{
								path: "ontology",
								element: <EngineDependenciesPage />,
							},
							// the tab was at dependencies; old links still land on it
							{
								path: "dependencies",
								element: (
									<Navigate
										to="../ontology"
										relative="path"
										replace
									/>
								),
							},
							{
								path: "mcp-usage",
								element: <EngineMcpUsagePage />,
							},
							{
								path: "activity",
								element: <EngineActivityPage />,
							},
							{
								path: "access-control",
								element: <EngineSettingsPage />,
							},
							{
								path: "access-control/bulk-access-management",
								element: (
									<EngineSettingsPage view="BULK_ACCESS_MANAGEMENT" />
								),
							},
							{
								path: "access-control/effective-permissions",
								element: (
									<EngineSettingsPage view="EFFECTIVE" />
								),
							},
							buildEngineSettingsRoute(),
							{ path: "audit", element: <EngineAuditPage /> },
							{ path: "smss", element: <EngineSmssPage /> },
							{ path: "*", element: <Navigate to="." replace /> },
						],
					},
				],
			},
			{ path: "*", element: <Navigate to="." replace /> },
		],
	},
	// DATABASE
	{
		path: "database",
		element: <Outlet />,
		children: [
			{
				path: "",
				element: (
					<EngineIndexPage
						name="Database"
						path="database"
						type="DATABASE"
						description="Database catalog is an integrated data nexus connecting to diverse databases and serving as a springboard for unified data orchestration, innovation, and insights. Access structured data sources like relational database management systems (RDBMS), Triplestore/RDF, graph databases, Excel/CSVs, and data exposed via API.  "
					/>
				),
			},
			{
				path: "new",
				lazy: async () => {
					const { DatabasePageContent } = await import(
						"@/components/import/database/database-page-content"
					);
					return { element: <DatabasePageContent name="Database" /> };
				},
			},
			{
				element: (
					<EngineLayout
						catalog={{
							name: "Database",
							path: "/database",
						}}
					/>
				),
				path: ":engineId",
				children: [
					{
						path: "workbench",
						element: <DatabaseWorkbenchPage />,
					},
					{
						path: "*",
						element: (
							<EngineTabsLayout
								tabs={[
									{
										name: "Overview",
										path: "",
										restrict: [
											"READ_ONLY",
											"EDIT",
											"OWNER",
											"DISCOVERABLE",
										],
									},
									{
										name: "Usage",
										path: "usage",
										restrict: [
											"READ_ONLY",
											"EDIT",
											"OWNER",
										],
									},
									{
										name: "Ontology",
										path: "ontology",
										restrict: [
											"READ_ONLY",
											"EDIT",
											"OWNER",
										],
									},
									{
										name: "MCP",
										path: "mcp-usage",
										restrict: [
											"READ_ONLY",
											"EDIT",
											"OWNER",
										],
									},
									{
										name: "Activity Log",
										path: "activity",
										restrict: [
											"READ_ONLY",
											"EDIT",
											"OWNER",
										],
									},
									{
										name: "Metadata",
										path: "metadata",
										restrict: [
											"READ_ONLY",
											"EDIT",
											"OWNER",
										],
									},
									{
										name: "Access Control",
										path: "access-control",
										restrict: ["EDIT", "OWNER"],
									},
									{
										name: "Audit Trail",
										path: "audit",
										restrict: ["OWNER"],
									},
									{
										name: "Settings",
										path: "settings",
										restrict: ["OWNER", "EDIT"],
									},
									{
										name: "SMSS",
										path: "smss",
										restrict: ["OWNER"],
									},
								]}
							/>
						),
						children: [
							{ path: "", element: <EngineOverviewPage /> },
							{ path: "usage", element: <EngineUsagePage /> },
							{
								path: "ontology",
								element: <EngineDependenciesPage />,
							},
							// the tab was at dependencies; old links still land on it
							{
								path: "dependencies",
								element: (
									<Navigate
										to="../ontology"
										relative="path"
										replace
									/>
								),
							},
							{
								path: "mcp-usage",
								element: <EngineMcpUsagePage />,
							},
							{
								path: "activity",
								element: <EngineActivityPage />,
							},
							{
								path: "metadata",
								element: <EngineMetadataPage />,
							},
							{
								path: "access-control",
								element: <EngineSettingsPage />,
							},
							{
								path: "access-control/bulk-access-management",
								element: (
									<EngineSettingsPage view="BULK_ACCESS_MANAGEMENT" />
								),
							},
							{
								path: "access-control/effective-permissions",
								element: (
									<EngineSettingsPage view="EFFECTIVE" />
								),
							},
							buildEngineSettingsRoute(),
							{ path: "audit", element: <EngineAuditPage /> },
							{ path: "smss", element: <EngineSmssPage /> },
							{ path: "*", element: <Navigate to="." replace /> },
						],
					},
				],
			},
			{ path: "*", element: <Navigate to="." replace /> },
		],
	},
	// VECTOR
	{
		path: "vector",
		element: <Outlet />,
		children: [
			{
				path: "",
				element: (
					<EngineIndexPage
						name="Vector"
						path="vector"
						type="VECTOR"
						description="Knowledge repositories, also known as vector databases, enable fast retrieval of information and semantic search. Create knowledge repositories on the fly and connect them for simplified reuse across apps.  "
					/>
				),
			},
			{
				path: "new",
				lazy: async () => {
					const { VectorImport } = await import(
						"@/components/import/vector/vector-import"
					);
					return { element: <VectorImport name="Vector" /> };
				},
			},
			{
				element: (
					<EngineLayout
						catalog={{
							name: "Vector",
							path: "/vector",
						}}
					/>
				),
				path: ":engineId",
				children: [
					{
						path: "workbench",
						element: <VectorWorkbenchPage />,
					},
					{
						path: "*",
						element: (
							<EngineTabsLayout
								tabs={[
									{
										name: "Overview",
										path: "",
										restrict: [
											"READ_ONLY",
											"EDIT",
											"OWNER",
											"DISCOVERABLE",
										],
									},
									{
										name: "Usage",
										path: "usage",
										restrict: [
											"READ_ONLY",
											"EDIT",
											"OWNER",
										],
									},
									{
										name: "Ontology",
										path: "ontology",
										restrict: [
											"READ_ONLY",
											"EDIT",
											"OWNER",
										],
									},
									{
										name: "MCP",
										path: "mcp-usage",
										restrict: [
											"READ_ONLY",
											"EDIT",
											"OWNER",
										],
									},
									{
										name: "Activity Log",
										path: "activity",
										restrict: [
											"READ_ONLY",
											"EDIT",
											"OWNER",
										],
									},
									{
										name: "Access Control",
										path: "access-control",
										restrict: ["EDIT", "OWNER"],
									},
									{
										name: "Audit Trail",
										path: "audit",
										restrict: ["OWNER"],
									},
									{
										name: "Settings",
										path: "settings",
										restrict: ["OWNER", "EDIT"],
									},
									{
										name: "SMSS",
										path: "smss",
										restrict: ["OWNER"],
									},
								]}
							/>
						),
						children: [
							{ path: "", element: <EngineOverviewPage /> },
							{ path: "usage", element: <EngineUsagePage /> },
							{
								path: "ontology",
								element: <EngineDependenciesPage />,
							},
							// the tab was at dependencies; old links still land on it
							{
								path: "dependencies",
								element: (
									<Navigate
										to="../ontology"
										relative="path"
										replace
									/>
								),
							},
							{
								path: "mcp-usage",
								element: <EngineMcpUsagePage />,
							},
							{
								path: "activity",
								element: <EngineActivityPage />,
							},
							{
								path: "access-control",
								element: <EngineSettingsPage />,
							},
							{
								path: "access-control/bulk-access-management",
								element: (
									<EngineSettingsPage view="BULK_ACCESS_MANAGEMENT" />
								),
							},
							{
								path: "access-control/effective-permissions",
								element: (
									<EngineSettingsPage view="EFFECTIVE" />
								),
							},
							buildEngineSettingsRoute(),
							{ path: "audit", element: <EngineAuditPage /> },
							{ path: "smss", element: <EngineSmssPage /> },
							{ path: "*", element: <Navigate to="." replace /> },
						],
					},
				],
			},
			{ path: "*", element: <Navigate to="." replace /> },
		],
	},
	// STORAGE
	{
		path: "storage",
		element: <Outlet />,
		children: [
			{
				path: "",
				element: (
					<EngineIndexPage
						name="Storage"
						path="storage"
						type="STORAGE"
						description="Tapping into unstructured data (e.g., audio, video, images, code) is critical when training and using AI solutions. Our storage catalog enables integration with many industry-leading cloud storage solutions to effortlessly access a project's unstructured data."
					/>
				),
			},
			{
				path: "new",
				lazy: async () => {
					const { StorageImport } = await import(
						"@/components/import/storage/storage-import"
					);
					return { element: <StorageImport name="Storage" /> };
				},
			},
			{
				element: (
					<EngineLayout
						catalog={{
							name: "Storage",
							path: "/storage",
						}}
					/>
				),
				path: ":engineId",
				children: [
					{
						path: "workbench",
						element: <StorageWorkbenchPage />,
					},
					{
						path: "*",
						element: (
							<EngineTabsLayout
								tabs={[
									{
										name: "Overview",
										path: "",
										restrict: [
											"READ_ONLY",
											"EDIT",
											"OWNER",
											"DISCOVERABLE",
										],
									},
									{
										name: "Usage",
										path: "usage",
										restrict: [
											"READ_ONLY",
											"EDIT",
											"OWNER",
										],
									},
									{
										name: "Ontology",
										path: "ontology",
										restrict: [
											"READ_ONLY",
											"EDIT",
											"OWNER",
										],
									},
									{
										name: "MCP",
										path: "mcp-usage",
										restrict: [
											"READ_ONLY",
											"EDIT",
											"OWNER",
										],
									},
									{
										name: "Activity Log",
										path: "activity",
										restrict: [
											"READ_ONLY",
											"EDIT",
											"OWNER",
										],
									},
									{
										name: "Access Control",
										path: "access-control",
										restrict: ["EDIT", "OWNER"],
									},
									{
										name: "Audit Trail",
										path: "audit",
										restrict: ["OWNER"],
									},
									{
										name: "Settings",
										path: "settings",
										restrict: ["OWNER", "EDIT"],
									},
									{
										name: "SMSS",
										path: "smss",
										restrict: ["OWNER"],
									},
								]}
							/>
						),
						children: [
							{ path: "", element: <EngineOverviewPage /> },
							{ path: "usage", element: <EngineUsagePage /> },
							{
								path: "ontology",
								element: <EngineDependenciesPage />,
							},
							// the tab was at dependencies; old links still land on it
							{
								path: "dependencies",
								element: (
									<Navigate
										to="../ontology"
										relative="path"
										replace
									/>
								),
							},
							{
								path: "mcp-usage",
								element: <EngineMcpUsagePage />,
							},
							{
								path: "activity",
								element: <EngineActivityPage />,
							},
							{
								path: "access-control",
								element: <EngineSettingsPage />,
							},
							{
								path: "access-control/bulk-access-management",
								element: (
									<EngineSettingsPage view="BULK_ACCESS_MANAGEMENT" />
								),
							},
							{
								path: "access-control/effective-permissions",
								element: (
									<EngineSettingsPage view="EFFECTIVE" />
								),
							},
							buildEngineSettingsRoute(),
							{ path: "audit", element: <EngineAuditPage /> },
							{ path: "smss", element: <EngineSmssPage /> },
							{ path: "*", element: <Navigate to="." replace /> },
						],
					},
				],
			},
			{ path: "*", element: <Navigate to="." replace /> },
		],
	},
	// GUARDRAIL
	{
		path: "guardrail",
		element: <Outlet />,
		children: [
			{
				path: "",
				element: (
					<EngineIndexPage
						name="Guardrail"
						path="guardrail"
						type="GUARDRAIL"
						description="Guardrail Catalog is a centralized hub for managing and deploying guardrails that ensure safety, compliance, and reliability across the platform. It provides ready-to-use options like Gliner and Detoxify, and supports custom guardrail uploads via ZIP files, enabling consistent, secure, and scalable interactions."
					/>
				),
			},
			{
				path: "new",
				lazy: async () => {
					const { GuardrailImport } = await import(
						"@/components/import/guardrail/guardrail-import"
					);
					return { element: <GuardrailImport name="Guardrail" /> };
				},
			},
			{
				element: (
					<EngineLayout
						catalog={{
							name: "Guardrail",
							path: "/guardrail",
						}}
					/>
				),
				path: ":engineId",
				children: [
					{
						path: "workbench",
						element: <GuardrailWorkbenchPage />,
					},
					{
						path: "*",
						element: (
							<EngineTabsLayout
								tabs={[
									{
										name: "Overview",
										path: "",
										restrict: [
											"READ_ONLY",
											"EDIT",
											"OWNER",
											"DISCOVERABLE",
										],
									},
									{
										name: "Usage",
										path: "usage",
										restrict: [
											"READ_ONLY",
											"EDIT",
											"OWNER",
										],
									},
									{
										name: "Ontology",
										path: "ontology",
										restrict: [
											"READ_ONLY",
											"EDIT",
											"OWNER",
										],
									},
									{
										name: "Activity Log",
										path: "activity",
										restrict: [
											"READ_ONLY",
											"EDIT",
											"OWNER",
										],
									},
									{
										name: "Access Control",
										path: "access-control",
										restrict: ["EDIT", "OWNER"],
									},
									{
										name: "Audit Trail",
										path: "audit",
										restrict: ["OWNER"],
									},
									{
										name: "Settings",
										path: "settings",
										restrict: ["OWNER", "EDIT"],
									},
									{
										name: "SMSS",
										path: "smss",
										restrict: ["OWNER"],
									},
								]}
							/>
						),
						children: [
							{ path: "", element: <EngineOverviewPage /> },
							{ path: "usage", element: <EngineUsagePage /> },
							{
								path: "ontology",
								element: <EngineDependenciesPage />,
							},
							// the tab was at dependencies; old links still land on it
							{
								path: "dependencies",
								element: (
									<Navigate
										to="../ontology"
										relative="path"
										replace
									/>
								),
							},
							{
								path: "activity",
								element: <EngineActivityPage />,
							},
							{
								path: "access-control",
								element: <EngineSettingsPage />,
							},
							{
								path: "access-control/bulk-access-management",
								element: (
									<EngineSettingsPage view="BULK_ACCESS_MANAGEMENT" />
								),
							},
							{
								path: "access-control/effective-permissions",
								element: (
									<EngineSettingsPage view="EFFECTIVE" />
								),
							},
							buildEngineSettingsRoute(),
							{ path: "audit", element: <EngineAuditPage /> },
							{ path: "smss", element: <EngineSmssPage /> },
							{ path: "*", element: <Navigate to="." replace /> },
						],
					},
				],
			},
			{ path: "*", element: <Navigate to="." replace /> },
		],
	},
];
