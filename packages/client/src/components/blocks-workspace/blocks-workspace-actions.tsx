// biome-ignore-all lint/correctness/useExhaustiveDependencies: TODO
import { Bot, Eye, Save, Share2 } from "lucide-react";
import { observer } from "mobx-react-lite";
import { useEffect, useState } from "react";
import { type SerializedState, useBlocks } from "@semoss/renderer";
import { runPixel, useSessionInsight } from "@semoss/sdk/react";
import { Button } from "@semoss/ui/button";
import { Dialog, DialogContent } from "@semoss/ui/dialog";
import { toast } from "@semoss/ui/toast";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { getErrorMessage } from "@semoss/utility/error";
import { isRecord } from "@semoss/utility/object";
import { ShareAppDialog } from "@/components/ui/share/share-app-dialog";
import { PreviewDialog } from "@/components/workspace/preview-dialog";
import { useProject } from "@/hooks/use-project";
import { useWorkspace } from "@/hooks/useWorkspace";
import { LLMSelectDialog } from "../llms/llm-select-dialog";

/**
 * The blocks workspace's header actions: pick the agent's model, preview, share
 * and save the app. Ctrl or Command + S also saves.
 */
export const BlocksWorkspaceActions = observer(() => {
	const { state } = useBlocks();

	const { run: sessionRunPixel } = useSessionInsight();
	const { workspace } = useWorkspace();
	const { permission, project } = useProject();

	const [shareOpen, setShareOpen] = useState(false);
	const [shareDiffs, setShareDiffs] = useState(false);
	const [modelList, setModelList] = useState<Record<string, string>[]>([]);
	const [modelDialogOpen, setModelDialogOpen] = useState(false);
	const [previewState, setPreviewState] = useState<SerializedState | null>(
		null,
	);
	const [previewDialogOpen, setPreviewDialogOpen] = useState(false);

	const removePageIdsFromURL = () => {
		const url = window.location.href;
		const pages = state.getAllBlocksOfType("page").map((page) => page.id);
		const matchedSubstring = pages.find((sub) => url.includes(sub));
		if (matchedSubstring) {
			const cleanedUrl = matchedSubstring
				? url.replace(matchedSubstring, "").replace(/\/+$/, "") // remove trailing slash if left
				: url;
			window.location.href = cleanedUrl;
		}
	};
	/**
	 * Select default model
	 * TODO: We should probably just make this call in workspace so it persists across app
	 */
	const selectModel = async () => {
		let modelList: Record<string, string>[] = [];
		if (permission === "OWNER" || permission === "EDIT") {
			const pixel = `MyEngines(engineTypes=["MODEL"])`;
			const res = await runPixel(pixel);

			const list = res.pixelReturn[0].output as Array<{
				engine_subtype: string;
				engine_type: string;
				engine_name: string;
				engine_id: string;
			}>;

			modelList = list.map((model) => {
				return {
					label: model.engine_name,
					value: model.engine_id,
				};
			});
		}
		setModelList(modelList);
		setModelDialogOpen(true);
	};

	/**
	 * Preview the current App
	 */
	const previewApp = () => {
		try {
			//before entering preview, remove page id's from the url if any exsist
			removePageIdsFromURL();
			// get the current state
			const json = state.toJSON();

			setPreviewState(json);
			setPreviewDialogOpen(true);
		} catch (e) {
			console.error(e);
			toast.add({ title: getErrorMessage(e), type: "error" });
		}
	};

	/**
	 * Save the current app
	 */
	const saveApp = async () => {
		// turn on loading
		workspace.setLoading(true);

		// convert the state to json
		const json = state.toJSON();

		// remove the visual from the json
		Object.keys(json?.blocks).forEach((key) => {
			if (key.startsWith("e-chart")) {
				const option = json?.blocks[key]?.data?.option;
				if (isRecord(option) && option.visual) {
					option.visual = false;
				}
			}
		});
		try {
			// save the json
			const { errors } = await sessionRunPixel<[true]>(
				`SaveAppBlocksJson(project=["${
					project.project_id
				}"], json=["<encode>${JSON.stringify(json)}</encode>"]);`,
			);

			if (errors.length > 0) {
				throw new Error(errors.join(""));
			}

			toast.add({
				title: "Save successful! Make sure to double-check your changes for correctness",
				type: "success",
			});
		} catch (e) {
			console.error(e);
			toast.add({ title: getErrorMessage(e), type: "error" });
		} finally {
			// turn of loading
			workspace.setLoading(false);
		}
	};

	/**
	 * Share the current App
	 */
	const shareApp = async () => {
		// turn on loading
		workspace.setLoading(true);

		try {
			let isChanged = false;

			// only get the json if the user can edit
			if (permission === "OWNER" || permission === "EDIT") {
				const { pixelReturn, errors } = await sessionRunPixel<[true]>(
					`GetAppBlocksJson ( project=['${project.project_id}']);`,
				);

				if (errors.length > 0) {
					throw new Error(errors.join(""));
				}

				const { output } = pixelReturn[0];

				// TODO: Do we want a better way to check if it is changed
				isChanged =
					JSON.stringify(output) !== JSON.stringify(state.toJSON());
			}

			setShareDiffs(isChanged);
			setShareOpen(true);
		} catch (e) {
			console.error(e);
			toast.add({ title: getErrorMessage(e), type: "error" });
		} finally {
			// turn of loading
			workspace.setLoading(false);
		}
	};

	useEffect(() => {
		/**
		 * Trigger save on ctrl + s or command + s
		 */
		const onDocumentKeydown = (event: KeyboardEvent) => {
			if ((event.ctrlKey || event.metaKey) && event.key === "s") {
				event.preventDefault();
				saveApp();
			}
		};

		// attach the event listener
		document.addEventListener("keydown", onDocumentKeydown);

		// remove the event listener
		return () => {
			document.removeEventListener("keydown", onDocumentKeydown);
		};
	}, []);

	return (
		<div className="flex flex-row items-center gap-1">
			<Tooltip>
				<TooltipTrigger
					render={
						<Button
							aria-label={"Modal Selection"}
							variant="ghost"
							size="icon-sm"
							onClick={() => {
								selectModel();
							}}
						/>
					}
				>
					<Bot
						className={`size-4 ${workspace.agentModelEngine ? "text-primary" : "text-muted-foreground"}`}
					/>
				</TooltipTrigger>
				<TooltipContent>Modal Selection</TooltipContent>
			</Tooltip>
			<Tooltip>
				<TooltipTrigger
					render={
						<Button
							aria-label={"Preview App"}
							variant="ghost"
							size="icon-sm"
							onClick={() => {
								previewApp();
							}}
						/>
					}
				>
					<Eye className="h-[1em] w-[1em]" />
				</TooltipTrigger>
				<TooltipContent>Preview App</TooltipContent>
			</Tooltip>
			<Tooltip>
				<TooltipTrigger
					render={
						<Button
							aria-label={"Share App"}
							variant="ghost"
							size="icon-sm"
							onClick={() => {
								shareApp();
							}}
						/>
					}
				>
					<Share2 className="size-4" />
				</TooltipTrigger>
				<TooltipContent>Share App</TooltipContent>
			</Tooltip>
			<Tooltip>
				<TooltipTrigger
					render={
						<Button
							aria-label={"Save App (ctrl/command + s)"}
							variant="ghost"
							size="icon-sm"
							onClick={() => {
								saveApp();
							}}
						/>
					}
				>
					<Save className="size-4" />
				</TooltipTrigger>
				<TooltipContent>Save App (ctrl/command + s)</TooltipContent>
			</Tooltip>

			<ShareAppDialog
				appId={project.project_id}
				open={shareOpen}
				onOpenChange={setShareOpen}
				hasUnsavedChanges={shareDiffs}
			/>

			<Dialog
				open={modelDialogOpen}
				onOpenChange={(o) => !o && setModelDialogOpen(false)}
			>
				<DialogContent showCloseButton={false} className="max-w-sm p-0">
					<LLMSelectDialog
						llmList={modelList}
						selectedLLM={workspace.agentModelEngine || ""}
						onSelect={(id: string) => {
							workspace.setAgentModelEngine(id);
						}}
						onClose={() => setModelDialogOpen(false)}
					/>
				</DialogContent>
			</Dialog>

			<Dialog
				open={previewDialogOpen}
				onOpenChange={(o) => !o && setPreviewDialogOpen(false)}
			>
				<DialogContent
					aria-describedby={undefined}
					className="max-w-3xl p-0"
				>
					{previewState ? (
						<PreviewDialog
							state={previewState}
							onClose={() => setPreviewDialogOpen(false)}
						/>
					) : null}
				</DialogContent>
			</Dialog>
		</div>
	);
});
