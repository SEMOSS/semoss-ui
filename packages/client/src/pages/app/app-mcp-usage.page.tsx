import { Wrench } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useSessionInsight } from "@semoss/sdk/react";
import { Badge } from "@semoss/ui/badge";
import { Spinner } from "@semoss/ui/spinner";
import { toast } from "@semoss/ui/toast";
import { H4 } from "@semoss/ui/typography";
import { getErrorMessage } from "@semoss/utility/error";
import { McpUsage } from "@/components/shared/mcp-usage";
import { RemoteMcpConnection } from "@/components/shared/remote-mcp-connection";
import { SettingsContext } from "@/contexts/settings-context";
import { useProject } from "@/hooks/use-project";

interface MCPToolInputProperty {
	title?: string;
	description?: string;
	type?: string;
}

interface MCPToolDefinition {
	name: string;
	title?: string;
	description?: string;
	inputSchema?: {
		properties?: Record<string, MCPToolInputProperty>;
		required?: string[];
	};
}

interface MCPToolsPixelResponse {
	pixelReturn?: {
		operationType?: string[] | string;
		output?:
			| {
					tools?: MCPToolDefinition[];
			  }
			| string;
	}[];
}

const hasPixelError = (operationType?: string[] | string): boolean => {
	if (Array.isArray(operationType)) {
		return operationType.includes("ERROR");
	}
	if (typeof operationType === "string") {
		return operationType.includes("ERROR");
	}
	return false;
};

interface AppMcpUsagePageProps {
	/**
	 * Whether to offer the remote MCP connection editor, which repoints this
	 * project's MCP at an external endpoint. Defaults to true; pass false where
	 * the project serves its own tools and repointing it makes no sense (skills).
	 */
	showRemoteConnection?: boolean;
}

/**
 * A project's MCP tab: the MCP tools the project serves, how to connect to
 * them and, where offered, the remote MCP connection. Serves apps and skills.
 */
export const AppMcpUsagePage = ({
	showRemoteConnection = true,
}: AppMcpUsagePageProps = {}) => {
	const { project, type } = useProject();
	const { run: runPixel } = useSessionInsight();

	// the same page serves the app and skill catalogs, so name what the reader
	// is actually looking at
	const entityLabel = type === "SKILL" ? "skill" : "app";

	const [mcpTools, setMcpTools] = useState<MCPToolDefinition[]>([]);
	const [mcpToolsLoading, setMcpToolsLoading] = useState(false);
	const [mcpToolsError, setMcpToolsError] = useState("");

	const fetchMcpTools = useCallback(
		async (projectId: string) => {
			setMcpToolsLoading(true);
			setMcpToolsError("");

			try {
				const response = (await runPixel(
					`GetMCPTools(project="${projectId}")`,
				)) as MCPToolsPixelResponse;

				const result = response?.pixelReturn?.[0];
				if (hasPixelError(result?.operationType)) {
					const errorMessage =
						typeof result?.output === "string"
							? result.output
							: "Unable to load MCP tools.";
					setMcpTools([]);
					setMcpToolsError(errorMessage);
					return;
				}

				const output = result?.output;
				const tools =
					typeof output === "object" && output !== null
						? output.tools
						: undefined;
				setMcpTools(Array.isArray(tools) ? tools : []);
			} catch (error) {
				const message = getErrorMessage(
					error,
					"Unable to load MCP tools.",
				);
				setMcpTools([]);
				setMcpToolsError(message);
				toast.add({ title: message, type: "error" });
			} finally {
				setMcpToolsLoading(false);
			}
		},
		[runPixel],
	);

	useEffect(() => {
		if (!project.project_id) {
			return;
		}
		fetchMcpTools(project.project_id);
	}, [project.project_id, fetchMcpTools]);

	return (
		<SettingsContext.Provider value={{ adminMode: false }}>
			<div className="space-y-6">
				<div className="border-base rounded-2xl border p-6 shadow-xs">
					<div className="mb-4">
						<H4>Available Tools</H4>
						<p className="text-muted-foreground text-sm">
							These MCP tools are currently exposed by this{" "}
							{entityLabel}.
						</p>
					</div>

					{mcpToolsLoading && (
						<div className="text-muted-foreground flex items-center gap-2 text-sm">
							<Spinner className="size-4" />
							Loading tools...
						</div>
					)}

					{!mcpToolsLoading && !!mcpToolsError && (
						<div className="border-destructive/40 bg-destructive/5 rounded-xl border p-4">
							<p className="text-destructive text-sm font-medium">
								Unable to load tools
							</p>
							<p className="text-muted-foreground mt-1 text-sm">
								{mcpToolsError}
							</p>
						</div>
					)}

					{!mcpToolsLoading &&
						!mcpToolsError &&
						mcpTools.length === 0 && (
							<div className="border-base/70 bg-muted/20 rounded-xl border border-dashed p-8 text-center">
								<div className="bg-muted mx-auto mb-3 flex size-10 items-center justify-center rounded-full">
									<Wrench className="text-muted-foreground size-5" />
								</div>
								<p className="text-sm font-medium">
									No tools available
								</p>
								<p className="text-muted-foreground mt-1 text-sm">
									This {entityLabel} does not currently expose
									MCP tools.
								</p>
							</div>
						)}

					{!mcpToolsLoading &&
						!mcpToolsError &&
						mcpTools.length > 0 && (
							<div className="space-y-3">
								{mcpTools.map((tool) => {
									const toolTitle = tool.title || tool.name;
									const inputProperties =
										tool.inputSchema?.properties || {};
									const requiredInputs =
										tool.inputSchema?.required || [];
									const inputEntries =
										Object.entries(inputProperties);

									return (
										<div
											key={`${tool.name}-${toolTitle}`}
											className="border-base/80 rounded-xl border p-4"
										>
											<div className="flex items-start gap-3">
												<Wrench className="text-muted-foreground mt-1 size-4 shrink-0" />
												<div className="min-w-0 flex-1">
													<H4 className="leading-tight">
														{toolTitle}
													</H4>
													<p className="text-muted-foreground mt-1 text-sm whitespace-pre-line">
														{tool.description ||
															"No description available."}
													</p>
												</div>
											</div>

											{inputEntries.length > 0 && (
												<details className="border-base/70 bg-muted/20 mt-3 rounded-lg border border-dashed p-3">
													<summary className="cursor-pointer text-sm font-medium">
														View input parameters (
														{inputEntries.length})
													</summary>
													<div className="mt-3 space-y-2">
														{inputEntries.map(
															([
																inputName,
																inputConfig,
															]) => (
																<div
																	key={`${tool.name}-${inputName}`}
																	className="bg-background rounded-md p-3"
																>
																	<div className="flex flex-wrap items-center gap-2">
																		<code className="bg-muted rounded px-1.5 py-0.5 text-xs">
																			{
																				inputName
																			}
																		</code>
																		{inputConfig.type && (
																			<Badge variant="outline">
																				{
																					inputConfig.type
																				}
																			</Badge>
																		)}
																		{requiredInputs.includes(
																			inputName,
																		) && (
																			<Badge variant="secondary">
																				Required
																			</Badge>
																		)}
																	</div>
																	{inputConfig.description && (
																		<p className="text-muted-foreground mt-1 text-sm">
																			{
																				inputConfig.description
																			}
																		</p>
																	)}
																</div>
															),
														)}
													</div>
												</details>
											)}
										</div>
									);
								})}
							</div>
						)}
				</div>

				{showRemoteConnection && !!project.project_id && (
					<RemoteMcpConnection
						projectId={project.project_id}
						onChange={() => fetchMcpTools(project.project_id)}
					/>
				)}

				<McpUsage
					id={project.project_id}
					name={
						project?.project_display_name || project?.project_name
					}
				/>
			</div>
		</SettingsContext.Provider>
	);
};
