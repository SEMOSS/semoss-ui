import { useState } from "react";
import {
	createRestEngine,
	emptyRestEngineDraft,
	RestEngineEditor,
	validateRestEngineDraft,
} from "@semoss/automation";
import { Button, H4, Small, toast } from "@semoss/ui/next";
import { useNavigate } from "@/hooks/useNavigate";

/**
 * Creates a REST engine: one reusable call with `{{placeholders}}` for the
 * values that change. This is the one editor for a REST engine's call;
 * automations only pick the engine and give values for its parameters.
 */
export const RestEngineCreate = () => {
	const navigate = useNavigate();
	const [draft, setDraft] = useState(emptyRestEngineDraft);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const problem = validateRestEngineDraft(draft);

	const create = async () => {
		setSaving(true);
		setError(null);
		try {
			const created = await createRestEngine(draft);
			toast.success("Successfully added function to catalog");
			navigate(`/function/${created.engineId}/workbench`);
		} catch (caught) {
			setError(caught instanceof Error ? caught.message : String(caught));
		} finally {
			setSaving(false);
		}
	};

	return (
		<div className="flex flex-col gap-4" data-testid="rest-engine-create">
			<div className="flex flex-col gap-1">
				<H4 className="font-medium">REST engine</H4>
				<p className="text-muted-foreground text-sm">
					Define one reusable call. Write {"{{name}}"} wherever a
					value should change; automations, agents and the function
					node then only supply those values. You can send the call
					once it is created.
				</p>
			</div>
			<RestEngineEditor draft={draft} onChange={setDraft} />
			{error && (
				<Small role="alert" className="text-destructive">
					{error}
				</Small>
			)}
			<div>
				<Button
					type="button"
					disabled={saving || problem !== null}
					title={problem ?? undefined}
					onClick={create}
				>
					{saving ? "Creating…" : "Create engine"}
				</Button>
			</div>
		</div>
	);
};
