import { SendIcon } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
	getRestEngineInfo,
	type RestEngineDraft,
	RestEngineEditor,
	restEngineDraftFromInfo,
	sendSavedRestEngine,
	updateRestEngine,
	validateRestEngineDraft,
} from "@semoss/automation";
import { Button, H4, Small, toast } from "@semoss/ui/next";
import type { WorkbenchPanelConfig } from "@semoss/workbench";
import { useEngine } from "@/hooks";

/**
 * Where a REST engine's call is changed: its address, sign-in, method, path,
 * query, headers and body, with a way to send the saved call. Automations that
 * use the engine pick it up the next time they run.
 */
const RestRequestPanel = () => {
	const { engine, refresh } = useEngine();
	const engineId = engine.engine_id;
	const [draft, setDraft] = useState<RestEngineDraft | null>(null);
	const [saved, setSaved] = useState("");
	const [legacy, setLegacy] = useState(false);
	const [loadError, setLoadError] = useState<string | null>(null);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const load = useCallback(async () => {
		setLoadError(null);
		try {
			const info = await getRestEngineInfo(engineId);
			const next = restEngineDraftFromInfo(info);
			setDraft(next);
			setSaved(JSON.stringify(next));
			setLegacy(info.legacy);
		} catch (caught) {
			setLoadError(
				caught instanceof Error ? caught.message : String(caught),
			);
		}
	}, [engineId]);

	useEffect(() => {
		void load();
	}, [load]);

	const dirty = useMemo(
		() => draft !== null && JSON.stringify(draft) !== saved,
		[draft, saved],
	);

	if (loadError) {
		return (
			<Small role="alert" className="text-destructive">
				{loadError}
			</Small>
		);
	}
	if (!draft) {
		return (
			<Small className="text-muted-foreground">Loading the call…</Small>
		);
	}

	const problem = validateRestEngineDraft(draft, true);
	const save = async () => {
		setSaving(true);
		setError(null);
		try {
			await updateRestEngine(engineId, draft);
			toast.success("Saved");
			await load();
			refresh();
		} catch (caught) {
			setError(caught instanceof Error ? caught.message : String(caught));
		} finally {
			setSaving(false);
		}
	};

	return (
		<div
			className="flex h-full flex-col gap-4 overflow-auto p-4"
			data-testid="engine-request"
		>
			<div className="flex flex-col gap-1">
				<H4 className="font-medium">Request</H4>
				<p className="text-muted-foreground text-sm">
					The call this engine makes. Automations, agents and the
					function node supply only the values for its{" "}
					{"{{parameters}}"}.
				</p>
			</div>
			{legacy && (
				<output className="text-muted-foreground flex flex-col gap-1 text-sm">
					<span>
						This engine was created before requests could be edited
						here and still works as it always has. Saving it stores
						the call in the new format, which behaves differently:
						only the parameters below are sent, and the response is
						returned with its status.
					</span>
					{(draft.optionalParameters?.length ?? 0) > 0 && (
						<span>
							{draft.optionalParameters?.join(", ")} used to be
							optional. Saving makes each one required unless you
							give it a default on the Parameters tab.
						</span>
					)}
					{(draft.droppedHeaders?.length ?? 0) > 0 && (
						<span>
							Its {draft.droppedHeaders?.join(", ")} header holds
							a credential that is not shown. Saving removes it,
							so set the credential under Authentication first.
						</span>
					)}
				</output>
			)}
			<RestEngineEditor
				draft={draft}
				onChange={setDraft}
				engineId={engineId}
				onTest={(values) => sendSavedRestEngine(engineId, values)}
			/>
			{dirty && (
				<Small className="text-muted-foreground">
					You have unsaved changes. Send uses the engine as last
					saved.
				</Small>
			)}
			{error && (
				<Small role="alert" className="text-destructive">
					{error}
				</Small>
			)}
			<div className="flex gap-2">
				<Button
					type="button"
					disabled={saving || !dirty || problem !== null}
					title={problem ?? undefined}
					onClick={save}
				>
					{saving ? "Saving…" : "Save changes"}
				</Button>
				<Button
					type="button"
					variant="outline"
					disabled={saving || !dirty}
					onClick={() => void load()}
				>
					Discard changes
				</Button>
			</div>
		</div>
	);
};

/**
 * Blueprint for the REST request panel. keepAlive: unsaved edits and the last
 * response are local state a user would miss after a tab switch.
 *
 * @name REST_REQUEST_PANEL
 */
export const REST_REQUEST_PANEL: WorkbenchPanelConfig = {
	name: "Request",
	helpText: "The call this REST engine makes",
	icon: ({ className }) => <SendIcon className={className} />,
	canClose: false,
	canRename: false,
	mount: "keepAlive",
	content: RestRequestPanel,
};
