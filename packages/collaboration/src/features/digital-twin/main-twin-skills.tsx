import { useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { useInsight } from "@semoss/sdk/react";
import {
	Alert,
	AlertDescription,
	Button,
	Form,
	FormActions,
	FormField,
	Spinner,
	toast,
	useForm,
	z,
	zodResolver,
} from "@semoss/ui/next";
import { mapMainTwin } from "@/features/collaboration/live/live-state";
import { useCollaborationSession } from "@/features/collaboration/state/collaboration-session.context";
import type { CatalogSkill } from "@/features/routines/custom-routine-schema";
import { useSkillCatalog } from "@/features/routines/use-skill-catalog";
import { saveMainTwin } from "./api/main-twin";
import { TwinSkillPicker } from "./twin-skill-picker";

const MAX_SKILLS = 10;
const schema = z.object({ skills: z.array(z.string().min(1)).max(MAX_SKILLS) });
type SkillSelection = z.infer<typeof schema>;

interface MainTwinSkillsProps {
	/** The saved IDs when the editor opened, including any that have since become unavailable. */
	skills: string[];
	onClose: () => void;
}

/** Edits the owner's private chat skills without writing to the shared Collaboration agent. */
export function MainTwinSkills({ skills, onClose }: MainTwinSkillsProps) {
	const { t } = useTranslation("twinStudio");
	const { actions } = useInsight();
	const { state, dispatch } = useCollaborationSession();
	const catalog = useSkillCatalog();
	const [created, setCreated] = useState<CatalogSkill[]>([]);
	const panel = useRef<HTMLElement>(null);
	useLayoutEffect(() => {
		panel.current?.focus();
	}, []);
	const form = useForm<SkillSelection>({
		resolver: zodResolver(schema),
		defaultValues: { skills },
	});
	const { errors, isDirty, isSubmitting } = form.formState;

	const handleSubmit = async (selection: SkillSelection) => {
		if (!isDirty) {
			onClose();
			return;
		}
		try {
			const saved = await saveMainTwin(actions, selection);
			const mainTwin = mapMainTwin(saved, state.mainTwin?.agentId ?? "");
			if (!mainTwin) throw new Error(t("skills.saveError"));
			dispatch({ type: "main-twin.server", mainTwin });
		} catch (cause) {
			form.setError("root.server", {
				type: "server",
				message:
					cause instanceof Error
						? cause.message
						: t("skills.saveError"),
			});
			return;
		}
		toast.success(t("skills.saved"));
		onClose();
	};

	return (
		<section
			ref={panel}
			aria-label={t("skills.title")}
			tabIndex={-1}
			className="min-w-0 border-t p-4 outline-none @2xl:p-6"
			onKeyDown={(event) => {
				// Escape inside the picker or skill dialogs belongs to that dialog.
				if (
					event.key === "Escape" &&
					!isSubmitting &&
					!event.defaultPrevented &&
					event.target instanceof Node &&
					event.currentTarget.contains(event.target)
				)
					onClose();
			}}
		>
			{catalog.skills ? (
				<Form
					form={form}
					onSubmit={handleSubmit}
					aria-busy={isSubmitting}
					className="flex min-w-0 flex-col gap-4"
				>
					<FormField
						control={form.control}
						name="skills"
						render={({ field }) => (
							<TwinSkillPicker
								catalog={[
									...(catalog.skills ?? []),
									...created,
								]}
								value={field.value}
								onChange={field.onChange}
								onSkillCreated={(skill) =>
									setCreated((current) => [...current, skill])
								}
								disabled={isSubmitting}
								privateChatLimit={MAX_SKILLS}
							/>
						)}
					/>
					{errors.root?.server?.message && (
						<Alert variant="destructive">
							<AlertDescription>
								{errors.root.server.message}
							</AlertDescription>
						</Alert>
					)}
					<FormActions
						isSubmitting={isSubmitting}
						submitLabel={
							isSubmitting
								? t("saving")
								: t("common:buttons.save")
						}
						onCancel={onClose}
					/>
				</Form>
			) : (
				<div className="flex flex-col items-start gap-4">
					{catalog.error ? (
						<Alert variant="destructive">
							<AlertDescription>
								{catalog.error}
								<Button
									type="button"
									variant="outline"
									onClick={catalog.refresh}
								>
									{t("retry")}
								</Button>
							</AlertDescription>
						</Alert>
					) : (
						<output className="text-muted-foreground flex items-center gap-2 text-sm">
							<Spinner aria-hidden="true" />
							{t("skills.loading")}
						</output>
					)}
					<Button type="button" variant="outline" onClick={onClose}>
						{t("common:buttons.cancel")}
					</Button>
				</div>
			)}
		</section>
	);
}
