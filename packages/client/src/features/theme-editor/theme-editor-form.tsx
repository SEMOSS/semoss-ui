import { useEffect, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { usePlatformThemePreview } from "@semoss/shared";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Form, useForm, zodResolver } from "@semoss/ui/form";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@semoss/ui/tabs";
import { getErrorMessage } from "@semoss/utility/error";
import { ThemeEditorClientForm } from "./theme-editor-client-form";
import { ThemeEditorCollaborationForm } from "./theme-editor-collaboration-form";
import {
	buildThemeEditorSchema,
	fromThemeEditorFormValues,
	type ThemeEditorFormValues,
	toThemeEditorFormValues,
} from "./theme-editor-form-values";
import { THEME_EDITOR_APPS } from "./theme-editor-model";
import { ThemeEditorPlaygroundForm } from "./theme-editor-playground-form";
import { ThemeEditorToolbar } from "./theme-editor-toolbar";
import type { ThemeEditorState } from "./use-theme-editor";

/** Props for {@link ThemeEditorForm}. */
export interface ThemeEditorFormProps {
	editor: ThemeEditorState;
}

/**
 * The selected theme as a form, one tab per app. Mount it with a `key` per selection so it starts
 * from that theme's values. Every edit previews the client section on this page; Save persists it.
 */
export const ThemeEditorForm = ({ editor }: ThemeEditorFormProps) => {
	const { t } = useTranslation("themeEditor");
	const [app, setApp] =
		useState<(typeof THEME_EDITOR_APPS)[number]>("client");
	const form = useForm<ThemeEditorFormValues>({
		resolver: zodResolver(
			buildThemeEditorSchema({
				nameRequired: t("errors.nameRequired"),
				invalidJson: t("errors.invalidJson"),
				invalidTemperature: t("errors.invalidTemperature"),
				invalidLimit: t("errors.invalidLimit"),
			}),
		),
		defaultValues: toThemeEditorFormValues(
			editor.selected?.name ?? "",
			editor.selected?.theme,
		),
	});
	const { isDirty, isSubmitting, errors } = form.formState;
	const setPreview = usePlatformThemePreview<"client">();

	// the preview is this page's only view of an unsaved theme
	useEffect(() => {
		const preview = (values: ThemeEditorFormValues) =>
			setPreview(fromThemeEditorFormValues(values).client);
		preview(form.getValues());
		const subscription = form.watch((values) =>
			preview(values as ThemeEditorFormValues),
		);
		return () => subscription.unsubscribe();
	}, [form, setPreview]);

	const handleSubmit = async (values: ThemeEditorFormValues) => {
		const name = values.name.trim();
		const theme = fromThemeEditorFormValues(values);
		try {
			await editor.save(name, theme);
		} catch (error) {
			form.setError("root.server", {
				message: getErrorMessage(error, t("errors.save")),
			});
			return;
		}
		form.reset(toThemeEditorFormValues(name, theme));
	};

	return (
		<Form form={form} onSubmit={handleSubmit} className="gap-4">
			<ThemeEditorToolbar
				editor={editor}
				isDirty={isDirty}
				isSaving={isSubmitting}
			/>
			{errors.root?.server ? (
				<Alert variant="destructive">
					<AlertDescription>
						{errors.root.server.message}
					</AlertDescription>
				</Alert>
			) : null}
			{editor.selected && !editor.selected.isCurrentShape ? (
				<Alert>
					<AlertDescription>{t("reset")}</AlertDescription>
				</Alert>
			) : null}
			<Tabs
				value={app}
				onValueChange={(value) => setApp(value)}
				className="gap-4"
			>
				<TabsList>
					{THEME_EDITOR_APPS.map((item) => (
						<TabsTrigger key={item} value={item}>
							{t(`apps.${item}`)}
						</TabsTrigger>
					))}
				</TabsList>
				<TabsContent value="client">
					<ThemeEditorClientForm />
				</TabsContent>
				<TabsContent value="playground">
					<ThemeEditorPlaygroundForm />
				</TabsContent>
				<TabsContent value="collaboration">
					<ThemeEditorCollaborationForm />
				</TabsContent>
			</Tabs>
		</Form>
	);
};
