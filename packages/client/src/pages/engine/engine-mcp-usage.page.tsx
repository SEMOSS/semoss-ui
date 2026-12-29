import { Hammer, Wrench } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useSessionInsight } from "@semoss/sdk/react";
import { Alert, AlertDescription, AlertTitle } from "@semoss/ui/alert";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import {
	Empty,
	EmptyContent,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from "@semoss/ui/empty";
import { Spinner } from "@semoss/ui/spinner";
import { toast } from "@semoss/ui/toast";
import { H4 } from "@semoss/ui/typography";
import { getErrorMessage } from "@semoss/utility/error";
import { McpUsage } from "@/components/shared/mcp-usage";
import { useEngine } from "@/hooks/useEngine";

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

/**
 * Render MCP tool listing and connection instructions for an engine.
 */
export const EngineMcpUsagePage = () => {
	const { engine, permission } = useEngine();
	const { run: runPixel } = useSessionInsight();
	const [mcpTools, setMcpTools] = useState<MCPToolDefinition[]>([]);
	const [mcpToolsLoading, setMcpToolsLoading] = useState(false);
	const [mcpToolsError, setMcpToolsError] = useState("");
	const [generatingMCP, setGeneratingMCP] = useState(false);
	const [openGenerateMcpDialog, setOpenGenerateMcpDialog] = useState(false);
	const canGenerateMCP = permission === "OWNER" || permission === "EDIT";

	const fetchMcpTools = useCallback(
		async (engineId: string) => {
			setMcpToolsLoading(true);
			setMcpToolsError("");

			try {
				const response = (await runPixel(
					`GetMCPTools(engine=["${engineId}"]);`,
				)) as MCPToolsPixelResponse;

				const result = response?.pixelReturn?.[0];
				if (hasPixelError(result?.operationType)) {
					const errorMessage =
						typeof result?.output === "string"
							? result.output
							: "Unable to load MCP tools for this engine.";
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
					"Unable to load MCP tools for this engine.",
				);
				setMcpTools([]);
				setMcpToolsError(message);
			} finally {
				setMcpToolsLoading(false);
			}
		},
		[runPixel],
	);

	useEffect(() => {
		if (!engine.engine_id) {
			return;
		}

		fetchMcpTools(engine.engine_id);
	}, [engine.engine_id, fetchMcpTools]);

	const handleMCPClick = async () => {
		setGeneratingMCP(true);
		try {
			const pixel = `MakeEngineMCP(engine="${engine.engine_id}");`;
			const { pixelReturn } = await runPixel(pixel);

			if (pixelReturn[0].operationType.includes("ERROR")) {
				throw pixelReturn[0].output as string;
			}

			toast.add({ title: "MCP generated", type: "success" });
			fetchMcpTools(engine.engine_id);
		} catch (error) {
			toast.add({ title: error as string, type: "error" });
		} finally {
			setGeneratingMCP(false);
		}
	};

	return (
		<div className="space-y-6">
			{canGenerateMCP && (
				<div className="flex flex-wrap items-center justify-between gap-3">
					<div>
						<h3 className="text-base font-medium">
							MCP Generation
						</h3>
						<p className="text-muted-foreground text-sm">
							Generate default tools and connect to this engine as
							an MCP server.
						</p>
					</div>
					<Button
						variant="outline"
						onClick={() => setOpenGenerateMcpDialog(true)}
						data-testid="make-mcp-btn"
						disabled={generatingMCP}
					>
						<div className="flex flex-row items-center">
							{generatingMCP ? (
								<Spinner className="mr-2 size-4" />
							) : (
								<Hammer className="mr-2 size-4" />
							)}
							{generatingMCP ? "Processing..." : "Generate MCP"}
						</div>
					</Button>
				</div>
			)}

			{canGenerateMCP && (
				<Dialog
					open={openGenerateMcpDialog}
					onOpenChange={setOpenGenerateMcpDialog}
				>
					<DialogContent>
						<DialogHeader>
							<DialogTitle className="text-base leading-6 font-medium">
								Generate MCP
							</DialogTitle>
							<DialogDescription>
								This will generate a default MCP for this
								engine. Current MCP Tools will be replaced. Do
								you want to proceed?
							</DialogDescription>
						</DialogHeader>
						<DialogFooter>
							<Button
								variant="outline"
								onClick={() => setOpenGenerateMcpDialog(false)}
								disabled={generatingMCP}
							>
								No
							</Button>
							<Button
								onClick={async () => {
									await handleMCPClick();
									setOpenGenerateMcpDialog(false);
								}}
								disabled={generatingMCP}
							>
								Yes
							</Button>
						</DialogFooter>
					</DialogContent>
				</Dialog>
			)}

			<div className="flex flex-col gap-4">
				<div>
					<h3 className="text-base font-medium">Available Tools</h3>
					<p className="text-muted-foreground text-sm">
						These MCP tools are currently exposed by this engine.
					</p>
				</div>

				{mcpToolsLoading && (
					<div className="text-muted-foreground flex items-center gap-2 text-sm">
						<Spinner className="size-4" />
						Loading tools...
					</div>
				)}

				{!mcpToolsLoading && !!mcpToolsError && (
					<Alert variant="destructive">
						<AlertTitle>Unable to load tools</AlertTitle>
						<AlertDescription>{mcpToolsError}</AlertDescription>
					</Alert>
				)}

				{!mcpToolsLoading &&
					!mcpToolsError &&
					mcpTools.length === 0 && (
						<Empty variant="border">
							<EmptyHeader>
								<EmptyMedia variant="icon">
									<Wrench />
								</EmptyMedia>
								<EmptyTitle>No tools available</EmptyTitle>
								<EmptyDescription>
									This engine does not currently expose MCP
									tools.
								</EmptyDescription>
							</EmptyHeader>
							{canGenerateMCP ? (
								<EmptyContent>
									<Button
										size="sm"
										onClick={() =>
											setOpenGenerateMcpDialog(true)
										}
										disabled={generatingMCP}
									>
										Generate MCP
									</Button>
								</EmptyContent>
							) : null}
						</Empty>
					)}

				{!mcpToolsLoading && !mcpToolsError && mcpTools.length > 0 && (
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
									className="border-edge rounded-2xl border p-4"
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
										<details className="border-input bg-secondary mt-3 rounded-xl border border-dashed p-3">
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
															className="bg-card rounded-lg p-3"
														>
															<div className="flex flex-wrap items-center gap-2">
																<code className="bg-muted rounded px-1.5 py-0.5 text-xs">
																	{inputName}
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

			<McpUsage
				id={engine.engine_id}
				name={engine.engine_display_name || engine.engine_name}
			/>
		</div>
	);
};
