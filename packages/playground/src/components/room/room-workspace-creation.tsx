import { observer } from "mobx-react-lite";
import { useTranslation } from "@semoss/i18n";
import { getResourceNameError } from "@semoss/sdk";
import { CatalogNewFormInput } from "@semoss/shared";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Button } from "@semoss/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import { Form, FormTextarea, useForm, z, zodResolver } from "@semoss/ui/form";
import { Spinner } from "@semoss/ui/spinner";
import { toast } from "@semoss/ui/toast";
import { getErrorMessage } from "@semoss/utility/error";
import { getAddedSkills } from "@/features/room-skills/room-skills";
import { useChat } from "@/hooks";
import type { MCPConfig, SkillConfig } from "@/types";

interface SaveWorkspaceDialogProps {
	/** System prompt/instructions to save. */
	systemPrompt: string;
	/** MCPs to include in the saved agent. */
	mcps: MCPConfig[];
	/** Skills attached to the room, to include in the saved agent. */
	skills: SkillConfig[];
	/** The room's agent, whose own skills the saved agent gets as well. */
	agentId?: string;
	/** Whether the dialog is open; Publish as Agent opens it. */
	open: boolean;
	/** Called as the dialog opens or closes. */
	onOpenChange: (open: boolean) => void;
}

/**
 * Publishes the room's instructions, tools, and skills as a new agent. The
 * room's tools already include its agent's; the agent's own skills are read
 * when it is published. The toolbox the room keeps in its own folder stays with
 * the room, and skills the user cannot open are left out and named.
 */
export const SaveWorkspaceDialog = observer(
	({
		systemPrompt,
		mcps,
		skills,
		agentId,
		open,
		onOpenChange,
	}: SaveWorkspaceDialogProps) => {
		const { chat } = useChat();
		const { t } = useTranslation("room");
		const form = useForm({
			resolver: zodResolver(
				z.object({
					name: z
						.string()
						.trim()
						.min(1, t("workspace.nameRequired"))
						// a new agent's name follows the backend's name rule
						.superRefine((name, ctx) => {
							const message = name
								? getResourceNameError(name)
								: null;
							if (message)
								ctx.addIssue({ code: "custom", message });
						}),
					description: z.string(),
				}),
			),
			defaultValues: { name: "", description: "" },
		});
		const isLoading = form.formState.isSubmitting;
		const close = () => {
			if (isLoading) return;
			onOpenChange(false);
			form.reset();
		};
		const save = async ({
			name,
			description,
		}: {
			name: string;
			description: string;
		}) => {
			form.clearErrors("root.server");
			let leftOut: SkillConfig[];
			try {
				const agentSkills = agentId
					? await chat.getAgentSkills(agentId)
					: [];
				const allSkills = [
					...agentSkills,
					...getAddedSkills(skills, agentSkills),
				];
				const viewable = await chat.getViewableSkills(allSkills);
				leftOut = allSkills.filter(
					({ id }) => !viewable.some((skill) => skill.id === id),
				);
				await chat.addWorkspace({
					name,
					description,
					system_prompt: systemPrompt,
					// the room's own toolbox has no catalog entry to publish
					mcp: mcps.filter((mcp) => !mcp.fromRoom),
					skills: viewable,
					prompts: [],
				});
			} catch (error) {
				form.setError("root.server", {
					message: t("workspace.publishError", {
						error: getErrorMessage(error),
					}),
				});
				return;
			}
			toast.add({
				type: "success",
				title: t("workspace.publishSuccess"),
				description:
					leftOut.length > 0
						? t("workspace.publishSkillsLeftOut", {
								names: leftOut
									.map((skill) => skill.name)
									.join(", "),
							})
						: undefined,
			});
			onOpenChange(false);
			form.reset();
		};
		return (
			<Dialog
				open={open}
				onOpenChange={(next) => {
					// nothing in the dialog opens it; only closing comes back
					if (!next) close();
				}}
			>
				<DialogContent
					className="max-h-[90dvh] overflow-y-auto"
					showCloseButton={!isLoading}
				>
					<DialogHeader>
						<DialogTitle>{t("workspace.publishTitle")}</DialogTitle>
						<DialogDescription>
							{t("workspace.publishDescription")}
						</DialogDescription>
					</DialogHeader>
					<Form
						form={form}
						onSubmit={save}
						noValidate
						aria-busy={isLoading}
						className="flex flex-col gap-4"
					>
						<CatalogNewFormInput
							kind="project"
							name="name"
							label={t("workspace.nameLabel")}
							placeholder={t("workspace.namePlaceholder")}
							required
							disabled={isLoading}
						/>
						<FormTextarea
							name="description"
							label={t("workspace.descriptionLabel")}
							placeholder={t("workspace.descriptionPlaceholder")}
							rows={3}
							disabled={isLoading}
						/>
						{form.formState.errors.root?.server?.message && (
							<Alert variant="destructive">
								<AlertDescription>
									{form.formState.errors.root.server.message}
								</AlertDescription>
							</Alert>
						)}
						<DialogFooter>
							<Button
								type="button"
								variant="outline"
								onClick={close}
								disabled={isLoading}
							>
								{t("workspace.cancelButton")}
							</Button>
							<Button type="submit" disabled={isLoading}>
								{isLoading && <Spinner />}
								{t(
									isLoading
										? "workspace.publishingButton"
										: "workspace.publishButton",
								)}
							</Button>
						</DialogFooter>
					</Form>
				</DialogContent>
			</Dialog>
		);
	},
);
